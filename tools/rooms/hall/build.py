"""Hall ("Hol"): the entrance by the bathroom and the long corridor to the front door and bath 2.

Furniture: cubeShelf (black-brown Kallax lying across the opening, fabric boxes as drawers, plush toy on top),
washingMachine (front loader with hinged porthole and detergent drawer), builtInWardrobe (open built-in coat
corner: coats on a hook board, white shelf column, wire shoe shelf on top, shoes below), shoeCabinet (grey-oak
cabinet with tilt-out flaps and top drawers; shoeCabinet2 is a second one, M-030), shoeRack (black metal rack with shoes).
Decor: square dark frames with mirror centres, black floating shelves with lavender / a plant, the AC unit above
the arch, the intercom, the full-face mirror on the divider wall end (glass hall__decor__mirror), detergent bottles, key bowl, wall lamps.

All coordinates are game plan metres: x (right), z (down the plan), y (up); lib.bl converts to Blender.
"""
import math, random
import bpy, bmesh
from mathutils import Matrix, Vector
from lib import bl, hex_rgb, pbr, world_uv, import_model, fit_to, unwiden

COL = None
ROOM = 'hall'


# ================================================================ mesh helpers

def mesh(name, verts, faces, mat, smooth=False, uv=1.0):
    """Object from game-space verts (x, z, y) and faces; normals made consistent (outward)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([bl(*v) for v in verts], [], faces)
    me.update()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    COL.objects.link(ob)
    me.materials.append(mat)
    if smooth:
        me.shade_smooth()
    world_uv(ob, uv)
    return ob


def rbox(name, x0, x1, z0, z1, y0, y1, mat, bev=.003, segs=2, smooth=False):
    """Box with bevelled (rounded) edges over game ranges."""
    x0, x1 = sorted((x0, x1)); z0, z1 = sorted((z0, z1)); y0, y1 = sorted((y0, y1))
    v = [(x0, z0, y0), (x1, z0, y0), (x1, z1, y0), (x0, z1, y0), (x0, z0, y1), (x1, z0, y1), (x1, z1, y1), (x0, z1, y1)]
    f = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = mesh(name, v, f, mat)
    w = min(bev, min(x1 - x0, z1 - z0, y1 - y0) * .45)
    if w > 1e-4:
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=w, segments=segs, affect='EDGES', profile=.5, clamp_overlap=True)
        bm.to_mesh(ob.data); bm.free()
    if smooth:
        ob.data.shade_smooth()
    world_uv(ob)
    return ob


def lathe(name, profile, x, z, y, mat, seg=24, axis='y', smooth=True, closed=False, caps=True):
    """Surface of revolution. profile: [(r, h), ...] from one end to the other; r == 0 makes a pole.
    axis 'y': vertical through (x, z) from height y; 'x' / 'z': horizontal, h along +x / +z from (x, z, y).
    closed: the profile is a loop (last point joins the first): a solid ring with no cap discs.
    caps=False: an open surface (ends left open)."""
    verts, faces, rings = [], [], []
    for r, h in profile:
        if r < 1e-6:
            rings.append([len(verts)]); verts.append((0, 0, h))
        else:
            ring = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                ring.append(len(verts)); verts.append((r * math.cos(a), r * math.sin(a), h))
            rings.append(ring)
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for A, B in pairs:
        if len(A) == 1 and len(B) == 1: continue
        if len(A) == 1:
            faces += [(A[0], B[i], B[(i + 1) % seg]) for i in range(seg)]
        elif len(B) == 1:
            faces += [(A[i], A[(i + 1) % seg], B[0]) for i in range(seg)]
        else:
            faces += [(A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]) for i in range(seg)]
    if caps and not closed:
        if len(rings[0]) > 1: faces.append(tuple(rings[0]))
        if len(rings[-1]) > 1: faces.append(tuple(rings[-1]))
    if axis == 'y':
        g = [(x + a, z + b, y + h) for a, b, h in verts]
    elif axis == 'z':
        g = [(x + a, z + h, y + b) for a, b, h in verts]
    else:
        g = [(x + h, z + a, y + b) for a, b, h in verts]
    return mesh(name, g, faces, mat, smooth=smooth)


def loft(name, rings, mat, cap=True, smooth=True):
    """Skin consecutive rings (lists of game points, equal counts) into a closed tube; caps both ends."""
    n = len(rings[0])
    verts = [p for r in rings for p in r]
    faces = []
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if cap:
        faces.append(tuple(range(n)))
        faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    return mesh(name, verts, faces, mat, smooth=smooth)


def extrude(name, pts, a0, a1, mat, axis='z', rnd=.006, smooth=False):
    """Convex 2D outline extruded over a0..a1 with softened ends. axis 'z': pts (x, y) over game z;
    'x': pts (z, y) over game x."""
    cu = sum(p[0] for p in pts) / len(pts); cv = sum(p[1] for p in pts) / len(pts)
    size = max(max(abs(p[0] - cu), abs(p[1] - cv)) for p in pts)
    k = max(0.0, 1 - rnd / max(size, 1e-6))
    sh = [(cu + (u - cu) * k, cv + (v - cv) * k) for u, v in pts]
    r = min(rnd, abs(a1 - a0) / 3)
    layers = [(sh, a0), (pts, a0 + r), (pts, a1 - r), (sh, a1)] if r > 1e-4 else [(pts, a0), (pts, a1)]
    P = (lambda u, v, a: (u, a, v)) if axis == 'z' else (lambda u, v, a: (a, u, v))
    return loft(name, [[P(u, v, a) for u, v in ring] for ring, a in layers], mat, smooth=smooth)


def tube(name, path, r, mat, seg=8, smooth=True):
    """Round tube along a polyline of game points (rods, rails, cords)."""
    rings = []
    for i, p in enumerate(path):
        p = Vector(p)
        a = Vector(path[max(i - 1, 0)]); b = Vector(path[min(i + 1, len(path) - 1)])
        t = (b - a).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
        u = t.cross(ref).normalized(); w = t.cross(u).normalized()
        rings.append([tuple(p + (u * math.cos(2 * math.pi * k / seg) + w * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    return loft(name, rings, mat, smooth=smooth)


def blob(name, x, z, y, rx, rz, ry, mat, u=16, v=10):
    """Smooth ellipsoid centred at game (x, z, y)."""
    prof = [(math.sin(math.pi * i / v), -math.cos(math.pi * i / v)) for i in range(v + 1)]
    ob = lathe(name, [(r, h) for r, h in prof], 0, 0, 0, mat, seg=u)
    for vt in ob.data.vertices:
        vt.co = Vector(bl(x + vt.co.x * rx, z - vt.co.y * rz, y + vt.co.z * ry))
    world_uv(ob)
    return ob


def subsurf(ob, levels=1):
    m = ob.modifiers.new('subsurf', 'SUBSURF'); m.levels = levels; m.render_levels = levels
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    old = ob.data; ob.data = me; bpy.data.meshes.remove(old)
    me.shade_smooth()
    world_uv(ob)
    return ob


def join(objs, name):
    objs = [o for o in objs if o]
    root = objs[0]
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=root, object=root, selected_objects=objs,
                                       selected_editable_objects=objs):
            bpy.ops.object.join()
    root.name = name
    root.data.name = name
    return root


def decor(objs, name):
    return join(objs, f'{ROOM}__decor__{name}')


def open_part(objs, parent, fid, part, origin, kind, axis, amount):
    """Opening part as a child: origin on the hinge line (game point) or the closed position for drawers."""
    ob = join(objs, f'{ROOM}__{fid}__open_{part}')
    o = Vector(bl(*origin))
    ob.data.transform(Matrix.Translation(-o))
    ob.location = o
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()
    ob['open_kind'], ob['open_axis'], ob['open_max'] = kind, axis, amount
    return ob


def attach(objs, parent, name):
    ob = join(objs, name)
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()
    return ob


def model(asset, name, cx, cz, y0, yaw=0.0, h=None, keep=1.0):
    """A Poly Haven model at its own size (or scaled to height h), bottom centre at game (cx, cz, y0)."""
    ob = import_model(asset, COL, name)
    clean_materials(ob)
    if keep < 1:   # collapse-decimate dense scans (UVs survive)
        m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = keep
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear(); old = ob.data; ob.data = me; bpy.data.meshes.remove(old)
    hh = h or ob.dimensions.z
    fit_to(ob, cx - 1, cz - 1, 2, 2, y0, h=hh, yaw_deg=yaw)
    # bake the placement into the mesh so world_uv-style tools and joins see plain data
    ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix.Identity(4)
    return ob


def clean_materials(ob):
    """glTF imports multiply roughness through a Math node the exporter would drop: wire it straight through."""
    for m in ob.data.materials:
        if not m or not m.use_nodes: continue
        nt = m.node_tree
        for n in [n for n in nt.nodes if n.bl_idname == 'ShaderNodeMath']:
            src = next((l.from_socket for l in nt.links if l.to_node == n), None)
            dsts = [l.to_socket for l in nt.links if l.from_node == n]
            nt.nodes.remove(n)
            if src:
                for d in dsts:
                    nt.links.new(src, d)


# ================================================================ materials

def materials():
    """M-021: every material has base colour + normal + roughness. Real-texture surfaces use Poly Haven sets;
    flat colours use lib's shared detail kinds (colour kept, the kind carries roughness and normal). Whites are
    kept <= #e6e6e2 and blacks >= #1c1c1c so the bake does not blow out or crush them. Mirrors stay flat (step 4)."""
    M = {}
    M['white'] = pbr('hall_white_melamine', colour=hex_rgb('#e4e3df'), kind='painted')
    M['grey_oak'] = pbr('hall_grey_oak', 'grey_oak_veneer_01', tint=hex_rgb('#7f7262'), contrast=.6, res='1k', normal_strength=.4)
    M['grey_oak_dark'] = pbr('hall_grey_oak_inner', 'grey_oak_veneer_01', tint=hex_rgb('#6a5f52'), contrast=.4, res='1k', normal_strength=.3)
    M['kallax'] = pbr('hall_kallax_blackbrown', 'black_oak_veneer', tint=hex_rgb('#26221f'), contrast=.25, res='1k',
                      normal_strength=.3)
    M['frame'] = pbr('hall_frame_dark', 'black_oak_veneer', tint=hex_rgb('#221812'), contrast=.25, res='1k', normal_strength=.3)
    M['shelf_black'] = pbr('hall_shelf_black', 'black_oak_veneer', tint=hex_rgb('#1e1d1c'), contrast=.2, res='1k',
                           normal_strength=.2)
    M['chrome'] = pbr('hall_chrome', colour=(.82, .82, .84), metallic=1.0, kind='metal_brushed', normal_strength=.3)
    M['brushed'] = pbr('hall_brushed_steel', colour=(.72, .72, .72), metallic=1.0, kind='metal_brushed')
    M['black_metal'] = pbr('hall_black_metal', colour=hex_rgb('#1f1f21'), kind='painted')   # powder-coated steel
    M['washer'] = pbr('hall_washer_white', colour=hex_rgb('#e4e4e0'), kind='painted')
    M['washer_grey'] = pbr('hall_washer_grey', colour=hex_rgb('#9ea3a9'), metallic=1.0, kind='metal_brushed')
    M['washer_panel'] = pbr('hall_washer_panel', colour=hex_rgb('#24262a'), kind='plastic_gloss')
    M['display'] = pbr('hall_washer_display', colour=hex_rgb('#1c3a4a'), emission=((.35, .8, 1.0), .6), kind='plastic_gloss')
    M['glass_dark'] = pbr('hall_glass_dark', colour=(.1, .12, .14), alpha=.7, kind='glass')
    M['drum'] = pbr('hall_drum', colour=hex_rgb('#7a7d81'), metallic=1.0, kind='metal_brushed')
    M['rubber'] = pbr('hall_rubber_grey', colour=hex_rgb('#8d9196'), kind='rubber')
    M['ac'] = pbr('hall_ac_white', colour=hex_rgb('#e2e1d9'), kind='plastic_matte')
    M['ac_vent'] = pbr('hall_ac_vent', colour=hex_rgb('#3a3b3d'), kind='plastic_matte')
    M['mirror'] = pbr('hall_mirror', colour=(.92, .93, .94), metallic=1.0, roughness=.03)   # step 4 (reflections)
    M['ceramic'] = pbr('hall_ceramic_white', colour=hex_rgb('#e3e2dd'), kind='ceramic')
    M['stem'] = pbr('hall_lavender_stem', colour=hex_rgb('#76845f'), kind='fabric')     # dried stems: matte, fibrous
    M['flower'] = pbr('hall_lavender_flower', 'cotton_jersey', tint=hex_rgb('#8b78c4'), res='1k', normal_strength=.8)
    M['plush'] = pbr('hall_plush_brown', 'polar_fleece', tint=hex_rgb('#7d5f45'), res='1k', normal_strength=.5)
    M['plush_dark'] = pbr('hall_plush_dark', colour=hex_rgb('#2a201a'), kind='plastic_gloss')   # safety eyes / nose
    M['sweater'] = pbr('hall_plush_sweater', 'cotton_jersey', tint=hex_rgb('#d8a52b'), res='1k', normal_strength=.5)
    M['vase'] = pbr('hall_vase_glass', colour=(.85, .9, .9), alpha=.25, kind='glass')
    M['twig'] = pbr('hall_twig', 'dark_wood', tint=hex_rgb('#4a3a2c'), res='1k', normal_strength=.5)
    M['paper'] = pbr('hall_paper', colour=hex_rgb('#e4e4de'), kind='paper')
    M['fabric_box'] = pbr('hall_fabric_box_grey', 'jersey_melange', tint=hex_rgb('#8c8a86'), res='1k', normal_strength=.6)
    M['fabric_box_b'] = pbr('hall_fabric_box_beige', 'jersey_melange', tint=hex_rgb('#b5aa98'), res='1k', normal_strength=.6)
    M['slot'] = pbr('hall_handle_slot', colour=hex_rgb('#2a2928'), kind='plastic_matte')
    for k, c, kind in (('game_red', '#b4432b', 'cardboard'), ('game_blue', '#2f5e8c', 'cardboard'),
                       ('game_yellow', '#d8b24a', 'cardboard'), ('game_green', '#3e7a3f', 'cardboard'),
                       ('sole_white', '#e2e1dc', 'rubber'), ('sole_dark', '#2b2b2b', 'rubber'), ('sole_gum', '#a8784a', 'rubber'),
                       ('intercom', '#e4e3dd', 'plastic_gloss'), ('intercom_dark', '#5a5a5a', 'plastic_matte'),
                       ('lace', '#e4e4e0', 'fabric')):
        M[k] = pbr(f'hall_{k}', colour=hex_rgb(c), kind=kind)
    M['coat_black'] = pbr('hall_coat_black', 'fabric_leather_02', tint=hex_rgb('#1d1d20'), res='1k', normal_strength=.6)
    M['coat_brown'] = pbr('hall_coat_brown', 'polar_fleece', tint=hex_rgb('#4b3b2f'), res='1k', normal_strength=.6)
    M['coat_pink'] = pbr('hall_coat_pink', 'polar_fleece', tint=hex_rgb('#e69bb8'), res='1k', normal_strength=.6)
    M['coat_denim'] = pbr('hall_coat_denim', 'denim_fabric', res='1k', normal_strength=.6)
    M['coat_grey'] = pbr('hall_coat_grey', 'jersey_melange', tint=hex_rgb('#5e6066'), res='1k', normal_strength=.6)
    M['coat_olive'] = pbr('hall_coat_olive', 'cotton_jersey', tint=hex_rgb('#3f4433'), res='1k', normal_strength=.6)
    M['knit_pink'] = pbr('hall_knit_pink', 'cotton_jersey', tint=hex_rgb('#e3a3bb'), res='1k', normal_strength=.5)
    M['knit_white'] = pbr('hall_knit_white', 'cotton_jersey', tint=hex_rgb('#e2dfd8'), res='1k', normal_strength=.5)
    M['knit_teal'] = pbr('hall_knit_teal', 'cotton_jersey', tint=hex_rgb('#3f7f86'), res='1k', normal_strength=.5)
    M['shoe_white'] = pbr('hall_shoe_white', 'leather_white', res='1k', normal_strength=.4)
    M['shoe_dark'] = pbr('hall_shoe_dark', 'fabric_leather_02', tint=hex_rgb('#2e2f33'), res='1k', normal_strength=.5)
    M['shoe_blue'] = pbr('hall_shoe_blue', 'fabric_leather_02', tint=hex_rgb('#3b6fb0'), res='1k', normal_strength=.5)
    M['shoe_brown'] = pbr('hall_shoe_brown', 'fabric_leather_02', tint=hex_rgb('#5a3b26'), res='1k', normal_strength=.5)
    M['shoe_grey'] = pbr('hall_shoe_grey', 'jersey_melange', tint=hex_rgb('#8a8d93'), res='1k', normal_strength=.5)
    M['sconce_glass'] = pbr('hall_sconce_glass', colour=(.95, .93, .88), emission=((1, .9, .75), 2.5), kind='plastic_gloss')  # opal
    M['brass'] = pbr('hall_brass', colour=hex_rgb('#b08a4f'), metallic=1.0, kind='metal_brushed')
    return M


# ================================================================ soft goods: shoes and coats

def sneaker(name, hx, hz, y0, dx, dz, L, W, upper, sole, top=.1):
    """A trainer: lofted upper (heel collar, tongue, rounded toe) on a gum/white sole.
    Heel at game (hx, hz), toe along the plan direction (dx, dz), sole bottom at y0."""
    d = Vector((dx, dz)).normalized(); p = Vector((-d.y, d.x))
    width = [(0, .66), (.08, .82), (.25, .86), (.5, .92), (.7, 1.0), (.84, .95), (.93, .78), (.98, .5), (1.0, .2)]
    def interp(tab, t):
        for (t0, a), (t1, b) in zip(tab, tab[1:]):
            if t <= t1: return a + (b - a) * (t - t0) / max(t1 - t0, 1e-6)
        return tab[-1][1]
    height = [(0, top), (.12, top * .95), (.25, top * .72), (.38, top * .9), (.55, top * .75), (.75, top * .5), (.9, top * .38), (1.0, top * .26)]
    ts = [0, .03, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, .98, 1.0]
    sole_h = .022
    up_rings, so_rings = [], []
    for t in ts:
        c = Vector((hx, hz)) + d * (t * L)
        hw = W / 2 * interp(width, t)
        h = interp(height, t)
        if t in (0, 1.0): hw *= .55; h *= .8
        ring = []
        for k in range(14):
            a = 2 * math.pi * k / 14
            u = hw * math.cos(a)
            # the underside sags 1.5 mm into the sole (hidden) so the end caps are convex, not collinear
            v = y0 + sole_h + (h - sole_h) * max(math.sin(a), 0) ** .7 if math.sin(a) > 0 else y0 + sole_h - .002 + .0015 * math.sin(a)
            q = c + p * u
            ring.append((q.x, q.y, v))
        up_rings.append(ring)
        sw = hw * 1.06 + .003
        cs = c - d * .004 if t == 0 else (c + d * .004 if t == 1.0 else c)
        sring = []
        for k in range(8):
            a = 2 * math.pi * (k + .5) / 8
            outer = abs(math.cos(a)) > .5
            u = sw * (1 if math.cos(a) > 0 else -1) * (1 if outer else .8)
            # rounded sole edges (outer points 2 mm in): a convex octagon, no collinear cap points
            v = y0 + (sole_h - (.002 if outer else 0) if math.sin(a) > 0 else (.002 if outer else 0))
            q = cs + p * u
            sring.append((q.x, q.y, v))
        so_rings.append(sring)
    up = loft(name, up_rings, upper)
    so = loft(name + '_sole', so_rings, sole)
    # laces: a few thin bars across the tongue
    laces = []
    for i, t in enumerate((.42, .5, .58)):
        c = Vector((hx, hz)) + d * (t * L)
        hw = W / 2 * interp(width, t) * .45
        a, b = c - p * hw, c + p * hw
        h = interp(height, t)
        yy = y0 + h + .002                                   # on the tongue
        ye = y0 + sole_h + (h - sole_h) * .893 ** .7 + .002  # the upper is lower at the eyelets (cos a = .45)
        laces.append(tube(f'{name}_lace{i}', [(a.x, a.y, ye), (c.x, c.y, yy), (b.x, b.y, ye)], .003, MAT['lace'], seg=5))
    return [up, so] + laces


def pair_half(W, gap=.012):
    """Half the width of a pair across its soles (sole is 1.06 x the upper + 3 mm)."""
    return W / 2 + gap / 2 + W / 2 * 1.06 + .003


def pair(name, hx, hz, y0, dx, dz, L, W, upper, sole, top=.1, gap=.012):
    d = Vector((dx, dz)).normalized(); p = Vector((-d.y, d.x))
    off = p * (W / 2 + gap / 2)
    a = sneaker(name + 'L', hx - off.x, hz - off.y, y0, dx, dz, L, W, upper, sole, top)
    b = sneaker(name + 'R', hx + off.x + d.x * .015, hz + off.y + d.y * .015, y0, dx, dz, L, W, upper, sole, top)
    return a + b


def coat(name, hx, hz, hy, nx, nz, length, mat, half_w=.2, depth=.08, folds=.022, seed=0, hood=False, centered=False):
    """A coat hanging from a hook at game (hx, hz, hy) with its back to the wall; (nx, nz) points away from the
    wall. Lofted body with shoulders, flare and vertical folds toward the hem, two hanging sleeves, optional
    hood; one Catmull-Clark level for soft cloth."""
    rnd = random.Random(seed)
    n = Vector((nx, nz)).normalized(); t = Vector((-n.y, n.x))
    def G(u, v, y):
        q = Vector((hx, hz)) + t * u + n * v
        return (q.x, q.y, y)
    ys = hy - .07                 # shoulder line
    yh = ys - length              # hem
    seg = 20
    phase = rnd.uniform(0, 6.28)
    rings = []
    levels = [0, .12, .3, .5, .7, .85, .95, 1.0]
    for s in levels:              # s: 0 hem .. 1 shoulders
        y = yh + (ys - yh) * s
        a = half_w * (1.22 - .24 * s)
        b = depth * (1.15 - .45 * s)
        c = 0 if centered else b + .01
        amp = folds * (1 - s) ** 1.3
        ring = []
        for k in range(seg):
            th = 2 * math.pi * k / seg
            f = 1 + amp / max(b, .02) * math.sin(6 * th + phase + 2 * s)
            u = a * math.cos(th) * (1 + .35 * amp / a * math.sin(5 * th + phase))
            v = c + b * math.sin(th) * f
            ring.append(G(u, v if centered else max(v, .004), y))
        rings.append(ring)
    for y, a, b in ((ys + .025, half_w * .62, depth * .55), (ys + .045, .07, depth * .4)):
        c0 = 0 if centered else depth * .45 + .01
        rings.append([G(a * math.cos(2 * math.pi * k / seg), c0 + b * math.sin(2 * math.pi * k / seg), y) for k in range(seg)])
    body = loft(name, rings, mat)
    parts = [body]
    for side in (-1, 1):          # sleeves hang just in front of the body sides
        path = []
        for i in range(6):
            s = i / 5
            u = side * half_w * (1.02 - .06 * s)
            v = depth * (.8 + .3 * s) if centered else depth * (1.0 + .35 * s) + .01
            path.append(G(u, v, ys - .03 - s * length * .62))
        parts.append(tube(f'{name}_sleeve{side}', path, .042, mat, seg=10))
    # collar roll round the neck and a zip placket down the front
    c0 = 0 if centered else depth * .45 + .01
    parts.append(tube(f'{name}_collar', [G(.075 * math.cos(2 * math.pi * k / 12), c0 + depth * .5 * math.sin(2 * math.pi * k / 12), ys + .03 - .02 * max(math.sin(2 * math.pi * k / 12), 0))
                                         for k in range(13)], .014, mat, seg=8))
    fz = lambda s: (0 if centered else depth * (1.15 - .45 * s) + .01) + depth * (1.15 - .45 * s) + .002
    parts.append(tube(f'{name}_placket', [G(0, fz(s), yh + .02 + (ys - yh) * s) for s in (0, .3, .6, .9)], .006, mat, seg=6))
    for side in (-1, 1):          # pocket flaps
        s = .32
        y = yh + (ys - yh) * s
        v = fz(s) + .002
        parts.append(tube(f'{name}_pocket{side}', [G(side * .05, v, y), G(side * .14, v, y - .01)], .009, mat, seg=6))
    if hood:
        hp = G(0, -depth * .5 if centered else depth * .55 + .02, ys - .03)
        parts.append(blob(f'{name}_hood', hp[0], hp[1], hp[2], *((.06, .12) if abs(n.x) > .5 else (.12, .06)), .09, mat, u=12, v=8))
    ob = join(parts, name)
    return subsurf(ob, 1)


# ================================================================ furniture

def washing_machine(ctx, M, b):
    x0, x1, z0, z1 = b['x'] + .005, b['x'] + b['w'] - .005, b['z'] + .02, b['z'] + b['d'] - .04
    H, fz, xc = .85, z1, (x0 + x1) / 2
    p = [rbox('wm_body', x0, x1, z0, fz, .02, H - .015, M['washer'], .018, 3),
         rbox('wm_top', x0 - .002, x1 + .002, z0 - .002, fz + .004, H - .018, H, M['washer'], .006, 2),
         rbox('wm_plinth', x0 + .01, x1 - .01, z0 + .03, fz - .006, .0005, .03, M['washer_grey'], .004),
         rbox('wm_filter', x1 - .12, x1 - .03, fz - .002, fz + .004, .035, .1, M['washer'], .006, 2),
         rbox('wm_panel', x0 + .2, x1 - .02, fz - .002, fz + .006, H - .11, H - .03, M['washer_panel'], .006, 2),
         rbox('wm_display', x0 + .24, x0 + .32, fz + .005, fz + .009, H - .085, H - .055, M['display'], .002)]
    # knob and buttons start inside the control panel (front at fz + .006), 2 mm apart in depth and clear in x
    p.append(lathe('wm_knob', [(0, 0), (.026, 0), (.028, .012), (.024, .02), (0, .021)], x1 - .06, fz + .003, H - .07, M['washer_grey'], seg=20, axis='z'))
    for i in range(3):
        p.append(rbox(f'wm_btn{i}', x0 + .33 + i * .022, x0 + .346 + i * .022, fz + .005, fz + .0105, H - .085, H - .07, M['washer_grey'], .003))
    # gasket (a closed rubber ring sunk 2 mm into the front) and the drum disc seen through the glass
    yc = .43
    p.append(lathe('wm_gasket', [(.165, -.002), (.16, .003), (.14, .005), (.125, .003), (.12, -.002)], xc, fz, yc, M['rubber'], seg=32, axis='z', closed=True))
    p.append(lathe('wm_drum', [(0, .001), (.119, .001), (.119, .003), (0, .003)], xc, fz, yc, M['drum'], seg=32, axis='z'))
    root = join(p, 'wm')
    ctx.furniture(root, 'washingMachine')
    # porthole door: hinged on its right edge (vertical Blender Z axis), opens toward the hall. It stands 6 mm
    # proud of the front (clear of the gasket lip), so its back never lies in the front panel plane.
    dz = fz + .006
    rim = lathe('wm_door_rim', [(.178, .0306), (.17, .0346), (.13, .0366)], xc, dz, yc, M['washer'], seg=40, axis='z', caps=False)
    if sum(f.normal.y for f in rim.data.polygons) > 0:   # open band: face the hall (game +z = Blender -Y)
        rim.data.flip_normals()
    door = [lathe('wm_door_ring', [(.12, 0), (.175, 0), (.183, .012), (.178, .03), (.13, .036), (.118, .03)], xc, dz, yc, M['washer_grey'], seg=40, axis='z', closed=True),
            lathe('wm_door_glass', [(.122, .03), (.1, .038), (.06, .045), (0, .048)], xc, dz, yc, M['glass_dark'], seg=32, axis='z'),
            rim,
            rbox('wm_door_handle', xc + .15, xc + .19, dz + .02, dz + .042, yc - .06, yc + .06, M['washer_grey'], .008, 2)]
    open_part(door, root, 'washingMachine', 'door', (xc + .183, dz + .02, yc), 'hinge', 'z', 100)   # M-100
    # detergent drawer top left: slides out toward the hall (game +z = Blender -Y)
    dr = [rbox('wm_drawer_front', x0 + .02, x0 + .18, fz - .002, fz + .012, H - .11, H - .03, M['washer'], .006, 2),
          rbox('wm_drawer_grip', x0 + .06, x0 + .14, fz + .011, fz + .014, H - .1, H - .088, M['washer_grey'], .002),
          rbox('wm_drawer_tray', x0 + .025, x0 + .175, fz - .3, fz - .002, H - .1, H - .04, M['washer_grey'], .003)]
    open_part(dr, root, 'washingMachine', 'drawer', (x0 + .1, fz, H - .07), 'drawer', 'y', -.18)
    # detergent bottles on top are decor items (they can be picked up later)
    tops = [('multi_cleaner_bottle', x0 + .09, z0 + .12, 30), ('all_purpose_cleaner', x0 + .25, z0 + .11, -10),
            ('bleach_bottle', x1 - .08, z0 + .1, 80)]
    for i, (asset, cx, cz, yaw) in enumerate(tops):
        model(asset, f'{ROOM}__decor__detergent_{i}', cx, cz, H + .001, yaw, keep=.5)
    return root


def kallax(ctx, M, b):
    x0, x1, z0, z1 = b['x'] + .003, b['x'] + b['w'] - .003, b['z'] + .005, b['z'] + b['d'] - .005
    H, t, ti = .8, .038, .016
    xm, ym = (x0 + x1) / 2, H / 2
    m = M['kallax']
    # boards meet edge to edge (no two boards share volume, so no front/back faces overlap): the middle shelf
    # is two halves either side of the vertical divider
    p = [rbox('cs_left', x0, x0 + t, z0, z1, .0005, H, m, .003), rbox('cs_right', x1 - t, x1, z0, z1, .0005, H, m, .003),
         rbox('cs_top', x0 + t, x1 - t, z0, z1, H - t, H, m, .003),
         rbox('cs_bottom', x0 + t, x1 - t, z0, z1, .0005, t, m, .003),
         rbox('cs_mid_v', xm - ti / 2, xm + ti / 2, z0, z1, t, H - t, m, .002),
         rbox('cs_mid_h0', x0 + t, xm - ti / 2, z0, z1, ym - ti / 2, ym + ti / 2, m, .002),
         rbox('cs_mid_h1', xm + ti / 2, x1 - t, z0, z1, ym - ti / 2, ym + ti / 2, m, .002)]
    root = join(p, 'cs')
    ctx.furniture(root, 'cubeShelf')
    # fabric boxes (Drona-like) as drawers in the two upper cubes; pull toward the open front (+z)
    for i, (a0, a1, mat) in enumerate(((x0 + t + .008, xm - ti / 2 - .008, M['fabric_box']), (xm + ti / 2 + .008, x1 - t - .008, M['fabric_box_b']))):
        y0 = ym + ti / 2 + .002
        bx = [rbox(f'cs_box{i}', a0, a1, z0 + .02, z1 - .006, y0, y0 + .33, mat, .018, 3, smooth=True)]
        c = (a0 + a1) / 2
        slot = [(c - .045, y0 + .25), (c - .03, y0 + .265), (c + .03, y0 + .265), (c + .045, y0 + .25), (c + .03, y0 + .235), (c - .03, y0 + .235)]
        bx.append(extrude(f'cs_box{i}_slot', slot, z1 - .007, z1 - .003, M['slot'], rnd=.001))
        open_part(bx, root, 'cubeShelf', f'box_{i}', (c, z1 - .006, y0), 'drawer', 'y', -.3)
    stuff = []
    # bottom-left cube: board games on edge (Catan & co.)
    lift = .001   # things rest 1 mm above the board they stand on
    gx = x0 + t + .01
    for i, (k, w) in enumerate((('game_red', .075), ('game_red', .07), ('game_blue', .055), ('game_yellow', .06), ('game_green', .05))):
        hgt = .30 if i < 2 else .27
        stuff.append(rbox(f'cs_game{i}', gx, gx + w, z0 + .03, z1 - .02, t + lift, t + lift + hgt, M[k], .004))
        gx += w + .004
    # bottom-right cube: two pairs of trainers, toes to the front, both clear of the divider and the side
    # (narrower pairs so they fit side by side in the 40 cm cube)
    ia, ib = xm + ti / 2, x1 - t
    ha, hb = pair_half(.08, .013), pair_half(.078, .013)
    stuff += pair('cs_shoeA', ia + .008 + ha, z0 + .04, t + lift, 0, 1, .28, .08, M['shoe_white'], M['sole_white'], gap=.013)
    stuff += pair('cs_shoeB', ib - .008 - hb, z0 + .05, t + lift, 0, 1, .27, .078, M['shoe_dark'], M['sole_white'], top=.09, gap=.013)
    # on top: capybara plush in a yellow jumper, glass vase with dry twigs, reed diffuser, a sheet of paper
    ty, cx, cz = H + lift, x0 + .22, (z0 + z1) / 2
    stuff.append(blob('cs_capy_body', cx, cz, ty + .11, .1, .085, .115, M['sweater']))
    stuff.append(blob('cs_capy_head', cx, cz + .02, ty + .25, .08, .1, .07, M['plush']))
    stuff.append(blob('cs_capy_snout', cx, cz + .1, ty + .235, .055, .045, .045, M['plush'], u=12, v=8))
    stuff.append(blob('cs_capy_nose', cx, cz + .142, ty + .245, .025, .01, .012, M['plush_dark'], u=10, v=6))
    for s in (-1, 1):
        stuff.append(blob(f'cs_capy_eye{s}', cx + s * .04, cz + .095, ty + .275, .009, .009, .009, M['plush_dark'], u=8, v=6))
        stuff.append(blob(f'cs_capy_ear{s}', cx + s * .055, cz - .01, ty + .315, .02, .012, .018, M['plush'], u=10, v=6))
        stuff.append(blob(f'cs_capy_leg{s}', cx + s * .06, cz + .07, ty + .03, .035, .05, .03, M['plush'], u=12, v=8))
        stuff.append(blob(f'cs_capy_arm{s}', cx + s * .095, cz + .04, ty + .12, .025, .03, .055, M['sweater'], u=10, v=6))
    vx = xm + .03
    stuff.append(lathe('cs_vase', [(0, 0), (.05, 0), (.058, .03), (.055, .12), (.04, .19), (.042, .2), (.037, .2), (.035, .19), (.05, .12), (.05, .03), (0, .006)],
                       vx, cz, ty, M['vase'], seg=24))
    stuff.append(lathe('cs_vase_fill', [(0, .006), (.049, .006), (.05, .06), (0, .06)], vx, cz, ty, M['twig'], seg=16))
    for i, (dx, dz, h, lean) in enumerate(((0, 0, .32, .02), (.012, -.01, .27, -.05), (-.01, .01, .36, .06), (.016, .012, .24, .08), (-.015, -.01, .3, -.07))):
        base = (vx + dx, cz + dz, ty + .05)
        mid = (vx + dx + lean * .4, cz + dz, ty + .05 + h * .55)
        tip = (vx + dx + lean, cz + dz + lean * .3, ty + .05 + h)
        stuff.append(tube(f'cs_twig{i}', [base, mid, tip], .0025, M['twig'], seg=5))
    dx = x1 - .14
    # the diffuser stands on the sheet of paper (paper .5 mm above the top, 2 mm thick incl. a slight cockle)
    py0, py1 = H + .0005, H + .0025
    dy = py1 + .001
    stuff.append(lathe('cs_diffuser', [(0, 0), (.035, 0), (.037, .06), (.02, .085), (.012, .095), (.012, .105), (0, .105)], dx, cz, dy, M['vase'], seg=20))
    for i, (ax, az) in enumerate(((-.05, -.02), (.04, -.03), (-.02, .045), (.045, .03), (0, -.05), (.02, .01))):
        stuff.append(tube(f'cs_reed{i}', [(dx, cz, dy + .07), (dx + ax, cz + az, dy + .3)], .0018, M['twig'], seg=4))
    stuff.append(rbox('cs_paper', x1 - .3, x1 - .1, z0 + .05, z1 - .06, py0, py1, M['paper'], 0))
    stuff.append(rbox('cs_note', x1 + .0005, x1 + .0025, cz - .04, cz + .04, .55, .63, M['paper'], 0))
    attach(stuff, root, 'hall__cubeShelf_contents')
    return root


def wardrobe(ctx, M, b):
    """Open built-in coat corner against the divider wall: hook board with coats, white shelf column at the
    bath 2 end, black wire shoe shelf on top, trainers on the floor. No doors (open in the photos)."""
    x0, x1, z0, z1 = b['x'] + .005, b['x'] + b['w'] - .003, b['z'] + .005, b['z'] + b['d'] - .005
    zs = z1 - .4
    w = M['white']
    xc = (x0 + x1) / 2
    p = [rbox('wr_side_a', x0, x1, zs, zs + .018, .0005, 1.86, w, .003), rbox('wr_side_b', x0, x1, z1 - .018, z1, .0005, 1.86, w, .003),
         rbox('wr_back', x1 - .012, x1, zs + .018, z1 - .018, .0005, 1.86, w, .002)]   # front 2 mm clear of the skirting face
    for i, y in enumerate((.14, .46, .78, 1.1, 1.42, 1.84)):
        p.append(rbox(f'wr_shelf{i}', x0, x1 - .012, zs + .018, z1 - .018, y, y + .018, w, .003))
    p.append(rbox('wr_plinth', x0 + .015, x0 + .033, zs + .018, z1 - .018, .0005, .02, w, .002))
    # coat rail from the north wall bracket into the shelf column's side
    p.append(tube('wr_rail', [(xc, z0, 1.86), (xc, zs, 1.86)], .013, M['chrome'], seg=12))
    p.append(lathe('wr_rail_rose', [(0, 0), (.03, 0), (.03, .008), (0, .01)], xc, z0 - .005, 1.86, M['chrome'], seg=16, axis='z'))
    # wire shoe shelf on top
    ys = 2.02
    km = M['black_metal']
    p.append(tube('wr_wire_front', [(x0 + .01, z0, ys + .03), (x0 + .01, z1, ys + .03)], .005, km))
    p.append(tube('wr_wire_back', [(x1 - .01, z0, ys), (x1 - .01, z1, ys)], .005, km))
    p.append(tube('wr_wire_mid', [(x0 + .01, z0, ys), (x0 + .01, z1, ys)], .005, km))
    nb = 16
    for i in range(nb):
        zz = z0 + .01 + (z1 - z0 - .02) * i / (nb - 1)
        p.append(tube(f'wr_wire_bar{i}', [(x0 + .01, zz, ys + .03), (x0 + .01, zz, ys), (x1 - .01, zz, ys)], .0025, km, seg=5))
    for i, zz in enumerate((z0 + .03, (z0 + z1) / 2, z1 - .03)):
        p.append(tube(f'wr_wire_bracket{i}', [(x1 - .005, zz, ys - .2), (x1 - .01, zz, ys - .01), (x0 + .02, zz, ys - .01)], .006, km, seg=6))
    root = join(p, 'wr')
    ctx.furniture(root, 'builtInWardrobe')
    stuff = []
    # coats on hangers over the rail (broad side to the corridor ends), two with hoods
    coats = [('coat_grey', .66, True, .06), ('coat_black', .98, False, .065), ('coat_pink', .62, True, .06),
             ('coat_brown', .9, False, .07), ('coat_denim', .58, False, .05)]
    for i, (mat, length, hood, depth) in enumerate(coats):
        hz = z0 + .1 + i * .098
        stuff.append(coat(f'wr_coat{i}', xc + (.008 if i % 2 else -.008), hz, 1.86, 0, 1, length, M[mat], half_w=.185,
                          depth=depth, seed=i + 3, hood=hood, centered=True))
        stuff.append(tube(f'wr_hanger{i}', [(xc, hz, 1.81), (xc, hz, 1.865), (xc, hz - .012, 1.882), (xc, hz - .022, 1.872)], .0025, M['chrome'], seg=6))
    # trainers under the coats and in the bottom of the shelf column, toes to the corridor
    for i, (mat, sole, zz) in enumerate((('shoe_dark', 'sole_dark', z0 + .12), ('shoe_white', 'sole_white', z0 + .34),
                                         ('shoe_blue', 'sole_white', (zs + z1) / 2))):
        stuff += pair(f'wr_shoe{i}', x1 - .03, zz, .001, -1, 0, .28, .095, M[mat], M[sole])
    # on the wire shelf: trainers and a cardboard box
    for i, (mat, zz) in enumerate((('shoe_white', z0 + .12), ('shoe_grey', z0 + .36))):
        stuff += pair(f'wr_topshoe{i}', x1 - .04, zz, ys + .006, -1, 0, .27, .09, M[mat], M['sole_white'], top=.09)
    stuff.append(model('cardboard_box_01', 'wr_topbox', (x0 + x1) / 2, z1 - .3, ys + .006, 0, h=.3, keep=.2))
    # folded clothes and a wicker basket in the shelf column
    for shelf, mats in ((.158, ('knit_pink', 'knit_white', 'knit_teal')), (.478, ('coat_grey', 'knit_white')), (1.118, ('coat_denim', 'knit_pink'))):
        y = shelf + .001
        for j, mk in enumerate(mats):
            h = .055 + .01 * (j % 2)
            stuff.append(subsurf(rbox(f'wr_fold{shelf}_{j}', x0 + .05 + .01 * j, x1 - .06, zs + .05 + .005 * j, z1 - .05, y, y + h, M[mk], .02, 1), 1))
            y += h + .002
    stuff.append(model('wicker_basket_02', 'wr_basket', (x0 + x1) / 2 - .02, (zs + z1) / 2, .799, 90, h=.2, keep=.25))
    stuff.append(model('wicker_basket_02', 'wr_basket2', (x0 + x1) / 2 - .02, (zs + z1) / 2, 1.439, 90, h=.2, keep=.25))
    attach(stuff, root, 'hall__builtInWardrobe_contents')
    return root


def bar_handle(name, x, zc, y, half, M):
    """Brushed steel bar handle along z on a front facing +x: two posts and a round bar."""
    return [tube(name + '_bar', [(x + .022, zc - half, y), (x + .022, zc + half, y)], .006, M['brushed'], seg=10),
            tube(name + '_p0', [(x, zc - half + .01, y), (x + .022, zc - half + .01, y)], .005, M['brushed'], seg=8),
            tube(name + '_p1', [(x, zc + half - .01, y), (x + .022, zc + half - .01, y)], .005, M['brushed'], seg=8)]


def shoe_cabinet(ctx, M, b, fid='shoeCabinet'):
    """Grey-oak shoe cabinet, two columns: a top drawer and two tilt-out flaps each (shoe bins pivot at the
    bottom front edge, top tilts toward the corridor). fid: the furniture id (shoeCabinet, shoeCabinet2); every
    object name carries it, so both cabinets have unique names."""
    x0, x1, z0, z1 = b['x'] + .002, b['x'] + b['w'] - .022, b['z'], b['z'] + b['d']
    H = 1.0
    fx = x1 - .018          # front plane of the carcass (faces +x)
    g, gi = M['grey_oak'], M['grey_oak_dark']
    zm = (z0 + z1) / 2
    # panels meet edge to edge, none shares volume with another (their faces would overlap): the sides run to
    # the top's underside, the back sits between the sides, the bottom and the middle divider in front of the
    # back, the rails in two halves either side of the divider
    xb, yt = x0 + .012, H - .022   # back front 2 mm clear of the skirting face
    p = [rbox('sc_side_a', x0, fx, z0, z0 + .016, .03, yt, g, .002),
         rbox('sc_side_b', x0, fx, z1 - .016, z1, .03, yt, g, .002),
         rbox('sc_back', x0, xb, z0 + .016, z1 - .016, .03, yt, gi, .001),
         rbox('sc_bottom', xb, fx, z0 + .016, z1 - .016, .03, .046, gi, .002),
         rbox('sc_mid', xb, fx, zm - .008, zm + .008, .046, yt, g, .002),
         rbox('sc_top', x0 - .002, x1 + .004, z0 - .004, z1 + .004, yt, H, g, .004, 3),
         rbox('sc_plinth', x0 + .02, fx - .03, z0 + .02, z1 - .02, .0005, .03, gi, .002)]
    for k, y in enumerate((.43, .82)):
        p.append(rbox(f'sc_rail{k}a', xb, fx, z0 + .016, zm - .008, y, y + .014, gi, .001))
        p.append(rbox(f'sc_rail{k}b', xb, fx, zm + .008, z1 - .016, y, y + .014, gi, .001))
    root = join(p, 'sc' if fid == 'shoeCabinet' else f'sc_{fid}')
    ctx.furniture(root, fid)
    for c, (a0, a1) in enumerate(((z0 + .003, zm - .003), (zm + .003, z1 - .003))):
        hz = (a0 + a1) / 2
        for r, (y0, y1) in enumerate(((.045, .43), (.435, .82))):
            fl = [rbox(f'sc_flap{c}{r}', fx, x1, a0, a1, y0 + .0015, y1 - .0015, g, .003, 2)]
            fl += bar_handle(f'sc_flap{c}{r}_h', x1, hz, y1 - .06, .1, M)
            # shoe bin behind the flap (visible when tilted out)
            fl.append(rbox(f'sc_bin{c}{r}_side0', fx - .17, fx, a0 + .015, a0 + .027, y0 + .01, y1 - .08, gi, .002))
            fl.append(rbox(f'sc_bin{c}{r}_side1', fx - .17, fx, a1 - .027, a1 - .015, y0 + .01, y1 - .08, gi, .002))
            fl.append(rbox(f'sc_bin{c}{r}_floor', fx - .17, fx, a0 + .027, a1 - .027, y0 + .01, y0 + .022, gi, .002))
            open_part(fl, root, fid, f'flap_{c}_{r}', (x1, hz, y0 + .0015), 'hinge', 'y', 22)
        dr = [rbox(f'sc_drawer{c}', fx, x1, a0, a1, .8355, H - .0245, g, .003, 2)]
        dr += bar_handle(f'sc_drawer{c}_h', x1, hz, (.8355 + H - .0245) / 2, .1, M)
        dr.append(rbox(f'sc_drawer{c}_box', fx - .23, fx, a0 + .015, a1 - .015, .845, .92, gi, .002))
        open_part(dr, root, fid, f'drawer_{c}', (x1, hz, .84), 'drawer', 'x', .2)
    return root


def shoe_rack(ctx, M, b):
    """Black tubular shoe rack, three slightly sloped tiers, trainers on it toes to the corridor (+x)."""
    x0, x1, z0, z1 = b['x'] + .015, b['x'] + b['w'] - .015, b['z'] + .015, b['z'] + b['d'] - .015
    km = M['black_metal']
    p = []
    for xx in (x0, x1):
        for zz in (z0, z1):
            p.append(tube(f'sr_leg{xx:.2f}{zz:.2f}', [(xx, zz, .008), (xx, zz, .49)], .009, km, seg=10))
            p.append(lathe(f'sr_foot{xx:.2f}{zz:.2f}', [(0, 0), (.012, 0), (.012, .01), (0, .01)], xx, zz, .0005, M['rubber'], seg=10))
    tiers = (.06, .26, .46)
    for k, y in enumerate(tiers):
        for i, (xx, dy) in enumerate(((x0, .035), (x0 + (x1 - x0) * .45, .035 * .55), (x1, 0))):   # all three on one slope
            p.append(tube(f'sr_bar{k}{i}', [(xx, z0, y + dy), (xx, z1, y + dy)], .007, km, seg=8))
        for zz in (z0, z1):
            p.append(tube(f'sr_end{k}{zz:.2f}', [(x0, zz, y + .035), (x1, zz, y)], .007, km, seg=8))
    root = join(p, 'sr')
    ctx.furniture(root, 'shoeRack')
    stuff = []
    shoes = [(0, 'shoe_white', 'sole_white', z0 + .1), (0, 'shoe_blue', 'sole_white', z0 + .38),
             (1, 'shoe_dark', 'sole_dark', z0 + .11), (1, 'shoe_grey', 'sole_white', z0 + .4),
             (2, 'shoe_white', 'sole_gum', z0 + .12), (2, 'shoe_brown', 'sole_gum', z0 + .4)]
    for i, (k, mat, sole, zz) in enumerate(shoes):
        objs = pair(f'sr_shoe{i}', x0 + .02, zz, 0, 1, 0, .27, .092, M[mat], M[sole], top=.095)
        # shear onto the tier: the sole lies on the back and front bars (tops at y + .035 + r and y + r), 1 mm up
        for ob in objs:
            for v in ob.data.vertices:
                v.co.z += tiers[k] + .007 + .001 + .035 * (1 - (v.co.x - x0) / (x1 - x0))
            world_uv(ob)
        stuff += objs
    attach(stuff, root, 'hall__shoeRack_shoes')
    return root


# ================================================================ decor

def malma_frame(name, wx, zc, yc, s, M):
    """Square dark wooden frame with a stepped, recessed border and a small mirror in the centre (facing +x)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector(bl(wx + (v.co.x + .5) * .024, zc + v.co.y * s, yc + v.co.z * s))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.003, segments=2, affect='EDGES', profile=.5, clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)   # the game->Blender mapping mirrors the cube
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    front = max(bm.faces, key=lambda f: f.calc_area() if abs(f.normal.x) > .9 and f.calc_center_median().x > wx + .012 else -1)
    if front.normal.x < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
        bm.normal_update()
    r = bmesh.ops.inset_individual(bm, faces=[front], thickness=s * .12, depth=0)
    bmesh.ops.translate(bm, verts=list(front.verts), vec=Vector((-.006, 0, 0)))
    bmesh.ops.inset_individual(bm, faces=[front], thickness=s * .04, depth=0)
    bmesh.ops.translate(bm, verts=list(front.verts), vec=Vector((-.004, 0, 0)))
    bmesh.ops.inset_individual(bm, faces=[front], thickness=s * .22, depth=0)
    front.material_index = 1
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); COL.objects.link(ob)
    me.materials.append(M['frame']); me.materials.append(M['mirror'])
    world_uv(ob)
    return ob


def frames(M):
    wx = 6.772  # corridor face of the divider wall, above the shoe cabinet
    spots = [(9.8, 1.42, .26), (9.47, 1.72, .32), (9.12, 1.36, .26), (8.8, 1.7, .26), (8.42, 1.4, .32)]
    return decor([malma_frame(f'fr{i}', wx, zc, yc, s, M) for i, (zc, yc, s) in enumerate(spots)], 'frames')


def lavender_pot(name, M, x, z, y):
    rnd = random.Random(sum(map(ord, name)))
    parts = [lathe(name + '_pot', [(0, 0), (.035, 0), (.04, .005), (.047, .07), (.05, .075), (.045, .075), (.042, .07), (.04, .065), (0, .065)],
                   x, z, y, M['ceramic'], seg=20)]
    for i in range(16):
        a = rnd.uniform(0, 2 * math.pi); r = rnd.uniform(0, .028)
        sx, sz = x + r * math.cos(a), z + r * math.sin(a)
        h = rnd.uniform(.11, .17)
        lean = rnd.uniform(.015, .045)
        tx, tz = sx + math.cos(a) * lean, sz + math.sin(a) * lean
        parts.append(tube(f'{name}_stem{i}', [(sx, sz, y + .06), (tx, tz, y + .06 + h)], .0013, M['stem'], seg=4))
        parts.append(lathe(f'{name}_spike{i}', [(0, 0), (.0035, .006), (.004, .025), (.003, .04), (0, .048)],
                           tx, tz, y + .055 + h, M['flower'], seg=6))
    return parts


def floating_shelf(name, wx, a0, a1, y, facing, M, contents):
    d = .12
    xa, xb = (wx, wx + d) if facing > 0 else (wx - d, wx)
    p = [rbox(f'{name}_board', xa, xb, a0, a1, y - .038, y, M['shelf_black'], .004, 2)]
    return p + contents((xa + xb) / 2)


def ac_unit(M):
    """Split AC indoor unit on the east face of the arch header (above the arch), facing the front-door corridor."""
    wx = 6.772
    z0, z1, y0 = 5.12, 5.94, 2.2
    prof = [(0, 0), (.12, 0), (.175, .015), (.2, .05), (.205, .12), (.2, .2), (.185, .24), (.15, .275), (.08, .29), (0, .29)]
    pts = [(wx + u, y0 + v) for u, v in prof]
    p = [extrude('ac_body', pts, z0, z1, M['ac'], axis='z', rnd=.012, smooth=False)]
    # front panel seam, louvre flap, intake grille, logo and LED
    p.append(rbox('ac_seam', wx + .2045, wx + .207, z0 + .02, z1 - .02, y0 + .14, y0 + .143, M['ac_vent'], 0))
    p.append(rbox('ac_outlet', wx + .1, wx + .18, z0 + .04, z1 - .04, y0 - .003, y0 + .002, M['ac_vent'], .001))
    p.append(extrude('ac_flap', [(wx + .12, y0 + .01), (wx + .19, y0 + .02), (wx + .2, y0 + .03), (wx + .13, y0 + .02)], z0 + .045, z1 - .045, M['ac'], rnd=.002))
    for i in range(9):
        zz = z0 + .08 + i * (z1 - z0 - .16) / 8
        p.append(rbox(f'ac_grille{i}', wx + .03, wx + .13, zz - .002, zz + .002, y0 + .289, y0 + .292, M['ac_vent'], 0))
    p.append(rbox('ac_logo', wx + .206, wx + .208, z0 + .06, z0 + .15, y0 + .2, y0 + .212, M['washer_grey'], 0))
    p.append(rbox('ac_led', wx + .206, wx + .208, z1 - .12, z1 - .07, y0 + .1, y0 + .108, M['display'], 0))
    p.append(tube('ac_pipe', [(wx + .03, z1 - .05, y0 + .02), (wx + .025, z1 - .04, y0 - .02), (wx + .005, z1 - .04, y0 - .04)],
                  .012, M['ac'], seg=8))
    return decor(p, 'ac_unit')


def intercom(M):
    wx, zc, yc = 6.772, 10.165, 1.45
    p = [rbox('ic_base', wx, wx + .03, zc - .045, zc + .045, yc - .11, yc + .11, M['intercom'], .008, 3)]
    hs = [(zc - .032, yc - .095), (zc - .018, yc - .1), (zc + .005, yc - .095), (zc + .01, yc - .05), (zc + .01, yc + .05),
          (zc + .005, yc + .095), (zc - .018, yc + .1), (zc - .032, yc + .095)]
    p.append(extrude('ic_handset', hs, wx + .03, wx + .058, M['intercom'], axis='x', rnd=.006))
    p.append(lathe('ic_button', [(0, 0), (.008, 0), (.008, .004), (0, .005)], wx + .03, zc + .026, yc - .05, M['intercom_dark'], seg=12, axis='x'))
    for i in range(4):
        p.append(rbox(f'ic_grill{i}', wx + .03, wx + .032, zc + .018, zc + .036, yc + .03 + i * .012, yc + .034 + i * .012, M['intercom_dark'], 0))
    coil = [(wx + .03 + .006 * (1 + math.cos(k * 1.3)), zc - .036 + .006 * math.sin(k * 1.3), yc - .1 - k * .004) for k in range(30)]
    p.append(tube('ic_cord', coil, .0022, M['intercom'], seg=5))
    return decor(p, 'intercom')


def divider_mirror(M):
    """M-030 step 8: full mirror on the north end face of the divider wall (the arch jamb next to the arch).
    It covers the whole face: x 6.636-7.257 in the game (the wall block, widened), from 1 mm above the skirting top (shell.py: N/S
    runs .07 + .003 = .073 m, 12 mm deep) to 3 mm under the arch's spring line (shell.arch_header, 2.0 m: above
    it the arch soffit curves out of this face). Straight, every part axis-aligned (square to the wall).
    hall__decor__mirror is the glass only (the game puts a live reflection over its bounding box): a 5 mm slab,
    front 14.5 mm proud of the wall. hall__decor__mirror_frame: an 8 mm white frame (18 mm proud) round it and a
    backing board behind it, both clear of the glass by 0.5 mm.
    The x below are the game's; u() puts them in the plan space this scene is built in (the wall block is 6.636-
    6.773 here; the game stretches it and the mirror with it, so the 8 mm rims come out 8 mm)."""
    z = 6.258                          # wall face (game -z is north, out of the wall)
    u = unwiden
    xa, xb = 6.636, 6.636 + .621212    # the wall block's width (game)
    ya, yb = .074, 1.997
    r = .008                           # frame rim width
    zf = z - .018                      # frame front
    w = M['white']
    fr = [rbox('mf_stile_w', u(xa), u(xa + r), zf, z, ya, yb, w, .002, 2),
          rbox('mf_stile_e', u(xb - r), u(xb), zf, z, ya, yb, w, .002, 2),
          rbox('mf_rail_bottom', u(xa + r), u(xb - r), zf, z, ya, ya + r, w, .002, 2),
          rbox('mf_rail_top', u(xa + r), u(xb - r), zf, z, yb - r, yb, w, .002, 2),
          rbox('mf_back', u(xa + r), u(xb - r), z - .009, z, ya + r, yb - r, w, .001, 1)]   # backing board, 9 mm
    decor(fr, 'mirror_frame')
    g = .0005
    glass = decor([rbox('mg', u(xa + r + g), u(xb - r - g), z - .0145, z - .0095, ya + r + g, yb - r - g, M['mirror'], .001, 1)],
                  'mirror')
    return glass


def sconce(M, n, x, z, y, nx, nz, watts=70.0, out=0.0, drop=0.0):
    """Wall lamp: round brass back plate, short arm, frosted tulip shade open at the top; light inside."""
    axis = 'x' if nx else 'z'
    sgn = nx or nz
    p = [lathe(f'sc{n}_plate', [(0, 0), (.055, 0), (.055, .006), (.045, .014), (0, .016)] if sgn > 0 else
               [(0, 0), (.045, -.002), (.055, -.01), (.055, -.016), (0, -.016)], x, z, y, M['brass'], seg=24, axis=axis)]
    ax, az = (x + nx * .085, z) if nx else (x, z + nz * .085)
    p.append(tube(f'sc{n}_arm', [(x, z, y), ((x + ax) / 2, (z + az) / 2, y - .005), (ax, az, y - .03)], .006, M['brass'], seg=8))
    p.append(lathe(f'sc{n}_cup', [(0, 0), (.022, 0), (.026, .02), (0, .02)], ax, az, y - .045, M['brass'], seg=16))
    shade = [(.02, 0), (.035, .015), (.055, .07), (.065, .13), (.062, .133), (.052, .072), (.032, .017), (.017, .003)]
    p.append(lathe(f'sc{n}_shade', shade, ax, az, y - .03, M['sconce_glass'], seg=24))
    lamp = decor(p, f'wall_lamp_{n}')
    lamp.visible_shadow = False   # frosted shade: the bulb inside lights the hall
    data = bpy.data.lights.new(f'{ROOM}__light__{n}', 'POINT')
    data.energy = watts
    data.color = (1.0, .87, .72)
    data.shadow_soft_size = .05
    ob = bpy.data.objects.new(data.name, data)
    # out / drop: move the bulb further from the wall / lower inside the shade (still within its opening)
    ob.location = bl(ax + nx * out, az + nz * out, y + .04 - drop)
    ob['room'] = ROOM
    COL.objects.link(ob)
    return ob


def globe_lamp(M, n, x, z, y, watts=60.0):
    """Wall lamp at the bath-2 end of the west corridor (video3-bath2-1, bathroom-2-entrance): a tall brass back
    plate on the west wall (facing +x), a brass arm that drops from it in a U and rises into a gallery cup, and an
    opal glass shade (round body, narrow neck, flared lip). y is the centre of the plate."""
    p = [rbox(f'gl{n}_plate', x, x + .012, z - .016, z + .016, y - .065, y + .065, M['brass'], .004, 2),
         lathe(f'gl{n}_boss', [(0, 0), (.009, 0), (.009, .008), (.006, .012), (0, .012)], x + .012, z, y - .045,
               M['brass'], seg=12, axis='x')]
    gx = x + .11
    cup_y = y - .055
    arm = [(x + .016, z, y - .05), (x + .022, z, y - .085), (x + .035, z, y - .114), (x + .056, z, y - .13),
           (x + .079, z, y - .122), (x + .095, z, y - .102), (x + .104, z, y - .08), (gx, z, cup_y - .002)]
    p.append(tube(f'gl{n}_arm', arm, .005, M['brass'], seg=8))
    p.append(lathe(f'gl{n}_cup', [(0, 0), (.008, 0), (.012, .008), (.022, .017), (.03, .028), (.032, .035),
                                  (.028, .036), (0, .03)], gx, z, cup_y, M['brass'], seg=24))
    shade = [(.026, 0), (.042, .008), (.055, .025), (.06, .045), (.058, .065), (.049, .083), (.036, .095),
             (.03, .102), (.032, .112), (.037, .118), (.034, .12)]
    p.append(lathe(f'gl{n}_shade', shade, gx, z, cup_y + .03, M['sconce_glass'], seg=28))
    lamp = decor(p, f'wall_lamp_{n}')
    lamp.visible_shadow = False   # opal glass: the bulb inside lights the corridor
    data = bpy.data.lights.new(f'{ROOM}__light__{n}', 'POINT')
    data.energy = watts
    data.color = (1.0, .87, .72)
    data.shadow_soft_size = .04
    ob = bpy.data.objects.new(data.name, data)
    ob.location = bl(gx, z, cup_y + .075)
    ob['room'] = ROOM
    COL.objects.link(ob)
    return ob


# ================================================================ build

MAT = {}


def build(ctx):
    global COL
    COL = ctx.col
    M = materials()
    MAT.update(M)
    boxes = {f['id']: f['box'] for f in ctx.pieces}
    washing_machine(ctx, M, boxes['washingMachine'])
    kallax(ctx, M, boxes['cubeShelf'])
    wardrobe(ctx, M, boxes['builtInWardrobe'])
    shoe_cabinet(ctx, M, boxes['shoeCabinet'])
    shoe_cabinet(ctx, M, boxes['shoeCabinet2'], 'shoeCabinet2')   # M-030: same cabinet, nothing on top
    shoe_rack(ctx, M, boxes['shoeRack'])

    sb = boxes['shoeCabinet']
    model('wooden_bowl_02', f'{ROOM}__decor__key_bowl', sb['x'] + .15, sb['z'] + sb['d'] - .22, 1.001, 0, h=.06, keep=.4)
    decor([rbox('keys_ring', sb['x'] + .13, sb['x'] + .17, sb['z'] + sb['d'] - .24, sb['z'] + sb['d'] - .2, 1.0143, 1.0203, M['brushed'], .002)], 'keys')   # on the bowl's floor

    frames(M)
    # floating shelf with lavender on the west corridor wall between Andrei's and the gaming room's doors
    decor(floating_shelf('shelf_lavender', 5.333, 7.05, 7.65, 1.45, +1, M,
                         lambda cx: lavender_pot('lav0', M, cx - .005, 7.2, 1.451) + lavender_pot('lav1', M, cx - .005, 7.5, 1.451)), 'shelf_lavender')
    # small shelf with a succulent on the kitchen-side wall of the front-door corridor
    decor(floating_shelf('shelf_plant', 7.879, 8.75, 9.15, 1.55, -1, M, lambda cx: []), 'shelf_plant')
    model('potted_plant_04', f'{ROOM}__decor__plant', 7.879 - .065, 8.92, 1.551, 0, h=.2)
    ac_unit(M)
    intercom(M)
    divider_mirror(M)

    # Wall lamps near the ceiling: by the frames (front-door corridor), at the bath-2 end of the west corridor
    # (opal globe on a brass arm, west wall above the gaming door's corner, as in video3-bath2-1),
    # and in the entrance by the bathroom. The photos show no ceiling fixture anywhere in the hall.
    sconce(M, 0, 7.879, 8.2, 2.08, -1, 0)
    globe_lamp(M, 1, 5.333, 10.18, 2.22)  # shade clear of the bath-2 wall (face z 10.242)
    # A7 (M-021 step 7): the entrance nook is small and the lamp sits close to the wall and the ceiling; at 70 W it
    # blew the nook out pink-white (bake normalises each room at its 97th percentile). 30 W, and the bulb 3 cm further
    # out and 3 cm lower in the shade so the plate and the ceiling right above it do not burn.
    sconce(M, 2, 5.15, 3.788, 2.08, 0, +1, watts=30.0, out=.03, drop=.03)
    ctx.ceiling_light = False
