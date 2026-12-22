# M-033: the gore set of the red room and of the climb's third floor, modelled here: a torn cloth, a dirty bandage, lumps
# nobody can name, splinters of bone, a stained saw. No body. One mesh each, one 1024 atlas (colour, bumps, roughness)
# baked from the texture pack; the meshes go out as numbers (shared/decor/gore-data.ts), so nothing has to load a model.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/gore_set.py -- PACK_DIR OUT_DIR
import base64, math, os, random, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector, noise

pack, out = sys.argv[sys.argv.index('--') + 1:][:2]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
SIZE = 1024
random.seed(33)


def link(name, mesh):
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    return o


def only(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def modify(o, kind, **values):
    m = o.modifiers.new(kind, kind)
    for k, v in values.items():
        setattr(m, k, v)
    only(o)
    bpy.ops.object.modifier_apply(modifier=m.name)


# ── The pieces, each about its own middle, standing on z = 0 ──
def cloth():
    """A torn shirt's worth of cloth, dropped over two lumps by the solver."""
    bm = bmesh.new()
    n, w, d = 56, .62, .48
    bmesh.ops.create_grid(bm, x_segments=n, y_segments=44, size=.5)
    for v in bm.verts:
        v.co = Vector((v.co.x * w, v.co.y * d, .2))
    torn = [f for f in bm.faces if (lambda c: max(abs(c.x) / w, abs(c.y) / d) * 2 + .55 * noise.noise(Vector((c.x * 16, c.y * 16, 3))) > .93)(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=torn, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for _ in range(3):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True)
    seen, best = set(), []
    for v in bm.verts:
        if v not in seen:
            seen.add(v); isle, heap = [v], [v]
            while heap:
                for e in heap.pop().link_edges:
                    for u in e.verts:
                        if u not in seen:
                            seen.add(u); isle.append(u); heap.append(u)
            best = max(best, isle, key=len)
    kept = set(best)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in kept], context='VERTS')
    # Pushed together, so that it falls into folds.
    for v in bm.verts:
        x, y = v.co.x, v.co.y
        v.co = Vector((x * .88 + .02 * noise.noise(v.co * 9), y * .88, .13 + .02 * math.sin(x * 38 + 5 * noise.noise(v.co * 4)) + .014 * math.sin(y * 27 + x * 12)))
    mesh = bpy.data.meshes.new('cloth'); bm.to_mesh(mesh); bm.free()
    o = link('cloth', mesh)
    props = []
    for x, y, r in ((-.08, .04, .055), (.12, -.05, .04), (.02, .12, .03)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, r * .4)); props.append(bpy.context.object)
    bpy.ops.mesh.primitive_plane_add(size=3); props.append(bpy.context.object)
    for p in props:
        p.modifiers.new('c', 'COLLISION'); p.collision.thickness_outer = .004; p.collision.cloth_friction = 70
    m = o.modifiers.new('cloth', 'CLOTH')
    m.settings.quality = 12; m.settings.mass = .25; m.settings.bending_stiffness = .4; m.settings.air_damping = 6
    m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .004; m.collision_settings.distance_min = .004
    m.point_cache.frame_end = 60
    for f in range(1, 61):
        scene.frame_set(f)
    only(o); bpy.ops.object.modifier_apply(modifier='cloth')
    for p in props:
        bpy.data.objects.remove(p)
    modify(o, 'SOLIDIFY', thickness=.004, offset=0)
    modify(o, 'DECIMATE', ratio=.24)
    return o


def ribbon(name, points, width, lift):
    """A strip along `points` (x, y, z), `width` across."""
    bm = bmesh.new(); rows = []
    for i, p in enumerate(points):
        a, b = Vector(points[max(0, i - 1)]), Vector(points[min(len(points) - 1, i + 1)])
        along = (b - a).normalized(); side = lift(i / (len(points) - 1), along)
        rows.append([bm.verts.new(Vector(p) + side * width * k + Vector((0, 0, .003 * noise.noise(Vector((i * .7, k * 4, 1)))))) for k in (-.5, -.17, .17, .5)])
    for r, s in zip(rows, rows[1:]):
        for k in range(3):
            bm.faces.new((r[k], r[k + 1], s[k + 1], s[k]))
    mesh = bpy.data.meshes.new(name); bm.to_mesh(mesh); bm.free()
    return link(name, mesh)


def bandage():
    """A roll lying on its side, with its end pulled out over the floor."""
    pts = []
    for i in range(76):  # the roll, standing on its edge
        t = i / 75; a = t * math.tau * 4.4; r = .014 + .026 * t
        pts.append((r * math.cos(a), r * math.sin(a), .037))
    x0, y0 = pts[-1][0], pts[-1][1]
    for i in range(1, 46):
        t = i / 45
        pts.append((x0 - .02 * t + .42 * t, y0 + .1 * math.sin(t * 5.2) * t + .05 * t, .037 * max(0, 1 - t * 4) ** 2 + .006 + .012 * abs(math.sin(t * 17)) * (1 - t * .6)))
    def lift(t, along):
        lie = min(1, max(0, (t - .62) / .1)); up = Vector((0, 0, 1)); flat = up.cross(along).normalized()
        return (up * (1 - lie) + flat * lie).normalized()
    o = ribbon('bandage', pts, .07, lift)
    modify(o, 'SOLIDIFY', thickness=.0022, offset=0)
    low = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:
        v.co.z -= low
    return o


def lump(name, seed, size):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    for v in bm.verts:
        c = v.co.copy(); s = Vector((seed, seed * 2, 0))
        k = 1 + .55 * noise.noise(c * 1.1 + s) + .28 * noise.noise(c * 2.6 + s) - .16 * abs(noise.noise(c * 5 + s))
        v.co = Vector((c.x * k * size[0], c.y * k * size[1], max(-.42, c.z * k) * size[2]))
    low = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= low + .003
    mesh = bpy.data.meshes.new(name); bm.to_mesh(mesh); bm.free()
    o = link(name, mesh); modify(o, 'DECIMATE', ratio=.16)
    return o


def splinters():
    """Three pieces of a broken tube, open and jagged."""
    bm = bmesh.new()
    for k, (x, y, turn, length, r, arc) in enumerate(((0, 0, .3, .13, .013, 4.4), (.07, .05, 1.9, .085, .011, 3), (-.05, .055, -.7, .06, .012, 2.5))):
        rows = []
        for i in range(9):
            t = i / 8; row = []
            for j in range(11):
                a = -arc / 2 + arc * j / 10
                end = (.35 * noise.noise(Vector((j * .9, k * 7, 2))) * length) * (1 if t > .5 else -1) * abs(2 * t - 1) ** 4
                swell = 1 + .35 * (2 * t - 1) ** 2 * (1 if k == 0 else .3)
                p = Vector(((t - .5) * length + end, r * swell * math.sin(a), r * swell * math.cos(a) * .9))
                p = Vector((p.x * math.cos(turn) - p.y * math.sin(turn) + x, p.x * math.sin(turn) + p.y * math.cos(turn) + y, p.z + r * .72))
                row.append(bm.verts.new(p))
            rows.append(row)
        for r0, r1 in zip(rows, rows[1:]):
            for j in range(10):
                bm.faces.new((r0[j], r0[j + 1], r1[j + 1], r1[j]))
    mesh = bpy.data.meshes.new('bones'); bm.to_mesh(mesh); bm.free()
    o = link('bones', mesh); modify(o, 'SOLIDIFY', thickness=.0045, offset=-1)
    low = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:
        v.co.z -= low
    return o


def outline(name, loops, thick, bevel):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = thick / 2 - bevel; c.bevel_depth = bevel; c.bevel_resolution = 1 if bevel > .002 else 0
    for loop in loops:
        s = c.splines.new('POLY'); s.points.add(len(loop) - 1); s.use_cyclic_u = True
        for p, (x, y) in zip(s.points, loop):
            p.co = (x, y, 0, 1)
    o = link(name, c); only(o); bpy.ops.object.convert(target='MESH')
    return bpy.context.object


def smooth_loop(points, steps=4):
    n = len(points); res = []
    for i in range(n):
        p0, p1, p2, p3 = (Vector(points[(i + k) % n]) for k in (-1, 0, 1, 2))
        for s in range(steps):
            t = s / steps
            res.append(tuple(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)))
    return res


def saw():
    """An old hand saw, 52 cm: the blade with its teeth, the wooden grip."""
    teeth, x0, x1 = 44, -.06, .36
    edge = []
    for i in range(teeth):
        x = x0 + (x1 - x0) * i / teeth; step = (x1 - x0) / teeth
        y = -.052 + .012 * i / teeth
        edge += [(x, y), (x + step * .75, y - .0065)]
    blade = outline('blade', [edge + [(x1, -.04), (x1 + .004, -.004), (.3, .008), (x0, .05)]], .0022, .0004)
    grip = outline('grip', [smooth_loop([(-.05, .058), (-.085, .066), (-.13, .06), (-.165, .064), (-.172, .046), (-.158, .02), (-.166, -.014), (-.178, -.04), (-.166, -.06), (-.13, -.058), (-.09, -.066), (-.045, -.05), (-.03, 0)], 3),
                            smooth_loop([(-.088, .034), (-.128, .036), (-.134, .01), (-.138, -.026), (-.1, -.034), (-.08, -.004)], 3)], .023, .0055)
    blade.location.z = .012; grip.location.z = .0115
    return blade, grip


# ── Materials: the pack's pictures, thrown on from the sides, with blood soaked in ──
def material(name, picture, scale, tint, blood, rough, bumps, stain_at=.5, stain=(.045, .0035, .003), stain_rough=.16):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; N, L = t.nodes, t.links
    bsdf = N['Principled BSDF'] if 'Principled BSDF' in N else N.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Metallic'].default_value = 0
    co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3
    L.new(co.outputs['Object'], mp.inputs['Vector'])
    def image(suffix, space):
        n = N.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(pack, picture + suffix + '.jpg')); n.image.colorspace_settings.name = space
        n.projection = 'BOX'; n.projection_blend = .35; L.new(mp.outputs['Vector'], n.inputs['Vector']); return n
    colour = image('', 'sRGB')
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
    L.new(colour.outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = (*tint, 1)
    cloud = N.new('ShaderNodeTexNoise'); cloud.inputs['Scale'].default_value = blood; cloud.inputs['Detail'].default_value = 7; cloud.inputs['Distortion'].default_value = .6
    L.new(co.outputs['Object'], cloud.inputs['Vector'])
    ramp = N.new('ShaderNodeMapRange'); ramp.inputs['From Min'].default_value = stain_at - .05; ramp.inputs['From Max'].default_value = stain_at + .06; L.new(cloud.outputs['Fac'], ramp.inputs['Value'])
    soak = N.new('ShaderNodeMix'); soak.data_type = 'RGBA'
    L.new(ramp.outputs['Result'], soak.inputs[0]); L.new(mix.outputs[2], soak.inputs[6]); soak.inputs[7].default_value = (*stain, 1)
    L.new(soak.outputs[2], bsdf.inputs['Base Color'])
    r = N.new('ShaderNodeMix'); r.data_type = 'FLOAT'; L.new(ramp.outputs['Result'], r.inputs[0]); r.inputs[2].default_value = rough; r.inputs[3].default_value = stain_rough
    L.new(r.outputs[0], bsdf.inputs['Roughness'])
    fine = N.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = blood * 6; fine.inputs['Detail'].default_value = 5; L.new(co.outputs['Object'], fine.inputs['Vector'])
    grey = N.new('ShaderNodeRGBToBW'); L.new(colour.outputs['Color'], grey.inputs[0])
    add = N.new('ShaderNodeMath'); add.operation = 'ADD'; L.new(grey.outputs[0], add.inputs[0]); L.new(fine.outputs['Fac'], add.inputs[1])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = bumps; bump.inputs['Distance'].default_value = .004
    L.new(add.outputs[0], bump.inputs['Height']); L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


FLESH = material('flesh', 'flesh', 5, (.8, .5, .46), 13, .3, .8, .5, (.05, .004, .004), .14)
CLOTH = material('cloth', 'bandage', 3.4, (.6, .58, .56), 5.5, .92, .5, .47)
LINT = material('lint', 'bandage', 6, (.95, .88, .74), 11, .9, .5, .53)
BONE = material('bone', 'bandage', .5, (1.05, .92, .7), 24, .5, .25, .57, (.07, .008, .006), .2)
STEEL = material('steel', 'rusty_metal', 3, (.72, .72, .74), 9, .42, .4, .52)
WOOD = material('wood', 'rusty_metal', .4, (.42, .24, .13), 16, .6, .25, .55)

pieces = {}
for name, o, m in (('cloth', cloth(), CLOTH), ('bandage', bandage(), LINT), ('lump1', lump('lump1', 3.1, (.085, .055, .042)), FLESH), ('lump2', lump('lump2', 9.4, (.05, .042, .034)), FLESH),
                   ('lump3', lump('lump3', 17.7, (.034, .058, .026)), FLESH), ('bones', splinters(), BONE)):
    o.data.materials.clear(); o.data.materials.append(m); pieces[name] = o
blade, grip = saw()
for o, m in ((blade, STEEL), (grip, WOOD)):
    o.data.materials.clear(); o.data.materials.append(m)
only(blade); bpy.ops.object.transform_apply(location=True); only(grip); bpy.ops.object.transform_apply(location=True)
grip.select_set(True); blade.select_set(True); bpy.context.view_layer.objects.active = blade; bpy.ops.object.join(); blade.name = 'saw'; pieces['saw'] = blade

for i, (name, o) in enumerate(pieces.items()):
    only(o)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(180 if name.startswith('lump') else 50))
    o.location = ((i % 4) * .9, (i // 4) * .9, 0)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
bpy.ops.object.select_all(action='DESELECT')
for o in pieces.values():
    o.select_set(True)
bpy.context.view_layer.objects.active = pieces['cloth']
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.003, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.004, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')

# ── The bake ──
bpy.ops.mesh.primitive_plane_add(size=12); ground = bpy.context.object
scene.render.engine = 'CYCLES'; scene.cycles.samples = 32
scene.render.bake.margin = 6
world = bpy.data.worlds.new('w'); scene.world = world


def bake(kind, colour, **extra):
    img = bpy.data.images.new(kind, SIZE, SIZE, alpha=False, float_buffer=False); img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    for m in bpy.data.materials:
        if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:
            n = m.node_tree.nodes.get('target') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'target'; n.image = img; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT')
    for o in pieces.values():
        o.select_set(True)
    bpy.context.view_layer.objects.active = pieces['cloth']
    bpy.ops.object.bake(type=kind, use_clear=True, **extra)
    a = np.empty(SIZE * SIZE * 4, dtype=np.float32); img.pixels.foreach_get(a)
    return a.reshape(SIZE, SIZE, 4)[..., :3]


def save(name, a):
    img = bpy.data.images.new(name, SIZE, SIZE, alpha=False); img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones((SIZE, SIZE, 1))], 2).astype(np.float32).ravel())
    img.filepath_raw = os.path.join(out, name + '.png'); img.file_format = 'PNG'; img.save()


colour = bake('DIFFUSE', True, pass_filter={'COLOR'})
ao = bake('AO', False)[..., :1]
bumps = bake('NORMAL', False)
rough = bake('ROUGHNESS', False)[..., :1]
faces = bake('NORMAL', False, normal_space='OBJECT')[..., 2:3]
scene.view_settings.view_transform = 'Standard'
save('gore', colour * (.35 + .65 * ao))
# A phone has no light of its own on them: the shade of a thing under a lamp is in the picture.
save('gore_phone', colour * (.25 + .75 * ao) * (.55 + .6 * np.clip(faces * 2 - 1, -.4, 1)))
save('gore_bumps', bumps); save('gore_rough', np.repeat(rough, 3, 2))
save('gore_wet', np.concatenate([bumps[..., :2], rough], 2))

# ── The numbers ──
lines = []
for name, o in pieces.items():
    me = o.data; uv = me.uv_layers.active.data; seen, verts, index = {}, [], []
    normals = [Vector(n.vector) for n in me.corner_normals]
    for tri in me.polygons:
        for li in tri.loop_indices:
            p, n, t = me.vertices[me.loops[li].vertex_index].co, normals[li], uv[li].uv
            key = (round(p.x, 5), round(p.y, 5), round(p.z, 5), round(n.x, 1), round(n.y, 1), round(n.z, 1), round(t.x, 4), round(t.y, 4))
            if key not in seen:
                seen[key] = len(verts); verts.append(((p.x, p.z, -p.y), (n.x, n.z, -n.y), (t.x, t.y)))
            index.append(seen[key])
    pos = np.array([v[0] for v in verts]); nor = np.array([v[1] for v in verts]); tex = np.array([v[2] for v in verts])
    raw = np.round(pos * 32767).astype('<i2').tobytes() + np.round(np.clip(tex, 0, 1) * 65535).astype('<u2').tobytes() + np.array(index, '<u2').tobytes() + np.round(np.clip(nor, -1, 1) * 127).astype('i1').tobytes()
    size = pos.max(0) - pos.min(0)
    print('PIECE', name, len(verts), 'corners', len(index) // 3, 'triangles', [round(float(v), 3) for v in size])
    lines.append(f"  {name}: {{ corners: {len(verts)}, triangles: {len(index) // 3}, data: '{base64.b64encode(raw).decode()}' }},")
with open(os.path.join(out, 'gore-data.ts'), 'w') as f:
    f.write('// Made by tools/blender/gore_set.py (M-033): positions (metres · 32767), uv, triangles, normals. Do not edit.\nexport const GORE = {\n' + '\n'.join(lines) + '\n} as const;\n')

# ── A picture to look at ──
for i, o in enumerate(pieces.values()):
    o.location = ((i % 4) * .42 - (.1 if i == 0 else 0) + (.1 if i == 2 else 0), (i // 4) * .42, 0)
cam = bpy.data.cameras.new('c'); co = link('c', cam); cam.lens = 30; co.location = (.62, -.85, .95)
co.rotation_euler = (Vector((.62, .2, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler(); scene.camera = co
lamp = bpy.data.lights.new('l', 'SPOT'); lo = link('l', lamp); lamp.energy = 60; lamp.spot_size = 1.6; lamp.shadow_soft_size = .05; lo.location = (.1, -.9, 1.1)
lo.rotation_euler = (Vector((.62, .2, 0)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.resolution_x, scene.render.resolution_y = 1280, 720; scene.cycles.samples = 48
scene.render.image_settings.file_format = 'JPEG'; scene.render.filepath = os.path.join(out, 'preview.jpg'); bpy.ops.render.render(write_still=True)
