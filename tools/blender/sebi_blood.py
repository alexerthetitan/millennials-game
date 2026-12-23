# M-033: the blood on the possessed Sebi, a layer of its own: his approved maps stay as they are. The soaked stains of the
# grime atlas are thrown on his shirt from the front, his hands are dipped; baked as one picture in his own texture
# layouts: red = the clothes' and legs' map, green = the hands', blue = the forearms' (M-070's model). The head is not touched.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/sebi_blood.py -- EXPORT/tv GRIME_ATLAS.png BLOOD_ATLAS.png OUT_DIR
# Once with EXPORT/phone too (its hands are laid out a little differently). EXPORT: the folder tools/sebi/pack.mjs reads.
# Then cwebp -q 80 -sharp_yuv OUT_DIR/sebi_blood.png -o shared/sebi/<tv|phone>/blood.webp, the phone's with -resize 512 512.
import os, sys
import bpy
import numpy as np
from mathutils import Vector

export, grime, blood, out = sys.argv[sys.argv.index('--') + 1:][:4]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(export, 'sebi.glb'))
scene = bpy.context.scene
SIZE = 1024
# Which material wears what, and which of its possessed pictures the preview shows.
KEYS = {'M12_Linen_Body': 'Body', 'Hands_B': 'Hands', 'M13_Hands_Tripo': 'Forearm'}
SHOWN = {'M12_Linen_Body': 'body', 'Hands_B': 'hands', 'M13_Hands_Tripo': 'forearm', 'SV3_Head': 'head', 'SV3_Face': 'face', 'SV2_Eye': 'eyes', 'SV3_Mouth': 'mouth'}
meshes = [o for o in scene.objects if o.type == 'MESH' and any(m and m.name in SHOWN for m in o.data.materials)]
parts = {key: [o for o in meshes if any(KEYS.get(m.name) == key for m in o.data.materials)] for key in KEYS.values()}
for o in scene.objects:
    if o.type == 'ARMATURE':
        o.data.pose_position = 'REST'
for o in meshes:
    if o.data.shape_keys:
        o.shape_key_clear()
    print('MESH', o.name, [m.name for m in o.data.materials], [round(v, 2) for v in o.dimensions])

# (atlas, part: left, bottom, right, top), as shared/decor/pictures.ts
PART = {'soaked_1': (grime, .31445, .70166, .5332, .99219), 'soaked_2': (grime, .54102, .70166, .79248, .99219), 'soaked_3': (grime, .00781, .69922, .30664, .99219),
        'soaked_4': (grime, .00781, .18848, .20605, .39551), 'drip': (blood, .16211, .67334, .44531, .99219), 'spray': (blood, .479, .40674, .71631, .6333), 'spray3': (blood, .25439, .40234, .47119, .6333)}
# On the shirt, seen from the front: middle across, middle up, width, height (metres), strength.
STAMPS = [('soaked_1', .05, 1.05, .30, .38, 1), ('soaked_4', -.08, 1.24, .19, .2, .95), ('soaked_3', -.09, .93, .2, .22, 1), ('drip', .03, .84, .26, .34, .9),
          ('spray', .04, 1.30, .34, .3, .9), ('spray3', -.02, .62, .3, .36, .8)]
images = {p: bpy.data.images.load(p) for p in (grime, blood)}


def node(t, kind, **values):
    n = t.nodes.new(kind)
    for k, v in values.items():
        setattr(n, k, v)
    return n


def maths(t, op, a, b=None, clamp=False):
    n = node(t, 'ShaderNodeMath', operation=op, use_clamp=clamp)
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            t.links.new(v, n.inputs[i])
    return n.outputs[0]


def fresh(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m


def finish(m, value):
    t = m.node_tree; e = node(t, 'ShaderNodeEmission'); o = node(t, 'ShaderNodeOutputMaterial')
    t.links.new(value, e.inputs['Color']); t.links.new(e.outputs[0], o.inputs['Surface']); return m


def shirt():
    m = fresh('shirt'); t = m.node_tree
    geo = node(t, 'ShaderNodeNewGeometry'); at = node(t, 'ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Position'], at.inputs[0])
    n = node(t, 'ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Normal'], n.inputs[0])
    front = maths(t, 'MULTIPLY_ADD', n.outputs['Y'], -2.2, True); total = None
    front.node.inputs[2].default_value = -.1
    for name, x, z, w, h, strength in STAMPS:
        path, x0, y0, x1, y1 = PART[name]
        u = maths(t, 'DIVIDE', maths(t, 'SUBTRACT', at.outputs['X'], x - w / 2), w); v = maths(t, 'DIVIDE', maths(t, 'SUBTRACT', at.outputs['Z'], z - h / 2), h)
        inside = maths(t, 'MULTIPLY', maths(t, 'MULTIPLY', maths(t, 'GREATER_THAN', u, 0), maths(t, 'LESS_THAN', u, 1)), maths(t, 'MULTIPLY', maths(t, 'GREATER_THAN', v, 0), maths(t, 'LESS_THAN', v, 1)))
        uv = node(t, 'ShaderNodeCombineXYZ')
        t.links.new(maths(t, 'ADD', maths(t, 'MULTIPLY', u, x1 - x0), x0), uv.inputs[0]); t.links.new(maths(t, 'ADD', maths(t, 'MULTIPLY', v, y1 - y0), y0), uv.inputs[1])
        tex = node(t, 'ShaderNodeTexImage', image=images[path]); t.links.new(uv.outputs[0], tex.inputs[0])
        one = maths(t, 'MULTIPLY', maths(t, 'MULTIPLY', tex.outputs['Alpha'], strength), inside)
        total = one if total is None else maths(t, 'MAXIMUM', total, one)
    return finish(m, maths(t, 'MULTIPLY', total, front))


def hands():
    m = fresh('hands'); t = m.node_tree
    geo = node(t, 'ShaderNodeNewGeometry'); at = node(t, 'ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Position'], at.inputs[0])
    cloud = node(t, 'ShaderNodeTexNoise'); cloud.inputs['Scale'].default_value = 16; cloud.inputs['Detail'].default_value = 6; t.links.new(geo.outputs['Position'], cloud.inputs['Vector'])
    drops = node(t, 'ShaderNodeTexNoise'); drops.inputs['Scale'].default_value = 60; drops.inputs['Detail'].default_value = 2; t.links.new(geo.outputs['Position'], drops.inputs['Vector'])
    along = maths(t, 'ABSOLUTE', at.outputs['X'])
    # Whole past the knuckles, ragged at the wrist, drops on the forearm.
    dipped = maths(t, 'MULTIPLY', maths(t, 'SUBTRACT', maths(t, 'ADD', along, maths(t, 'MULTIPLY', maths(t, 'SUBTRACT', cloud.outputs['Fac'], .5), .34)), WRIST), 22, True)
    worn = maths(t, 'MULTIPLY', dipped, maths(t, 'ADD', maths(t, 'MULTIPLY', cloud.outputs['Fac'], 1.1), .32, True))
    spots = maths(t, 'MULTIPLY', maths(t, 'SUBTRACT', drops.outputs['Fac'], .66), 14, True)
    return finish(m, maths(t, 'MAXIMUM', worn, maths(t, 'MULTIPLY', spots, .9)))


reach = [abs((o.matrix_world @ v.co).x) for o in parts['Hands'] for v in o.data.vertices]
WRIST = max(reach) - .175
print('HANDS', round(min(reach), 3), round(max(reach), 3))
own = {o: list(o.data.materials) for o in meshes}; masks = {}
scene.render.engine = 'CYCLES'; scene.cycles.samples = 4; scene.render.bake.margin = 4
for key, make in (('Body', shirt), ('Hands', hands), ('Forearm', hands)):
    img = bpy.data.images.new('mask' + key, SIZE, SIZE, alpha=False); img.colorspace_settings.name = 'Non-Color'
    spare = bpy.data.images.new('spare' + key, 8, 8)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts[key]:
        for i, m in enumerate(own[o]):
            mine = KEYS.get(m.name) == key
            mat = make() if mine else fresh('none')
            tex = node(mat.node_tree, 'ShaderNodeTexImage', image=img if mine else spare); mat.node_tree.nodes.active = tex
            o.data.materials[i] = mat
        o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='EMIT', use_clear=True)
    a = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(a); masks[key] = a.reshape(SIZE, SIZE, 4)[..., 0]
both = np.zeros((SIZE, SIZE, 4), np.float32); both[..., 3] = 1
for i, key in enumerate(('Body', 'Hands', 'Forearm')):
    both[..., i] = masks[key]
img = bpy.data.images.new('sebi_blood', SIZE, SIZE, alpha=False); img.colorspace_settings.name = 'Non-Color'; img.pixels.foreach_set(both.ravel())
img.filepath_raw = os.path.join(out, 'sebi_blood.png'); img.file_format = 'PNG'; img.save()
print('SHARE', {key: round(float((mask > .3).mean()), 3) for key, mask in masks.items()})

# ── A picture to look at: his own materials, the possessed pictures, with the layer on ──
for o in meshes:
    for i, m in enumerate(own[o]):
        o.data.materials[i] = m
for m in {m for all_ in own.values() for m in all_}:
    if m.name not in SHOWN:
        continue
    t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); base = b.inputs['Base Color'].links[0].from_socket
    base.node.image = bpy.data.images.load(os.path.join(export, f'possessed-{SHOWN[m.name]}.jpg'))
    if m.name not in KEYS:
        continue
    channel = ('Body', 'Hands', 'Forearm').index(KEYS[m.name])
    tex = node(t, 'ShaderNodeTexImage', image=img); sep = node(t, 'ShaderNodeSeparateColor'); t.links.new(tex.outputs[0], sep.inputs[0])
    mix = node(t, 'ShaderNodeMix', data_type='RGBA'); t.links.new(sep.outputs[channel], mix.inputs[0]); t.links.new(base, mix.inputs[6]); mix.inputs[7].default_value = (.06, .004, .003, 1)
    t.links.new(mix.outputs[2], b.inputs['Base Color'])
    r = node(t, 'ShaderNodeMix', data_type='FLOAT'); t.links.new(sep.outputs[channel], r.inputs[0]); r.inputs[2].default_value = .5; r.inputs[3].default_value = .2; t.links.new(r.outputs[0], b.inputs['Roughness'])
cam = bpy.data.cameras.new('c'); c = bpy.data.objects.new('c', cam); scene.collection.objects.link(c); c.location = (.35, -2.7, 1.35); cam.lens = 50
c.rotation_euler = (Vector((0, 0, 1.12)) - c.location).to_track_quat('-Z', 'Y').to_euler(); scene.camera = c
l = bpy.data.lights.new('l', 'SPOT'); lo = bpy.data.objects.new('l', l); scene.collection.objects.link(lo); l.energy = 260; l.spot_size = 1; lo.location = (.7, -2.6, 1.5)
lo.rotation_euler = (Vector((0, 0, 1.15)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.resolution_x, scene.render.resolution_y = 1100, 800; scene.cycles.samples = 40
scene.render.image_settings.file_format = 'JPEG'; scene.render.filepath = os.path.join(out, 'sebi.jpg'); bpy.ops.render.render(write_still=True)
