"""Cycles pictures of the flat from the game's own cameras (M-040): what the TV and the phones should come close to.

blender -b --factory-startup -P tools/blender/reference.py -- [--out logs/m040/ref] [--only living,living-tvwall]
                                                              [--samples 128] [--flat logs/m040/flat.blend] [--no-people]

Same flat, layout, lamps and sky as bake.py; the views are in reference_views.json (the game script reads it too).
AgX, +1 stop: the game's tone mapping in acts 1-2 (shared/level/look.ts TONE). Doors shut, every lamp on; the views in
`off` once more by daylight only. The flat is built once and kept in --flat (delete it after a change).
"""
import json, math, os, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ['M019_IMPORT'] = '1'
import bake  # noqa: E402
import lib  # noqa: E402

REPO = os.path.join(HERE, '..', '..')
VIEWS = json.load(open(os.path.join(HERE, 'reference_views.json')))
CAMERA = {'height': 2.48, 'aim': .66, 'fov': 74}  # shared/level/cameras.ts
EYE, PHONE_FOV = 1.53, 66                          # shared/constants.ts EYE_HEIGHT, client/play.ts
ART = '/Volumes/Xer/Millenials/Ress/Art/Characters'
MODELS = {'sebi': 'Sebi/3D/final/Sebi_final.glb', 'adita': 'Adita-M039/Adita_game.glb',
          **{c: f'Players-M038/{c}_tv.glb' for c in ('alex', 'rada', 'marica', 'klax')}}


def option(name, default=None):
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a[a.index(name) + 1] if name in a else default


def camera(pos, target, fov):
    data = bpy.data.cameras.new('ref')
    data.sensor_fit = 'VERTICAL'
    data.angle = math.radians(fov)
    data.clip_start = .03
    ob = bpy.data.objects.new('ref', data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = lib.bl(*pos)
    ob.rotation_euler = (Vector(lib.bl(*target)) - ob.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = ob


def phone(at, to, pitch):
    """Eye at `at`, looking level towards `to`, then `pitch`. In the game's metres; the scene is before WIDEN."""
    d = math.hypot(to[0] - at[0], to[1] - at[1])
    camera((lib.unwiden(at[0]), at[1], EYE), (lib.unwiden(at[0]) + to[0] - at[0], to[1], EYE + d * math.tan(pitch)), PHONE_FOV)


def person(who, at, face):
    """`who` standing at `at`, looking at `face`, in the first frame of a standing clip."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ART, MODELS[who]))
    new = [o for o in bpy.data.objects if o not in before]
    rig = next((o for o in new if o.type == 'ARMATURE'), None)
    clips = [a for a in bpy.data.actions if 'idle' in a.name.lower()]
    print(who, 'clips', [a.name for a in bpy.data.actions][:40])
    if rig and clips:
        rig.animation_data_create()
        for track in rig.animation_data.nla_tracks:
            track.mute = True
        rig.animation_data.action = clips[-1]
        if getattr(rig.animation_data, 'action_suitable_slots', None):
            rig.animation_data.action_slot = rig.animation_data.action_suitable_slots[0]
    bpy.context.scene.frame_set(1)
    # glTF people look along +z (three), Blender -y after the import.
    x, z = lib.unwiden(at[0]), at[1]
    yaw = math.atan2(face[0] - at[0], face[1] - at[1])
    turn = Matrix.Translation(lib.bl(x, z, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
    for o in new:
        if o.parent is None:
            o.matrix_world = turn @ o.matrix_world
    return new


def main():
    out = os.path.abspath(option('--out', os.path.join(REPO, 'logs', 'm040', 'ref')))
    flat = os.path.abspath(option('--flat', os.path.join(REPO, 'logs', 'm040', 'flat.blend')))
    only = set(filter(None, (option('--only') or '').split(',')))
    os.makedirs(out, exist_ok=True)
    if os.path.exists(flat):
        bpy.ops.wm.open_mainfile(filepath=flat)
    else:
        bake.build_flat()
        bpy.ops.wm.save_as_mainfile(filepath=flat)
    scene = bpy.context.scene
    bake.gpu(scene)
    scene.cycles.samples = int(option('--samples', 128))
    scene.cycles.use_denoising = True
    scene.render.use_persistent_data = True
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 1
    scene.render.image_settings.file_format = 'PNG'
    lamps = [o for o in bpy.data.objects if o.type == 'LIGHT']
    glows = []  # emissive shades: dark when the lamps are
    for m in bpy.data.materials:
        node = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        if node and node.inputs['Emission Strength'].default_value > 0 and max(node.inputs['Emission Color'].default_value[:3]) > .05:
            glows.append((node.inputs['Emission Strength'], node.inputs['Emission Strength'].default_value))

    def shoot(name, size, lit=True):
        if only and name not in only:
            return
        for l in lamps:
            l.hide_render = not lit
        for socket, strength in glows:
            socket.default_value = strength if lit else 0
        scene.render.resolution_x, scene.render.resolution_y = size
        scene.render.filepath = os.path.join(out, name + '.png')
        bpy.ops.render.render(write_still=True)
        print('REF', name, flush=True)
    for on in (True, False):
        for room, v in VIEWS['tv'].items():
            if on or room in VIEWS['off']:
                camera((v['x'], v['z'], CAMERA['height']), (v['tx'], v['tz'], CAMERA['aim']), CAMERA['fov'])
                shoot(f'tv-{room}' + ('' if on else '-off'), (960, 540), on)
        for name, v in VIEWS['phone'].items():
            if on or name in VIEWS['off']:
                phone(v['at'], v['to'], v['pitch'])
                shoot(f'phone-{name}' + ('' if on else '-off'), (1082, 500), on)
    if '--no-people' in sys.argv or not os.path.isdir(ART):
        return
    p = VIEWS['people']
    for who in p['ids']:
        if only and not {f'who-{who}-full', f'who-{who}-close', f'tvwho-{who}'} & only:
            continue
        people = person(who, p['at'], p['full'])
        for shot, pitch in (('full', -.28), ('close', .06)):
            phone(p[shot], p['at'], pitch)
            shoot(f'who-{who}-{shot}', (1082, 500))
        # And from the living room's camera, as the TV shows them.
        v = VIEWS['tv']['living']
        camera((v['x'], v['z'], CAMERA['height']), (v['tx'], v['tz'], CAMERA['aim']), CAMERA['fov'])
        shoot(f'tvwho-{who}', (960, 540))
        for o in people:
            bpy.data.objects.remove(o, do_unlink=True)
        for a in list(bpy.data.actions):
            bpy.data.actions.remove(a)


main()
