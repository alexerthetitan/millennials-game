"""Build the whole apartment, bake two lightmaps per room and export the GLBs.

blender -b --factory-startup -P tools/blender/bake.py -- [--rooms living,kitchen] [--samples 384] [--size 1024]
                                                        [--no-bake] [--out tools/out]

Output (tools/out/, gitignored; tools/gltf/pack.mjs turns it into shared/apartment/):
  apartment.glb               every room's shell and furniture; UV0 = material UVs (metres), UV1 = lightmap atlas
                              of its room; node extras: room, furniture id, door id
  lightmaps/<room>-off.png    daylight only (HDRI sky through the windows), irradiance, sRGB-encoded / scale
  lightmaps/<room>-on.png     daylight + the room's own lights
  lightmaps.json              {room: {scale, size}}: game uses lightMapIntensity = scale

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


def lightmap_uv(objs, margin):
    """Shared atlas for all objects of a room in UV1 ('lightmap'), texel density even across objects.
    Objects with a 'lightmap_from' property (e.g. thousands of rug tufts) take no atlas space: they reuse the
    lightmap UV of the surface right under each vertex (see borrow_lightmap)."""
    borrowers = [o for o in objs if o.get('lightmap_from')]
    objs = [o for o in objs if not o.get('lightmap_from')]
    for o in objs:
        me = o.data
        lm = me.uv_layers.get('lightmap') or me.uv_layers.new(name='lightmap')
        me.uv_layers.active = lm
        me.uv_layers[0].active_render = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in borrowers:
        borrow_lightmap(o, bpy.data.objects[o['lightmap_from']])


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
        lightmap_uv(objs, margin=2.5 / o['size'] * 2)
        if not o['bake'] or room not in o['rooms']:
            continue
        # Borrowers (rug tufts) only reuse the base's texels; baking them would overwrite the atlas.
        baked = [ob for ob in objs if not ob.get('lightmap_from')]
        maps = {s: bake_room(room, baked, lights, s, o['size'], o['samples']) for s in ('off', 'on')}
        mask = maps['off'][..., 3] > 0
        on = smooth(maps['on'][..., :3], mask)
        off = smooth(maps['off'][..., :3], mask)
        scale = float(np.percentile(on[mask], 99.7)) if mask.any() else 1.0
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
