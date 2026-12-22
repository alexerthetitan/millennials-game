"""Build the whole apartment, bake two lightmaps per room and export the GLBs.

blender -b --factory-startup -P tools/blender/bake.py -- [--rooms living,kitchen] [--samples 160] [--size 2048]
                                                        [--no-bake] [--out tools/out]

Output (tools/out/, gitignored; tools/gltf/pack.mjs turns it into shared/apartment/):
  apartment.glb               every room's shell and furniture; UV0 = material UVs (metres), UV1 = lightmap atlas
                              of its room; node extras: room, furniture id, door id
  lightmaps/<room>-off.png    daylight only (HDRI sky through the windows), irradiance, sRGB-encoded / scale
  lightmaps/<room>-on.png     daylight + the room's own lights
  lightmaps.json              {room: {scale, size}}: game uses lightMapIntensity = scale · π (three divides lightmaps by π)

Irradiance only (no albedo): the game multiplies it by the material's base colour, so textures stay sharp at any
lightmap resolution. Doors are not baked (they open and close); the game lights them with the room's level.

Bake v2 (M-021): 2048 atlas with a bigger share for walls and floors, Intel Open Image Denoise (compositor Denoise
node, HDR) guided by a per-UV-island colour and the object-space normal baked into the same atlas, so it never blurs
across two islands packed side by side; 8-bit output dithered against banding.
"""
import json, math, os, sys, time
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ['M019_IMPORT'] = '1'
import lib  # noqa: E402
import shell  # noqa: E402
import run  # noqa: E402

ROOMS = [r['id'] for r in lib.LAYOUT['rooms']]


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = {'rooms': ROOMS, 'samples': 160, 'size': 2048, 'bake': True, 'out': os.path.join(lib.TOOLS, 'out')}
    if '--rooms' in a: o['rooms'] = a[a.index('--rooms') + 1].split(',')
    if '--samples' in a: o['samples'] = int(a[a.index('--samples') + 1])
    if '--size' in a: o['size'] = int(a[a.index('--size') + 1])
    if '--out' in a: o['out'] = os.path.abspath(a[a.index('--out') + 1])
    if '--no-bake' in a: o['bake'] = False
    return o


def gpu(scene):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        # The GPU alone: with the CPU sharing the work a picture takes six times as long (M-040, M3 Max).
        cards = [d for d in prefs.devices if d.type != 'CPU']
        for d in prefs.devices:
            d.use = d in cards or not cards
        scene.cycles.device = 'GPU'
        scene.cycles.denoising_use_gpu = True
    except Exception as e:  # CPU still works, only slower
        print('GPU unavailable:', e)


def room_objects(room):
    out = []
    for name in (f'shell__{room}', f'room__{room}'):
        col = bpy.data.collections.get(name)
        if col:
            out += [o for o in col.all_objects if o.type == 'MESH' and o.data.polygons]
    return out


def tag(objs, room):
    for o in objs:
        o['room'] = room


# Lightmap atlas budget: walls, floors and ceilings matter most on screen, small props least.
ARCH_SHARE = .65     # share of the atlas for shell surfaces (walls, floors, ceilings); furniture gets the rest
PROBE_MAX = .4       # objects smaller than this (m) get one small square: a per-object light probe
PROBE_TRIS = 2000    # decor denser than this is a probe too (coats, plants, book rows)
PROBE_TEXELS = 24    # side of one of a probe's six squares in lightmap texels (12 on the half-size phone maps)
ISLAND_MAX = 120     # furniture that unwraps into more islands than this becomes a big probe instead
BIG_PROBE_TEXELS = 96
PROBE_FLOOR = .15    # a probe's texel is never darker than this share of its square's bright end (hidden inner faces)
LIGHTMAP_SIZE = [2048]  # set from --size in main()
ISLAND_GAP = 10 / 2048  # atlas fraction between packed lightmap islands
OPEN_PIECE = .3      # hinged parts ('__open_': toilet lids and seats, wardrobe doors) bigger than this get real islands


def bake_margin():
    """Bake dilation in texels: 6 at 1024, scaled with the atlas so mip levels still see filled margins."""
    return max(6, round(6 * LIGHTMAP_SIZE[0] / 1024))


def kind_of(o):
    if o.name.startswith('shell__'):
        return 'arch' if max(o.dimensions) >= PROBE_MAX else 'probe'
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if '__open_' in o.name and max(o.dimensions) > OPEN_PIECE:
        return 'piece'  # a one-texel probe makes a toilet lid one flat colour
    if max(o.dimensions) < PROBE_MAX or ('__decor__' in o.name and tris > PROBE_TRIS):
        return 'probe'
    return 'piece'


def lightmap_uv(objs, margin):
    """Shared atlas for all objects of a room in UV1 ('lightmap').
    - shell surfaces ('arch'): smart-projected, then scaled up to about ARCH_SHARE of the atlas;
    - furniture ('piece'): smart-projected at an even texel density;
    - small or very dense props ('probe'): six PROBE_TEXELS squares each along the top and right of the atlas, the
      object seen from its six sides, outermost faces last (they win), so it is shaded without thousands of tiny
      islands (M-040; before, one square with one value: bedding, coats and kettles were flat shapes);
    - furniture that unwraps into more than ISLAND_MAX islands ('big'): six BIG_PROBE_TEXELS squares the same way;
    - objects with a 'lightmap_from' property (rug tufts) take no space: they reuse the base's UVs."""
    import time
    started = time.time()
    borrowers = [o for o in objs if o.get('lightmap_from')]
    objs = [o for o in objs if not o.get('lightmap_from')]
    kinds = {o.name: kind_of(o) for o in objs}
    for o in objs:
        me = o.data
        lm = me.uv_layers.get('lightmap') or me.uv_layers.new(name='lightmap')
        me.uv_layers.active = lm
        me.uv_layers[0].active_render = True
    unwrap = [o for o in objs if kinds[o.name] != 'probe']
    probes = [o for o in objs if kinds[o.name] == 'probe']

    def edit(selected):
        bpy.ops.object.select_all(action='DESELECT')
        for o in selected:
            o.select_set(True)
        bpy.context.view_layer.objects.active = selected[0]
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')

    edit(unwrap)
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Curved, cluttered furniture (book rows, bedding, coats) unwraps into thousands of islands whose margins eat
    # the atlas: give each such object one big probe square instead.
    from bpy_extras.mesh_utils import mesh_linked_uv_islands
    for o in list(unwrap):
        if kinds[o.name] == 'piece' and len(mesh_linked_uv_islands(o.data)) > ISLAND_MAX:
            kinds[o.name] = 'big'
    unwrap = [o for o in unwrap if kinds[o.name] in ('arch', 'piece')]
    probes = [o for o in objs if kinds[o.name] in ('probe', 'big')]
    # Scale the shell's islands so they end up with about ARCH_SHARE of the packed area.
    def area(o):
        layer = o.data.uv_layers['lightmap'].data
        total = 0.0
        for poly in o.data.polygons:
            pts = [layer[i].uv for i in poly.loop_indices]
            total += abs(sum(pts[k].x * pts[k - 1].y - pts[k - 1].x * pts[k].y for k in range(len(pts)))) / 2
        return total
    arch_area = sum(area(o) for o in unwrap if kinds[o.name] == 'arch')
    piece_area = sum(area(o) for o in unwrap if kinds[o.name] == 'piece')
    boost = math.sqrt(ARCH_SHARE * piece_area / ((1 - ARCH_SHARE) * arch_area)) if arch_area and piece_area else 1.0
    boost = max(1.0, boost)
    for o in unwrap:
        if kinds[o.name] == 'arch':
            for d in o.data.uv_layers['lightmap'].data:
                d.uv = d.uv * boost
    edit(unwrap)
    bpy.ops.uv.select_all(action='SELECT')
    # FRACTION: the gap is `margin` of the atlas in texels, whatever the island scale (SCALED shrank it).
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=margin, margin_method='FRACTION', shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')

    size = LIGHTMAP_SIZE[0]
    # The squares lie in rings along the top and the right of what is left of the atlas.
    left = 1.0
    cells = {}
    for texels, kind in ((BIG_PROBE_TEXELS, 'big'), (PROBE_TEXELS, 'probe')):
        cell, free = texels / size, []
        group = [o for o in probes if kinds[o.name] == kind]
        while len(free) < 6 * len(group):
            n = int(left / cell)
            left -= cell
            free += [(k * cell, left) for k in range(n)] + [(left, k * cell) for k in range(n - 1)]
        for k, o in enumerate(group):
            cells[o.name] = (cell, free[6 * k:6 * k + 6])
    band = 1 - left
    for o in unwrap:
        for d in o.data.uv_layers['lightmap'].data:
            d.uv = (d.uv.x * left, d.uv.y * left)
    margin_uv = 3 / size
    squares = []  # per probe: its cells in UV (u0, v0, side), filled up after the bake
    for o in probes:
        cell, free = cells[o.name]
        six_sides(o, cell - 2 * margin_uv, [(u + margin_uv, v + margin_uv) for u, v in free])
        squares.append([(u, v, cell) for u, v in free])
    counts = {k: sum(1 for v in kinds.values() if v == k) for k in ('arch', 'piece', 'big', 'probe')}
    print(f'lightmap atlas {objs[0].get("room")}: {counts}, shell boost {boost:.2f}, probe band {band:.3f}, borrowers {len(borrowers)}, '
          f'{time.time() - started:.0f} s', flush=True)
    for o in borrowers:
        borrow_lightmap(o, bpy.data.objects[o['lightmap_from']])
    return squares


def side_of(normal):
    """0-5: the axis a face looks along (-x, +x, -y, +y, -z, +z)."""
    axis = max(range(3), key=lambda a: abs(normal[a]))
    return axis * 2 + (normal[axis] > 0)


def six_sides(o, inner, corners):
    """The object's lightmap UVs: each face projected into the square of the side it looks to. Faces are sorted so the
    outermost of a side comes last: the bake keeps the last face on a texel."""
    import bmesh as _bm
    me = o.data
    bm = _bm.new()
    bm.from_mesh(me)

    def depth(f):
        k = side_of(f.normal)
        return f.calc_center_median()[k // 2] * (1 if k % 2 else -1)
    for f in bm.faces:
        f.index = 0
    order = sorted(bm.faces, key=depth)
    for i, f in enumerate(order):
        f.index = i
    bm.faces.sort()
    bm.to_mesh(me)
    bm.free()
    data = me.uv_layers['lightmap'].data
    lo = [min((v.co[a] for v in me.vertices), default=0) for a in range(3)]
    ext = [max(max((v.co[a] for v in me.vertices), default=0) - lo[a], 1e-4) for a in range(3)]
    for poly in me.polygons:
        k = side_of(poly.normal)
        ax, ay = [a for a in range(3) if a != k // 2]
        u0, v0 = corners[k]
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            data[li].uv = (u0 + (co[ax] - lo[ax]) / ext[ax] * inner, v0 + (co[ay] - lo[ay]) / ext[ay] * inner)


def borrow_lightmap(ob, base):
    """UV1 of each vertex of ob = UV1 of the nearest point on base (barycentric on the nearest triangle)."""
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import barycentric_transform
    import bmesh as _bm
    bm = _bm.new()
    bm.from_mesh(base.data)
    bm.transform(base.matrix_world)
    _bm.ops.triangulate(bm, faces=bm.faces[:])
    bm.faces.ensure_lookup_table()
    layer = bm.loops.layers.uv['lightmap']
    tree = BVHTree.FromBMesh(bm)
    me = ob.data
    lm = me.uv_layers.get('lightmap') or me.uv_layers.new(name='lightmap')
    me.uv_layers[0].active_render = True   # UV0 stays the material UV; 'lightmap' exports as TEXCOORD_1
    mw = ob.matrix_world
    for loop in me.loops:
        p = mw @ me.vertices[loop.vertex_index].co
        hit, _n, index, _d = tree.find_nearest(p)
        if hit is None:
            continue
        f = bm.faces[index]
        a, b, c = (l.vert.co for l in f.loops)
        ua, ub, uc = (l[layer].uv.to_3d() for l in f.loops)
        uv = barycentric_transform(hit, a, b, c, ua, ub, uc)
        lm.data[loop.index].uv = (uv.x, uv.y)
    bm.free()


RAYS = ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter',
        'visible_shadow')


def joined(objs):
    """Everything the room bakes as one object in world space, in place of the originals (hidden while it exists); one
    more for the objects some rays go through (the hall's lamp shades cast no shadow: joined with the rest they shut
    their bulbs in). Returns them and the function that puts the originals back.
    Cycles loads the whole flat again for every object it bakes: 44 times per light state in the living room."""
    dg = bpy.context.evaluated_depsgraph_get()
    groups = {}
    named = {n.uv_map for o in objs for m in o.data.materials if m and m.use_nodes
             for n in m.node_tree.nodes if n.type == 'UVMAP' and n.uv_map}
    assert named <= {'UVMap'}, f'materials ask for other UV maps: {named}'
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        me.uv_layers.active = me.uv_layers['lightmap']
        # Every material finds its own UV map under one name, whatever the piece called it.
        me.uv_layers[0].name = 'UVMap'
        me.uv_layers[0].active_render = True
        part = bpy.data.objects.new('bake_part', me)
        bpy.context.scene.collection.objects.link(part)
        rays = tuple(getattr(o, r) for r in RAYS)
        for r, on in zip(RAYS, rays):
            setattr(part, r, on)
        groups.setdefault(rays, []).append(part)
    hidden = [(o, o.hide_render) for o in objs]
    for o in objs:
        o.hide_render = True
    ones = []
    for parts in groups.values():
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        one = bpy.context.view_layer.objects.active
        one.data.uv_layers.active = one.data.uv_layers['lightmap']
        one.data.uv_layers['UVMap'].active_render = True
        ones.append(one)

    def drop():
        for one in ones:
            bpy.data.objects.remove(one, do_unlink=True)
        for o, was in hidden:
            o.hide_render = was
    return ones, drop


def bake_room(room, objs, lights, state, size, samples):
    scene = bpy.context.scene
    scene.cycles.samples = samples
    for l in lights:
        l.hide_render = not (state == 'on' and l.get('room') == room)
    img = bpy.data.images.new(f'lm_{room}_{state}', size, size, float_buffer=True, alpha=True)
    img.generated_color = (0, 0, 0, 0)
    added = []
    for m in {m for o in objs for m in o.data.materials if m}:
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = img
        m.node_tree.nodes.active = node
        added.append((m, node))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    scene.render.bake.margin = bake_margin()
    scene.render.bake.margin_type = 'EXTEND'
    scene.render.bake.use_clear = True
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True, margin=bake_margin())
    for m, node in added:
        m.node_tree.nodes.remove(node)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)
    bpy.data.images.remove(img)
    return px


# Bake v3 (M-025 step 2, in M-030): ambient occlusion over a short reach, multiplied into both light states, so
# corners, wall/floor joins and the floor under furniture get their contact shadow from the bake (the phones have
# no live AO, the TV's GTAO only sees what is on screen).
AO_DISTANCE = .35   # metres: corners and the gap under a sofa, not whole rooms
# 0 = as Cycles lights it, 1 = full AO. M-040: acts 1-2 come close to the Cycles pictures, the dark act keeps its look.
AO_STRENGTH = {'on': .2, 'off': .55}


def bake_ao(objs, size):
    scene = bpy.context.scene
    scene.world.light_settings.distance = AO_DISTANCE
    img = bpy.data.images.new('lm_ao', size, size, float_buffer=True, alpha=True)
    img.generated_color = (0, 0, 0, 0)
    added = []
    for m in {m for o in objs for m in o.data.materials if m}:
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = img
        m.node_tree.nodes.active = node
        added.append((m, node))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type='AO', use_clear=True, margin=bake_margin(), margin_type='EXTEND')
    for m, node in added:
        m.node_tree.nodes.remove(node)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)
    bpy.data.images.remove(img)
    return px

def bake_features(room, objs, size):
    """Denoiser guides baked into the same atlas, plus the true coverage of the islands.
    'interior': texels the lightmap triangles really cover (an EMIT bake with no margin); 'albedo': white there,
    black in the gaps between islands (the islands never touch: ISLAND_GAP), so OIDN never blurs one island's light
    into another. Not random per-island colours: on dense pieces (the brick column) they read as texture and
    darkened the light. 'normal': the object-space normal (keeps creases)."""
    ids = bpy.data.images.new(f'lmid_{room}', size, size, float_buffer=True, alpha=True)
    nrm = bpy.data.images.new(f'lmn_{room}', size, size, float_buffer=True, alpha=True)
    mat = bpy.data.materials.new(f'lmguide_{room}')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Emission Color'].default_value = (1, 1, 1, 1)
    bsdf.inputs['Emission Strength'].default_value = 1.0
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = ids
    nt.nodes.active = tex
    saved = {}
    for o in objs:
        me = o.data
        if me.name in saved:
            continue  # linked duplicates share the mesh: one set of slots
        # Object-linked slots would keep their own (image-less) material and break the EMIT bake.
        assert all(s.link == 'DATA' for s in o.material_slots), f'{o.name}: object-linked material slot'
        saved[me.name] = list(me.materials)
        if not saved[me.name]:
            me.materials.append(None)
        me.uv_layers.active = me.uv_layers['lightmap']
        # Swap each slot in place: materials.clear() would reset every face's material_index to 0
        # (multi-material meshes then exported with their first material only).
        for i in range(len(me.materials)):
            me.materials[i] = mat
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    scene = bpy.context.scene
    samples = scene.cycles.samples
    scene.cycles.samples = 1
    bpy.ops.object.bake(type='EMIT', use_clear=True, margin=0)
    tex.image = nrm
    bpy.ops.object.bake(type='NORMAL', normal_space='OBJECT', use_clear=True, margin=bake_margin(), margin_type='EXTEND')
    scene.cycles.samples = samples
    for o in objs:
        me = o.data
        if me.name not in saved:
            continue
        mats = saved.pop(me.name)
        if mats:
            for i, m in enumerate(mats):
                me.materials[i] = m
        else:
            me.materials.pop(index=0)
    bpy.data.materials.remove(mat)
    px = np.array(ids.pixels[:], np.float32).reshape(size, size, 4)
    interior = px[..., 3] > .5
    a = np.repeat(interior[..., None], 3, 2).astype(np.float32)
    n = np.array(nrm.pixels[:], np.float32).reshape(size, size, 4)[..., :3] * 2 - 1
    bpy.data.images.remove(ids)
    bpy.data.images.remove(nrm)
    return a, n, interior


def debug_light(name, raw, final, size):
    """BAKE_DEBUG=obj1,obj2: mean light at each polygon's lightmap centroid, raw Cycles vs the shipped map."""
    o = bpy.data.objects.get(name)
    if not o:
        print('DEBUG no object', name)
        return
    layer = o.data.uv_layers['lightmap'].data
    pts = []
    for poly in o.data.polygons:
        uv = sum((layer[i].uv for i in poly.loop_indices), layer[poly.loop_indices[0]].uv * 0) / len(poly.loop_indices)
        pts.append((min(size - 1, int(uv.y * size)), min(size - 1, int(uv.x * size))))
    r = np.array([raw[y, x].mean() for y, x in pts]); f = np.array([final[y, x].mean() for y, x in pts])
    print(f'DEBUG {name}: polys {len(pts)} raw mean {r.mean():.4f} final mean {f.mean():.4f} '
          f'dark raw {np.mean(r < .02) * 100:.0f}% final {np.mean(f < .02) * 100:.0f}%')


def refill(rgb, interior, mask, steps):
    """Margin texels (baked mask minus the islands' true interior) take the mean of their already-filled neighbours,
    one ring per step, starting from the island edge. OIDN darkens the outer ring of Blender's dilation (no
    neighbours there), and bilinear sampling at an island's edge reads that ring: dark seams at every join."""
    out = rgb.copy()
    have = interior.copy()
    h, w = have.shape
    for _ in range(steps):
        acc = np.zeros_like(out)
        cnt = np.zeros((h, w), np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if not dy and not dx:
                    continue
                src = np.zeros((h, w), bool)
                val = np.zeros_like(out)
                ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
                xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
                src[yd, xd] = have[ys, xs]
                val[yd, xd] = out[ys, xs]
                acc += val * src[..., None]
                cnt += src
        new = ~have & (cnt > 0) & mask
        out[new] = acc[new] / cnt[new][:, None]
        have |= new
        if not new.any():
            break
    return out


def oidn(rgb, albedo, normal):
    """Intel Open Image Denoise through the compositor's Denoise node (HDR, albedo + normal guides)."""
    h, w, _ = rgb.shape
    scene = bpy.context.scene

    def image(name, arr):
        im = bpy.data.images.new(name, w, h, float_buffer=True, alpha=True)
        im.colorspace_settings.name = 'Non-Color'
        im.pixels.foreach_set(np.concatenate([arr, np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel())
        return im
    imgs = [image('dn_rgb', rgb), image('dn_alb', albedo), image('dn_nrm', normal)]
    tree = bpy.data.node_groups.new('denoise', 'CompositorNodeTree')
    previous = scene.compositing_node_group
    scene.compositing_node_group = tree
    nodes = [tree.nodes.new('CompositorNodeImage') for _ in imgs]
    for node, im in zip(nodes, imgs):
        node.image = im
    den = tree.nodes.new('CompositorNodeDenoise')
    den.inputs['HDR'].default_value = True
    out = tree.nodes.new('NodeGroupOutput')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    tree.links.new(nodes[0].outputs['Image'], den.inputs['Image'])
    tree.links.new(nodes[1].outputs['Image'], den.inputs['Albedo'])
    tree.links.new(nodes[2].outputs['Image'], den.inputs['Normal'])
    tree.links.new(den.outputs['Image'], out.inputs[0])
    r = scene.render
    saved = (r.resolution_x, r.resolution_y, r.resolution_percentage, r.filepath, r.image_settings.file_format,
             scene.cycles.samples, [o.hide_render for o in scene.objects])
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.image_settings.file_format = 'OPEN_EXR'
    r.filepath = os.path.join(bpy.app.tempdir, 'denoised.exr')
    scene.cycles.samples = 1
    for o in scene.objects:
        o.hide_render = True
    bpy.ops.render.render(write_still=True)
    res = bpy.data.images.load(r.filepath)
    px = np.array(res.pixels[:], np.float32).reshape(h, w, 4)[..., :3]
    bpy.data.images.remove(res)
    for o, hidden in zip(scene.objects, saved[6]):
        o.hide_render = hidden
    r.resolution_x, r.resolution_y, r.resolution_percentage, r.filepath, r.image_settings.file_format = saved[:5]
    scene.cycles.samples = saved[5]
    scene.compositing_node_group = previous
    bpy.data.node_groups.remove(tree)
    for im in imgs:
        bpy.data.images.remove(im)
    return np.maximum(px, 0)


def fill_probes(rgb, mask, squares, size):
    """A probe square's empty texels take their nearest covered ones, a side without any the object's mean; what lies
    inside (a kettle's bowl, the back of a coat) never blackens an outer face."""
    out = rgb.copy()
    for cells in squares:
        spans = [(int(round(v * size)), int(round(u * size)), max(1, int(round(side * size)))) for u, v, side in cells]
        lit = [rgb[r:r + n, c:c + n][mask[r:r + n, c:c + n]] for r, c, n in spans]
        if not any(len(t) for t in lit):
            continue
        mean = np.concatenate([t for t in lit if len(t)]).mean(axis=0)
        for (r, c, n), texels in zip(spans, lit):
            if len(texels):
                bright = texels[texels.mean(axis=1) >= np.percentile(texels.mean(axis=1), 80)].mean(axis=0)
                used = mask[r:r + n, c:c + n]
                value = np.maximum(rgb[r:r + n, c:c + n], bright * PROBE_FLOOR)
                value = refill(value, used, np.ones_like(used), 2 * n)
            else:
                value = np.broadcast_to(mean, (n, n, 3))
            out[r:r + n, c:c + n] = value
            mask[r:r + n, c:c + n] = True
    return out


def clean_chroma(rgb, mask, sigma=.05, steps=(1, 2, 4, 8, 16)):
    """Bilateral (a-trous) filter on chroma only: the 8-bit per-channel rounding of dim maps shows as pink/green
    mottling once scaled up in the game. Neighbours of a clearly different colour (another object's probe, a
    green rug's bounce) keep their weight near zero, so real colour edges stay."""
    lum = rgb.mean(axis=2, keepdims=True)
    chroma = rgb / np.maximum(lum, 1e-5)
    m = mask.astype(np.float32)[..., None]
    for step in steps:
        acc = chroma * m
        wsum = m.copy()
        for dy, dx in ((step, 0), (-step, 0), (0, step), (0, -step), (step, step), (-step, -step), (step, -step), (-step, step)):
            cn = np.roll(np.roll(chroma, dy, 0), dx, 1)
            mn = np.roll(np.roll(m, dy, 0), dx, 1)
            # np.roll wraps around: texels pulled across the atlas edge carry no weight.
            if dy > 0: mn[:dy] = 0
            if dy < 0: mn[dy:] = 0
            if dx > 0: mn[:, :dx] = 0
            if dx < 0: mn[:, dx:] = 0
            w = mn * np.exp(-((cn - chroma) ** 2).sum(axis=2, keepdims=True) / (2 * sigma * sigma))
            acc += cn * w
            wsum += w
        chroma = np.where(wsum > 0, acc / np.maximum(wsum, 1e-6), chroma)
    return chroma * lum


def save_png(path, rgb01):
    h, w, _ = rgb01.shape
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=False)
    rgba = np.concatenate([rgb01, np.ones((h, w, 1), np.float32)], axis=2)
    img.pixels[:] = rgba.ravel()
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


# ---------------------------------------------------------------- M-030 step 9: Xer's furniture layout, baked in
LAYOUT_FILE = os.path.join(lib.TOOLS, '..', 'public', 'levels', 'apartment-layout.json')
# shared/level/layout.ts LOCKED / SAME and model.ts FIXED_DECOR: the same rules the game applies at load.
LAYOUT_LOCKED = {'thermostat', 'sebiDresser', 'sebiNightstand', 'sebiShelf'}
LAYOUT_SAME = .05
FIXED_DECOR = ('curtain', 'door', 'pipe', 'radiator', 'blind', 'riser')


def world_bounds(ob):
    """(min, max) game-space corners (x, y up, z south) of `ob` and its children."""
    from mathutils import Vector
    lo, hi = [math.inf] * 3, [-math.inf] * 3
    for o in [ob, *ob.children_recursive]:
        if o.type != 'MESH':
            continue
        for corner in o.bound_box:
            v = o.matrix_world @ Vector(corner)
            g = (v.x, v.z, -v.y)
            lo = [min(a, b) for a, b in zip(lo, g)]
            hi = [max(a, b) for a, b in zip(hi, g)]
    return (lo, hi) if lo[0] < math.inf else None


def apply_layout():
    """Move, turn and drop pieces as public/levels/apartment-layout.json says, exactly as model.ts arrangeModel does
    at load (furniture turns about its collider's centre, decor standing on it rides along, floor decor moves on its
    own; the shell, doors, wall decor and LOCKED pieces stay). Each moved piece carries the move as its `layout`
    extra [x, z, rot]: the game sees it is already there and leaves it; the colliders still come from the file.
    The file's x are the game's (after WIDEN); this scene is the plan as measured, so a piece goes to unwiden(x) and
    its riders carry the same extra: the game's stretch moves every stamped node by x - unwiden(x) as one piece
    (model.ts widenModel), which lands it on x."""
    from mathutils import Matrix, Vector
    if not os.path.exists(LAYOUT_FILE):
        print('layout: no file, the flat as measured')
        return
    entries = {p['id']: p for p in json.load(open(LAYOUT_FILE)).get('pieces', []) if p.get('id') not in LAYOUT_LOCKED}
    boxes = {f['id']: f['box'] for f in lib.LAYOUT['furniture']}
    items = []
    for ob in bpy.data.objects:
        if ob.parent is not None or '__' not in ob.name:
            continue
        room = ob.name.split('__')[0]
        if room not in ROOMS:
            continue
        bounds = world_bounds(ob)
        if not bounds:
            continue
        lo, hi = bounds
        fid = ob.get('furniture')
        box = boxes.get(fid) if isinstance(fid, str) else None
        centre = ((lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2)
        pivot = (box['x'] + box['w'] / 2, box['z'] + box['d'] / 2) if box else centre
        items.append({'ob': ob, 'id': fid if box else ob.name, 'furniture': fid if box else None, 'lo': lo, 'hi': hi,
                      'centre': centre, 'pivot': pivot, 'riders': [], 'source': ob.get('lightmap_from')})
    pieces = [m for m in items if m['furniture']]
    free = []
    for m in items:
        if m['furniture']:
            if m['furniture'] not in LAYOUT_LOCKED:
                free.append(m)
            continue
        host = next((o for o in items if m['source'] and o['ob'].name == m['source']), None)
        if not host and m['lo'][1] >= .05:
            cx, cz = m['centre']
            for p in pieces:
                b = boxes[p['furniture']]
                if b['x'] - .02 <= cx <= b['x'] + b['w'] + .02 and b['z'] - .02 <= cz <= b['z'] + b['d'] + .02 \
                        and m['lo'][1] <= p['hi'][1] + .15:
                    host = p
                    break
        if host:
            host['riders'].append(m)
        elif m['lo'][1] < .3 and not any(k in m['ob'].name.lower() for k in FIXED_DECOR):
            free.append(m)
    moved, dropped = 0, 0
    for m in free:
        e = entries.get(m['id'])
        if not e:
            continue
        near = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1]) <= LAYOUT_SAME
        to, was = (lib.unwiden(e['x']), e['z']), (lib.unwiden(e['from']['x']), e['from']['z'])
        if near(m['centre'], to) and not near(m['centre'], was):
            continue  # already there (pending() false)
        if e.get('hidden'):
            for g in [m, *m['riders']]:
                for o in [g['ob'], *g['ob'].children_recursive]:
                    bpy.data.objects.remove(o, do_unlink=True)
            dropped += 1
            continue
        # Game (x, z) → Blender (x, −z): a turn counter-clockwise seen from above is +rot about Blender Z.
        px, pz = m['pivot']
        turn = Matrix.Translation(Vector((to[0], -e['z'], 0))) @ Matrix.Rotation(math.radians(e['rot']), 4, 'Z') \
            @ Matrix.Translation(Vector((-px, pz, 0)))
        for g in [m, *m['riders']]:
            g['ob'].matrix_world = turn @ g['ob'].matrix_world
        # The game reads this extra and does not move the piece a second time (model.ts arrangeModel).
        for g in [m, *m['riders']]:
            g['ob']['layout'] = [float(e['x']), float(e['z']), float(e['rot'])]
        moved += 1
        print(f"layout: {m['id']} → ({e['x']:.2f}, {e['z']:.2f}) rot {e['rot']} with {len(m['riders'])} riders")
    bpy.context.view_layer.update()
    print(f'layout: {moved} moved, {dropped} dropped')


def export(path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.type == 'MESH' and (o.get('room') or o.get('door')):
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_extras=True,
                              export_lights=False, export_cameras=False, export_apply=True,
                              export_image_format='AUTO', export_texcoords=True, export_normals=True,
                              export_tangents=False, export_yup=True)


def build_flat():
    """The whole flat as it is baked (shell, furniture in Xer's layout, lamps, sky). Returns its lamps, each with its
    `room`. reference.py renders the same flat."""
    run.reset()
    run.world()
    scene = bpy.context.scene
    gpu(scene)
    shell.build_shell()
    lights = []
    for room in ROOMS:
        try:
            ctx = run.build_room(room)
        except Exception as e:  # a room script being edited must not stop the others
            print(f'ROOM BUILD FAILED {room}: {e!r}')
            ctx = lib.Context(room, lib.collection(f'room__{room}'))
        if ctx.ceiling_light:
            lights += shell.ceiling_lights([room])
    lights += [ob for ob in bpy.data.objects if ob.type == 'LIGHT' and '__light__' in ob.name and ob not in lights]
    apply_layout()
    for l in lights:
        l['room'] = l.get('room') or l.name.split('__')[0]
    for door in bpy.data.objects:
        if door.get('door'):
            door.hide_render = False
    return lights


def main():
    o = args()
    LIGHTMAP_SIZE[0] = o['size']
    os.makedirs(os.path.join(o['out'], 'lightmaps'), exist_ok=True)
    lights = build_flat()
    manifest_path = os.path.join(o['out'], 'lightmaps.json')
    manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
    for room in ROOMS:
        objs = room_objects(room)
        tag(objs, room)
        # 10 texels between islands at 2048 (5 on the phones' 1024 maps, more than one ETC1S block): the 12-texel
        # bake dilation fills the gap from both sides, so mips and 4x4 blocks rarely mix two islands' light.
        squares = lightmap_uv(objs, margin=ISLAND_GAP)
        if not o['bake'] or room not in o['rooms']:
            continue
        # Borrowers (rug tufts) only reuse the base's texels; baking them would overwrite the atlas.
        baked = [ob for ob in objs if not ob.get('lightmap_from')]
        started = time.time()
        ones, drop = joined(baked)
        maps = {s: bake_room(room, ones, lights, s, o['size'], o['samples']) for s in ('off', 'on')}
        ao = bake_ao(ones, o['size'])
        for name, state in maps.items():
            shade = 1 - AO_STRENGTH[name] * (1 - np.clip(ao[..., :1], 0, 1))
            state[..., :3] *= np.where(ao[..., 3:] > 0, shade, 1)
        albedo, normal, interior = bake_features(room, ones, o['size'])
        drop()
        print(f'light of {room}: {time.time() - started:.0f} s', flush=True)
        mask = maps['off'][..., 3] > 0
        baked_mask = mask.copy()  # fill_probes widens the mask to whole probe cells; both states start the same
        steps = bake_margin() + 2

        def clean(rgb, m):
            return clean_chroma(fill_probes(refill(oidn(rgb, albedo, normal), interior, m | interior, steps), m,
                                            squares, o['size']), m)
        on = clean(maps['on'][..., :3], mask)
        off = clean(maps['off'][..., :3], baked_mask.copy())
        for name in filter(None, os.environ.get('BAKE_DEBUG', '').split(',')):
            debug_light(name, maps['on'][..., :3], on, o['size'])
        # Raw float maps, so the encoding can change without a 35-minute re-bake.
        np.save(os.path.join(o['out'], 'lightmaps', f'{room}-on.npy'), on.astype(np.float16))
        np.save(os.path.join(o['out'], 'lightmaps', f'{room}-off.npy'), off.astype(np.float16))
        # The 98.5th percentile, not the max: bulb hot spots may clip, the rest of the room keeps its 8-bit precision
        # (a scale of 11-12 from a hot spot left dim rooms with visible per-channel rounding).
        scale = float(np.percentile(on[mask].max(axis=1), 98.5)) if mask.any() else 1.0
        scale = max(scale, 1e-3)
        for s, rgb in (('on', on), ('off', off)):
            v = np.clip(rgb / scale, 0, 1)
            enc = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)  # sRGB OETF
            # Triangular dither of ±1 LSB, same pattern for both states (no shimmer when the switch flips):
            # smooth dim gradients (ceilings above a lamp) otherwise band in 8 bits.
            rng = np.random.default_rng(11)
            enc = np.clip(enc + (rng.random(enc.shape[:2]) - rng.random(enc.shape[:2]))[..., None] / 255, 0, 1)
            save_png(os.path.join(o['out'], 'lightmaps', f'{room}-{s}.png'), enc.astype(np.float32))
        manifest[room] = {'scale': round(scale, 4), 'size': o['size'], 'encoding': 'srgb', 'denoise': 'oidn'}
        print(f'baked {room}: scale {scale:.3f}, {mask.mean() * 100:.0f}% texels used, {time.time() - started:.0f} s', flush=True)
        json.dump(manifest, open(manifest_path, 'w'), indent=1)
    for l in lights:
        l.hide_render = False
    export(os.path.join(o['out'], 'apartment.glb'))
    print('exported', os.path.join(o['out'], 'apartment.glb'))


if __name__ == '__main__':
    main()
