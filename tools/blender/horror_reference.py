"""Cycles pictures of act 3's bathroom, lit by one torch (M-033): what the game's blood and tiles should come close to.

node --disable-warning=ExperimentalWarning tools/decor/marks.ts bath > marks.json
blender -b --factory-startup -P tools/blender/horror_reference.py -- --marks marks.json --out DIR [--samples 96]

The flat is reference.py's flat.blend (run that once first), with every lamp out; the blood and the grime are the same
pictures at the same places as in the game (shared/decor/horror.ts), as planes 3 mm off the surface.
"""
import json, math, os, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ['M019_IMPORT'] = '1'
import bake  # noqa: E402
import lib  # noqa: E402

PACK = '/Volumes/Xer/Millenials/Ress/Art/Textures-M040-M033/horror'
EYE = 1.53
arg = lambda name, default=None: sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
# The game's x, height, z; lib.bl takes x, z, height.
at = lambda x, y, z: Vector(lib.bl(lib.unwiden(x), z, y))
way = lambda x, y, z: Vector(lib.bl(x, z, y)) - Vector(lib.bl(0, 0, 0))


def material(atlas):
    m = bpy.data.materials.new('m033_' + atlas)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')

    def picture(file, data):
        t = n.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(PACK, file))
        t.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        return t
    colour = picture(atlas + '_atlas.png', False)
    l.new(colour.outputs['Color'], b.inputs['Base Color'])
    l.new(colour.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = .9
    if atlas == 'blood':
        l.new(picture('blood_atlas_rough.png', True).outputs['Color'], b.inputs['Roughness'])
        bump = n.new('ShaderNodeNormalMap')
        bump.inputs['Strength'].default_value = 1.4
        l.new(picture('blood_atlas_nor_gl.png', True).outputs['Color'], bump.inputs['Color'])
        l.new(bump.outputs['Normal'], b.inputs['Normal'])
        b.inputs['Coat Weight'].default_value = .5
        b.inputs['Coat Roughness'].default_value = .08
    return m


def main():
    out = os.path.abspath(arg('--out'))
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, '..', '..', 'logs', 'm040', 'flat.blend'))
    scene = bpy.context.scene
    bake.gpu(scene)
    scene.cycles.samples = int(arg('--samples', 96))
    scene.cycles.use_denoising = True
    scene.render.use_persistent_data = True
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = 0
    scene.render.image_settings.file_format = 'JPEG'
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            o.hide_render = True
    for m in bpy.data.materials:
        for node in m.node_tree.nodes if m.node_tree else []:
            if node.type == 'BSDF_PRINCIPLED':
                node.inputs['Emission Strength'].default_value = 0
    world = bpy.data.worlds.new('night')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.002, .003, .005, 1)
    scene.world = world
    looks = {a: material(a) for a in ('blood', 'grime')}
    for i, mark in enumerate(json.load(open(arg('--marks')))):
        u0, v0, u1, v1 = mark['part']
        w, h, n = mark['w'] / 2, mark['h'] / 2, Vector(mark['n'])
        right, up = way(*mark['right']), way(*mark['up'])
        centre = at(*mark['at']) + way(*n) * (.003 + i * .0002)
        mesh = bpy.data.meshes.new('mark')
        mesh.from_pydata([centre + right * a * w + up * b * h for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
        uv = mesh.uv_layers.new()
        for k, c in enumerate(((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
            uv.data[k].uv = c
        mesh.materials.append(looks[mark['atlas']])
        scene.collection.objects.link(bpy.data.objects.new('mark', mesh))
    data = bpy.data.lights.new('torch', 'SPOT')
    data.energy, data.spot_size, data.spot_blend, data.shadow_soft_size, data.color = 45, math.radians(62), .75, .03, (1, .95, .88)
    torch = bpy.data.objects.new('torch', data)
    cam = bpy.data.cameras.new('eye')
    cam.sensor_fit, cam.clip_start = 'VERTICAL', .03
    eye = bpy.data.objects.new('eye', cam)
    for o in (torch, eye):
        scene.collection.objects.link(o)
    scene.camera = eye
    look = lambda o, target: setattr(o, 'rotation_euler', (target - o.location).to_track_quat('-Z', 'Y').to_euler())

    def shoot(name, size, fov, pos, target, hand, aim):
        scene.render.resolution_x, scene.render.resolution_y = size
        cam.angle = math.radians(fov)
        eye.location, torch.location = at(*pos), at(*hand)
        look(eye, at(*target))
        look(torch, at(*aim))
        scene.render.filepath = os.path.join(out, name + '.jpg')
        bpy.ops.render.render(write_still=True)
        print('REF', name, flush=True)
    for name, (x, z, tx, tz, pitch) in {'bath-a': (5.75, 3.4, 5.85, 1.4, -.35), 'bath-b': (5.25, 2.3, 6.9, 2.5, -.12), 'bath-c': (5.6, 3.25, 5.75, 2.2, -.8)}.items():
        d = math.hypot(tx - x, tz - z)
        dx, dz = (tx - x) / d, (tz - z) / d
        target = (tx, EYE + d * math.tan(pitch), tz)
        shoot(name, (844, 390), 66, (x, EYE, z), target, (x - dz * .16, EYE - .2, z + dx * .16), target)
    yaw = .15
    dx, dz = -math.sin(yaw), -math.cos(yaw)
    x, z = 5.75, 2.9
    shoot('zoom-bath', (960, 540), 74, (4.95, 2.48, 3.58), (6, .66, 1.92), (x + dx * .3, 1.28, z + dz * .3), (x + dx * 3, 1.28 - .6, z + dz * 3))


main()
