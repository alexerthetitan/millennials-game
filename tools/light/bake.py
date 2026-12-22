"""The light where people walk and in front of the doors (M-040 B2), from the same flat, lamps and sky as the lightmaps.

blender -b --factory-startup -P tools/light/bake.py -- POINTS.json shared/characters/light-data.ts [--flat logs/m040/flat.blend] [--samples 512]

POINTS.json: tools/light/points.ts. A speck of a white ball stands at every point (42 directions, nothing else sees it)
and Cycles bakes what falls on it, in the lightmaps' own unit (a white surface sends back that much): all the light with
the lamps on, the part of it that comes straight from the lamps (a shadow can take that away), and by daylight only.
Each is kept as 9 numbers per colour (order-2 polynomials of the normal, the game's axes); see shared/characters/light.ts.
"""
import json, os, sys
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'blender'))
os.environ['M019_IMPORT'] = '1'
import bake  # noqa: E402
import lib  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
source, out = args[0], args[1]
flat = os.path.abspath(args[args.index('--flat') + 1] if '--flat' in args else os.path.join(HERE, '..', '..', 'logs', 'm040', 'flat.blend'))
samples = int(args[args.index('--samples') + 1]) if '--samples' in args else 512
data = json.load(open(source))
spots = data['points'] + data['sides']
if os.path.exists(flat):
    bpy.ops.wm.open_mainfile(filepath=flat)
else:
    bake.build_flat()
scene = bpy.context.scene
bake.gpu(scene)
scene.cycles.samples = samples
scene.cycles.use_denoising = False

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=.01)
ball = bpy.context.object
unit = np.array([v.co[:] for v in ball.data.vertices]) / .01
faces = [tuple(p.vertices) for p in ball.data.polygons]
bpy.data.objects.remove(ball)
n = len(unit)
at = np.array([lib.bl(lib.unwiden(s['x']), s['z'], s['y']) for s in spots])
mesh = bpy.data.meshes.new('light-specks')
mesh.from_pydata([tuple(p + u * .01) for p in at for u in unit], [], [tuple(i * n + v for v in f) for i in range(len(spots)) for f in faces])
mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
white = bpy.data.materials.new('light-specks')
white.use_nodes = True
white.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
mesh.materials.append(white)
mesh.color_attributes.new('light', 'FLOAT_COLOR', 'POINT')
mesh.color_attributes.active_color_index = 0
specks = bpy.data.objects.new('light-specks', mesh)
scene.collection.objects.link(specks)
for ray in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'):
    setattr(specks, ray, False)
bpy.ops.object.select_all(action='DESELECT')
specks.select_set(True)
bpy.context.view_layer.objects.active = specks

lamps = [o for o in bpy.data.objects if o.type == 'LIGHT']
glows = []
for m in bpy.data.materials:
    node = next((x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
    if node and node.inputs['Emission Strength'].default_value > 0 and max(node.inputs['Emission Color'].default_value[:3]) > .05:
        glows.append((node.inputs['Emission Strength'], node.inputs['Emission Strength'].default_value))


def lights(on):
    for l in lamps:
        l.hide_render = not on
    for socket, strength in glows:
        socket.default_value = strength if on else 0


def measure(passes):
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, target='VERTEX_COLORS', use_clear=True)
    raw = np.empty(len(mesh.vertices) * 4, np.float32)
    mesh.color_attributes['light'].data.foreach_get('color', raw)
    return raw.reshape(len(spots), n, 4)[:, :, :3]


# The game's axes: x, height, -y.
x, y, z = unit[:, 0], unit[:, 2], -unit[:, 1]
basis = np.stack([np.ones(n), x, y, z, x * y, y * z, 3 * y * y - 1, x * z, x * x - z * z], 1)
fit = np.linalg.pinv(basis)
lights(True)
full = measure({'DIRECT', 'INDIRECT'})
direct_on = measure({'DIRECT'})
lights(False)
day = measure({'DIRECT', 'INDIRECT'})
direct_day = measure({'DIRECT'})
lamp = np.maximum(direct_on - direct_day, 0)
# Thousandths, whole numbers.
pack = lambda e: [int(round(v * 1000)) for v in (fit @ e).reshape(-1)]
result = []
for i, s in enumerate(spots):
    result.append({**s, 'on': pack(full[i]), 'lamp': pack(lamp[i]), 'off': pack(day[i])})
    err = np.abs(basis @ (fit @ full[i]) - full[i]).mean() / max(full[i].mean(), 1e-6)
    print('SPOT', s.get('door', ''), s['room'], s['x'], s['z'], 'on', full[i].mean().round(3), 'lamp', lamp[i].mean().round(3), 'off', day[i].mean().round(4), 'fit', err.round(3), flush=True)
k = len(data['points'])
rows = lambda list_: '[\n' + ''.join(json.dumps(r, separators=(',', ':')) + ',\n' for r in list_) + ']'
with open(out, 'w') as f:
    f.write('// Made by tools/light/bake.py (M-040): do not edit. See light.ts.\n'
            'export interface Spot { room: string; x: number; y: number; z: number; on: number[]; lamp: number[]; off: number[]; door?: string }\n'
            f'export const points: Spot[] = {rows(result[:k])};\nexport const sides: Spot[] = {rows(result[k:])};\n')
