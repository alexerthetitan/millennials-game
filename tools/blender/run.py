"""Build the shell plus one room's furniture, check it, render previews.

blender -b --factory-startup -P tools/blender/run.py -- <room> [--views] [--samples 48] [--res 960]

- imports tools/rooms/<room>/build.py (if present) and calls build(ctx) with a lib.Context
- checks: every furniture id of the room has an object '<room>__<id>' with furniture=<id>, each object stays inside
  its collider footprint (±3 cm), triangle budget, exportable materials (Principled + image textures only)
- renders tools/rooms/<room>/preview/<view>.png from the room's views.json (or one default view from the door)
- writes tools/rooms/<room>/preview/check.json
"""
import importlib.util, json, math, os, sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import shell  # noqa: E402

BUDGET = {'bath2': 40000}
DEFAULT_BUDGET = 150000  # TV mesh; the phone GLB is simplified by tools/gltf/pack.mjs
ALLOWED_NODES = {'ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeTexImage', 'ShaderNodeNormalMap',
                 'ShaderNodeSeparateColor', 'ShaderNodeUVMap'}  # the last two come from imported glTF models


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    room = a[0]
    opts = {'samples': 48, 'res': 960, 'views': '--views' in a, 'nolights': '--nolights' in a}
    for k in ('samples', 'res'):
        if f'--{k}' in a:
            opts[k] = int(a[a.index(f'--{k}') + 1])
    return room, opts


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def world(strength=1.0):
    hdri = os.path.join(lib.CACHE, 'hdri', 'sky_2k.hdr')
    w = bpy.data.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    nodes, links = w.node_tree.nodes, w.node_tree.links
    bg = nodes['Background']
    if os.path.exists(hdri):
        env = nodes.new('ShaderNodeTexEnvironment')
        env.image = bpy.data.images.load(hdri, check_existing=True)
        links.new(env.outputs['Color'], bg.inputs['Color'])
    else:
        bg.inputs['Color'].default_value = (.75, .82, .95, 1)
    bg.inputs['Strength'].default_value = strength


def build_room(room):
    col = lib.collection(f'room__{room}')
    ctx = lib.Context(room, col)
    path = os.path.join(ctx.here, 'build.py')
    if os.path.exists(path):
        spec = importlib.util.spec_from_file_location(f'room_{room}', path)
        mod = importlib.util.module_from_spec(spec)
        sys.path.insert(0, ctx.here)
        spec.loader.exec_module(mod)
        mod.build(ctx)
    return ctx


def check(ctx):
    problems, report = [], {'room': ctx.room, 'objects': 0, 'triangles': 0, 'materials': [], 'images': []}
    objs = [o for o in ctx.col.all_objects if o.type == 'MESH']
    report['objects'] = len(objs)
    bpy.context.view_layer.update()
    for o in objs:
        report['triangles'] += lib.tris(o)
        if not o.name.startswith(ctx.room + '__'):
            problems.append(f'{o.name}: name must start with "{ctx.room}__"')
    for f in ctx.pieces:
        name = f'{ctx.room}__{f["id"]}'
        ob = bpy.data.objects.get(name)
        if not ob:
            problems.append(f'missing furniture object {name}')
            continue
        if ob.get('furniture') != f['id']:
            problems.append(f'{name}: custom property furniture must be "{f["id"]}"')
        b = f['box']
        parts = [ob] + [c for c in ob.children_recursive if c.type == 'MESH']
        xs, ys = [], []
        for p in parts:
            for v in p.data.vertices if p.type == 'MESH' else []:
                w = p.matrix_world @ v.co
                xs.append(w.x); ys.append(-w.y)
        if xs and f['kind'] not in ('rug',):
            tol = .03
            if min(xs) < b['x'] - tol or max(xs) > b['x'] + b['w'] + tol or min(ys) < b['z'] - tol or max(ys) > b['z'] + b['d'] + tol:
                problems.append(f'{name}: outside its collider footprint by more than 3 cm '
                                f'(x {min(xs):.2f}..{max(xs):.2f} vs {b["x"]:.2f}..{b["x"] + b["w"]:.2f}, '
                                f'z {min(ys):.2f}..{max(ys):.2f} vs {b["z"]:.2f}..{b["z"] + b["d"]:.2f})')
    # Decor (anything that is not a furniture object or its child) must not take floor space players walk on:
    # it sits on or inside a furniture footprint, hangs on a wall (≤ 15 cm deep, touching a wall), is above 1.9 m,
    # or is flat (≤ 3 cm, e.g. a bath mat).
    owned = set()
    for f in ctx.pieces:
        ob = bpy.data.objects.get(f'{ctx.room}__{f["id"]}')
        if ob:
            owned.add(ob.name); owned.update(c.name for c in ob.children_recursive)
    boxes = [f['box'] for f in ctx.pieces]
    walls = lib.LAYOUT['walls']
    for o in objs:
        if o.name in owned or not o.data.vertices: continue
        ws = [o.matrix_world @ v.co for v in o.data.vertices]
        x0, x1 = min(w.x for w in ws), max(w.x for w in ws)
        z0, z1 = min(-w.y for w in ws), max(-w.y for w in ws)
        y0, y1 = min(w.z for w in ws), max(w.z for w in ws)
        if y0 >= 1.9 or y1 - y0 <= .03: continue
        t = .03
        if any(x0 >= b['x'] - t and x1 <= b['x'] + b['w'] + t and z0 >= b['z'] - t and z1 <= b['z'] + b['d'] + t for b in boxes):
            continue
        near = any(x0 < r['x'] + r['w'] + .05 and x1 > r['x'] - .05 and z0 < r['z'] + r['d'] + .05 and z1 > r['z'] - .05 for r in walls)
        if near and min(x1 - x0, z1 - z0) <= .15:
            continue
        problems.append(f'{o.name}: decor stands on walkable floor (x {x0:.2f}..{x1:.2f}, z {z0:.2f}..{z1:.2f}, '
                        f'y {y0:.2f}..{y1:.2f}); keep it on a furniture footprint, on a wall (≤15 cm), above 1.9 m or flat')
    mats = {m for o in objs for m in o.data.materials if m}
    for m in mats:
        report['materials'].append(m.name)
        if m.use_nodes:
            # lib.pbr(kind=...) materials: Mapping → KHR_texture_transform, Mix MULTIPLY → baseColorFactor (M-021)
            allowed = ALLOWED_NODES | ({'ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeMix'} if m.get('pbr_kind') else set())
            bad = {n.bl_idname for n in m.node_tree.nodes} - allowed
            if bad:
                problems.append(f'material {m.name}: nodes the glTF export drops: {sorted(bad)}')
            for n in m.node_tree.nodes:
                if n.bl_idname == 'ShaderNodeTexImage' and n.image:
                    report['images'].append(f'{n.image.name} {n.image.size[0]}x{n.image.size[1]}')
                    if max(n.image.size) > 2048:
                        problems.append(f'{n.image.name}: larger than 2048 px')
    budget = BUDGET.get(ctx.room, DEFAULT_BUDGET)
    if report['triangles'] > budget:
        problems.append(f'{report["triangles"]} triangles, budget {budget}')
    report['images'] = sorted(set(report['images']))
    report['problems'] = problems
    return report


def camera(name, pos, target, lens=16):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.sensor_width = 36
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = lib.bl(pos[0], pos[1], pos[2])
    d = Vector(lib.bl(target[0], target[1], target[2])) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob


def default_views(room):
    door = next((d for d in lib.LAYOUT['doors'] if d['id'] == room), None)
    area = next(r for r in lib.LAYOUT['rooms'] if r['id'] == room)['areas'][0]
    cx, cz = area['x'] + area['w'] / 2, area['z'] + area['d'] / 2
    if door:
        b = door['box']
        dx, dz = b['x'] + b['w'] / 2, b['z'] + b['d'] / 2
        k = .35 / max(1e-6, math.hypot(cx - dx, cz - dz))
        pos = (dx + (cx - dx) * k, dz + (cz - dz) * k, 1.55)
    else:
        pos = (area['x'] + .3, area['z'] + .3, 1.6)
    return [{'name': 'entrance', 'pos': list(pos), 'target': [cx, cz, 1.1], 'lens': 14}]


def render(ctx, opts):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = 'GPU'
    except Exception:
        pass
    scene.cycles.samples = opts['samples']
    scene.cycles.use_denoising = True
    scene.render.resolution_x = opts['res']
    scene.render.resolution_y = opts['res'] * 9 // 16
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = opts.get('exposure', 1.0)
    out = os.path.join(ctx.here, 'preview')
    os.makedirs(out, exist_ok=True)
    vpath = os.path.join(ctx.here, 'views.json')
    views = json.load(open(vpath)) if os.path.exists(vpath) else default_views(ctx.room)
    for v in views:
        cam = camera(v['name'], v['pos'], v['target'], v.get('lens', 16))
        scene.camera = cam
        scene.render.filepath = os.path.join(out, f'{v["name"]}.png')
        bpy.ops.render.render(write_still=True)
        print('rendered', scene.render.filepath)


def main():
    room, opts = args()
    reset()
    world()
    shell.build_shell()
    ctx = build_room(room)
    if not opts['nolights'] and ctx.ceiling_light:
        shell.ceiling_lights([room])
    report = check(ctx)
    os.makedirs(os.path.join(ctx.here, 'preview'), exist_ok=True)
    json.dump(report, open(os.path.join(ctx.here, 'preview', 'check.json'), 'w'), indent=1)
    print(json.dumps({k: report[k] for k in ('objects', 'triangles', 'problems')}, indent=1))
    if opts['views']:
        render(ctx, opts)


if __name__ == '__main__' and not os.environ.get('M019_IMPORT'):
    main()
