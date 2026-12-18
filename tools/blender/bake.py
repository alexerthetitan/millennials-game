"""Build the whole apartment, bake two lightmaps per room and export the GLBs.

blender -b --factory-startup -P tools/blender/bake.py -- [--rooms living,kitchen] [--samples 384] [--size 1024]
                                                        [--no-bake] [--out tools/out]

Output (tools/out/, gitignored; tools/gltf/pack.mjs turns it into shared/apartment/):
  apartment.glb               every room's shell and furniture; UV0 = material UVs (metres), UV1 = lightmap atlas
                              of its room; node extras: room, furniture id, door id
  lightmaps/<room>-off.png    daylight only (HDRI sky through the windows), irradiance, sRGB-encoded / scale
  lightmaps/<room>-on.png     daylight + the room's own lights
  lightmaps.json              {room: {scale, size}}: game uses lightMapIntensity = scale · π (three divides lightmaps by π)

Irradiance only (no albedo): the game multiplies it by the material's base colour, so textures stay sharp at any
lightmap resolution. Doors are not baked (they open and close); the game lights them with the room's level.
"""
import json, math, os, sys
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
    o = {'rooms': ROOMS, 'samples': 384, 'size': 1024, 'bake': True, 'out': os.path.join(lib.TOOLS, 'out')}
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
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = 'GPU'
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
ARCH_SHARE = .55     # share of the atlas for shell surfaces (walls, floors, ceilings); furniture gets the rest
PROBE_MAX = .6       # objects smaller than this (m) get one small square: a per-object light probe
PROBE_TRIS = 2000    # decor denser than this is a probe too (coats, plants, book rows)
PROBE_TEXELS = 16    # side of a probe square in lightmap texels (8 on the half-size phone maps: two 4x4 blocks)
ISLAND_MAX = 120     # furniture that unwraps into more islands than this becomes a big probe instead
BIG_PROBE_TEXELS = 32
LIGHTMAP_SIZE = [1024]  # set from --size in main()


def kind_of(o):
    if o.name.startswith('shell__'):
        return 'arch' if max(o.dimensions) >= PROBE_MAX else 'probe'
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if max(o.dimensions) < PROBE_MAX or ('__decor__' in o.name and tris > PROBE_TRIS):
        return 'probe'
    return 'piece'


def lightmap_uv(objs, margin):
    """Shared atlas for all objects of a room in UV1 ('lightmap').
    - shell surfaces ('arch'): smart-projected, then scaled up to about ARCH_SHARE of the atlas;
    - furniture ('piece'): smart-projected at an even texel density;
    - small or very dense props ('probe'): one PROBE_TEXELS square each in a band along the top of the atlas,
      seeing the object top-down, so it takes the light of its spot without thousands of tiny islands;
    - furniture that unwraps into more than ISLAND_MAX islands ('big'): one BIG_PROBE_TEXELS square the same way;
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
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=margin, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')

    size = LIGHTMAP_SIZE[0]
    margin_uv = 3 / size
    rows_used = 0.0
    bands = []
    for texels, group in ((BIG_PROBE_TEXELS, [o for o in probes if kinds[o.name] == 'big']),
                          (PROBE_TEXELS, [o for o in probes if kinds[o.name] == 'probe'])):
        if not group:
            continue
        cell = texels / size
        per_row = max(1, int(1 / cell))
        rows = (len(group) + per_row - 1) // per_row
        bands.append((cell, per_row, rows_used, group))
        rows_used += rows * cell
    band = rows_used
    for o in unwrap:
        for d in o.data.uv_layers['lightmap'].data:
            d.uv = (d.uv.x * (1 - band), d.uv.y * (1 - band))
    squares = []  # probe cells in UV (u0, v0, side), filled with one light value after the bake
    for cell, per_row, offset, group in bands:
        inner = cell - 2 * margin_uv
        for k, o in enumerate(group):
            me = o.data
            data = me.uv_layers['lightmap'].data
            xs = [v.co.x for v in me.vertices] or [0]
            ys = [v.co.y for v in me.vertices] or [0]
            x0, y0 = min(xs), min(ys)
            sx, sy = max(max(xs) - x0, 1e-4), max(max(ys) - y0, 1e-4)
            u0 = (k % per_row) * cell + margin_uv
            v0 = 1 - band + offset + (k // per_row) * cell + margin_uv
            squares.append((u0 - margin_uv, v0 - margin_uv, cell))
            for li in range(len(me.loops)):
                co = me.vertices[me.loops[li].vertex_index].co
                data[li].uv = (u0 + (co.x - x0) / sx * inner, v0 + (co.y - y0) / sy * inner)
    counts = {k: sum(1 for v in kinds.values() if v == k) for k in ('arch', 'piece', 'big', 'probe')}
    print(f'lightmap atlas {objs[0].get("room")}: {counts}, shell boost {boost:.2f}, probe band {band:.3f}, borrowers {len(borrowers)}, '
          f'{time.time() - started:.0f} s', flush=True)
    for o in borrowers:
        borrow_lightmap(o, bpy.data.objects[o['lightmap_from']])
    return squares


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
    scene.render.bake.margin = 6
    scene.render.bake.margin_type = 'EXTEND'
    scene.render.bake.use_clear = True
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True, margin=6)
    for m, node in added:
        m.node_tree.nodes.remove(node)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)
    bpy.data.images.remove(img)
    return px


def smooth(rgb, mask, passes=2):
    """Edge-aware-ish denoise: average with neighbours that were baked (mask), keep empty texels out."""
    out = rgb.copy()
    m = mask.astype(np.float32)[..., None]
    for _ in range(passes):
        acc = out * m
        wsum = m.copy()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(np.roll(out * m, dy, 0), dx, 1) * .5
            wsum += np.roll(np.roll(m, dy, 0), dx, 1) * .5
        out = np.where(wsum > 0, acc / np.maximum(wsum, 1e-6), out)
    return out


def fill_probes(rgb, mask, squares, size):
    """A probe square sees its object top-down, so undersides and lit tops overlap in it and the last face baked
    wins (a black bathtub, a dark sink). A probe stands for one light value: the mean of its brightest fifth."""
    out = rgb.copy()
    for u, v, side in squares:
        c0, r0 = int(round(u * size)), int(round(v * size))
        n = max(1, int(round(side * size)))
        cell = rgb[r0:r0 + n, c0:c0 + n]
        used = mask[r0:r0 + n, c0:c0 + n]
        if not used.any():
            continue
        texels = cell[used]
        lum = texels.mean(axis=1)
        value = texels[lum >= np.percentile(lum, 80)].mean(axis=0)
        out[r0:r0 + n, c0:c0 + n] = value
        mask[r0:r0 + n, c0:c0 + n] = True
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


def export(path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.type == 'MESH' and (o.get('room') or o.get('door')):
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_extras=True,
                              export_lights=False, export_cameras=False, export_apply=True,
                              export_image_format='AUTO', export_texcoords=True, export_normals=True,
                              export_tangents=False, export_yup=True)


def main():
    o = args()
    LIGHTMAP_SIZE[0] = o['size']
    os.makedirs(os.path.join(o['out'], 'lightmaps'), exist_ok=True)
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
    for l in lights:
        l['room'] = l.get('room') or l.name.split('__')[0]
    for door in bpy.data.objects:
        if door.get('door'):
            door.hide_render = False
    manifest_path = os.path.join(o['out'], 'lightmaps.json')
    manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
    for room in ROOMS:
        objs = room_objects(room)
        tag(objs, room)
        squares = lightmap_uv(objs, margin=2.5 / o['size'] * 2)
        if not o['bake'] or room not in o['rooms']:
            continue
        # Borrowers (rug tufts) only reuse the base's texels; baking them would overwrite the atlas.
        baked = [ob for ob in objs if not ob.get('lightmap_from')]
        maps = {s: bake_room(room, baked, lights, s, o['size'], o['samples']) for s in ('off', 'on')}
        mask = maps['off'][..., 3] > 0
        baked_mask = mask.copy()  # fill_probes widens the mask to whole probe cells; both states start the same
        on = clean_chroma(fill_probes(smooth(maps['on'][..., :3], mask), mask, squares, o['size']), mask)
        off = clean_chroma(fill_probes(smooth(maps['off'][..., :3], baked_mask), baked_mask.copy(), squares, o['size']), mask)
        # Raw float maps, so the encoding can change without a 35-minute re-bake.
        np.save(os.path.join(o['out'], 'lightmaps', f'{room}-on.npy'), on.astype(np.float16))
        np.save(os.path.join(o['out'], 'lightmaps', f'{room}-off.npy'), off.astype(np.float16))
        # The 97th percentile, not the max: bulb hot spots may clip, the rest of the room keeps its 8-bit precision
        # (a scale of 11-12 from a hot spot left dim rooms with visible per-channel rounding).
        scale = float(np.percentile(on[mask].max(axis=1), 97)) if mask.any() else 1.0
        scale = max(scale, 1e-3)
        for s, rgb in (('on', on), ('off', off)):
            v = np.clip(rgb / scale, 0, 1)
            enc = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)  # sRGB OETF
            save_png(os.path.join(o['out'], 'lightmaps', f'{room}-{s}.png'), enc.astype(np.float32))
        manifest[room] = {'scale': round(scale, 4), 'size': o['size'], 'encoding': 'srgb'}
        print(f'baked {room}: scale {scale:.3f}, {mask.mean() * 100:.0f}% texels used')
        json.dump(manifest, open(manifest_path, 'w'), indent=1)
    for l in lights:
        l.hide_render = False
    export(os.path.join(o['out'], 'apartment.glb'))
    print('exported', os.path.join(o['out'], 'apartment.glb'))


main()
