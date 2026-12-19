"""Main bathroom ("Baie"): enamel tub with a tiled front panel, shower curtain on a rail and a chrome wall mixer
with hand shower, pedestal sink with toothbrush cup and soap, close-coupled toilet with hinged seat and lid
([open]), arched mirror with a glass shelf, shower caddy, bath mat, pedal bin, toiletries, ceiling bulb and its
light. References: Apartment/rooms/bathroom/*, reference-frames/video-bath1/2.jpg.

Plan (game metres): room inner faces x 4.925..6.697, z 1.106..3.652; door in the south wall.
The tub runs along the north wall; sink and toilet stand against the east wall, facing west."""
import math
import bpy, bmesh
from lib import bl, mesh_object, pbr, hex_rgb, image_material, marble_tiles, import_model, fit_to

WALL_W, WALL_E, WALL_N, WALL_S = 4.925, 6.697, 1.106, 3.652
CEILING = 2.6


# ---------- helpers (same in bath and bath2) ----------

def rrect(cx, cz, w, d, r, y, seg=5):
    """Rounded rectangle loop at height y (w along x, d along z), counter-clockwise seen from above in Blender."""
    r = max(.002, min(r, w / 2 - 1e-4, d / 2 - 1e-4))
    pts = []
    for ox, oz, a0 in ((cx + w / 2 - r, cz + d / 2 - r, 0), (cx - w / 2 + r, cz + d / 2 - r, 90),
                       (cx - w / 2 + r, cz - d / 2 + r, 180), (cx + w / 2 - r, cz - d / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append(bl(ox + r * math.cos(a), oz + r * math.sin(a), y))
    return pts[::-1]


def circle(cx, cz, rad, y, n=24, rz=None):
    rz = rad if rz is None else rz
    return [bl(cx + rad * math.cos(-2 * math.pi * i / n), cz + rz * math.sin(-2 * math.pi * i / n), y) for i in range(n)]


def ring_x(x, z, y, r, n=12):
    """Circle around an axis along game x."""
    return [bl(x, z + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def ring_z(x, z, y, r, n=12):
    """Circle around an axis along game z."""
    return [bl(x + r * math.cos(2 * math.pi * i / n), z, y + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def loft(name, col, loops, mat, cap_first=None, cap_last=None, smooth=True, sharp=40):
    """Surface through same-size loops. Normals lie to the right of the sweep: a loop below the next one gives
    outward faces, a loop moving inward/down gives faces seen from inside. cap_*: 'up' or 'down'. With both caps
    the solid is closed and bmesh points every face outward."""
    verts, faces, n = [], [], len(loops[0])
    for lp in loops:
        assert len(lp) == n, f'{name}: loops differ in size'
        verts.extend(lp)
    for k in range(len(loops) - 1):
        a, b = k * n, (k + 1) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append((a + i, a + j, b + j, b + i))
    for which, cap in ((0, cap_first), (len(loops) - 1, cap_last)):
        if cap:
            idx = list(range(which * n, which * n + n))
            faces.append(tuple(idx if cap == 'up' else idx[::-1]))
    ob = mesh_object(name, col, verts, faces, [mat])
    if cap_first and cap_last:
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(ob.data); bm.free()
    if smooth:
        ob.data.shade_smooth()
        ob.data.set_sharp_from_angle(angle=math.radians(sharp))
    return ob


def rounded_block(name, col, x0, x1, z0, z1, y0, y1, mat, r=.01, top_r=None, seg=4):
    """A solid with rounded vertical edges and a rounded top edge (quarter-round in 3 steps)."""
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    tr = r if top_r is None else top_r
    loops = [rrect(cx, cz, w, d, r, y0, seg)]
    for k in range(4):
        a = math.pi / 2 * k / 3
        ins = tr * (1 - math.cos(a))
        loops.append(rrect(cx, cz, w - 2 * ins, d - 2 * ins, max(.002, r - ins), y1 - tr + tr * math.sin(a), seg))
    return loft(name, col, loops, mat, 'down', 'up')


def bezier(p0, p1, p2, n=10):
    """Quadratic Bezier through game points (x, z, y)."""
    out = []
    for i in range(n + 1):
        t = i / n
        out.append(tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c for a, b, c in zip(p0, p1, p2)))
    return out


def tube(name, col, path, r, mat, n=10, caps=True, radii=None):
    """Round tube along a path of game points (x, z, y); radii optionally per point."""
    from mathutils import Vector
    P = [Vector(bl(x, z, y)) for x, z, y in path]
    loops, prev_n = [], None
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if prev_n is None:
            ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
            nrm = t.cross(ref).normalized()
        else:
            nrm = (prev_n - t * prev_n.dot(t)).normalized()
        prev_n = nrm
        b = t.cross(nrm)
        rr = radii[i] if radii else r
        loops.append([tuple(p + rr * (math.cos(2 * math.pi * k / n) * nrm + math.sin(2 * math.pi * k / n) * b)) for k in range(n)])
    return loft(name, col, loops, mat, 'up' if caps else None, 'up' if caps else None, sharp=70)


def bottle(name, col, x, z, y, r, h, mat, cap_mat=None, neck=.45, cap_h=.025, n=16):
    """Toiletry bottle: body with a rounded shoulder, neck and cap (cap is a second object joined in)."""
    prof = [(r * .92, 0), (r, .006), (r, h * .72), (r * .9, h * .82), (r * neck * 1.3, h * .92), (r * neck, h * .95), (r * neck, h)]
    body = loft(name, col, [circle(x, z, rr, y + yy, n) for rr, yy in prof], mat, 'down', 'up')
    if cap_mat:
        cap = loft(name + '_cap', col, [circle(x, z, r * neck * 1.15, y + h, n), circle(x, z, r * neck * 1.15, y + h + cap_h * .8, n),
                                         circle(x, z, r * neck * .95, y + h + cap_h, n)], cap_mat, 'down', 'up')
        return join([body, cap], name)
    return body


def set_origin(ob, x, z, y):
    """Move the object's origin to a game point without moving its geometry (hinge lines)."""
    from mathutils import Matrix, Vector
    p = Vector(bl(x, z, y))
    ob.data.transform(Matrix.Translation(-p + ob.location))
    ob.location = p
    return ob


def opening(ob, kind, axis, max_value):
    ob['open_kind'], ob['open_axis'], ob['open_max'] = kind, axis, max_value
    return ob


def parent(child, par):
    bpy.context.view_layer.update()   # matrix_world is stale right after set_origin
    child.parent = par
    child.matrix_parent_inverse = par.matrix_world.inverted()
    return child


def join(objs, name):
    """Join objects into the first one and name it."""
    objs = [o for o in objs if o]
    if len(objs) > 1:
        for o in objs[1:]:
            for m in o.data.materials:
                if m.name not in objs[0].data.materials:
                    objs[0].data.materials.append(m)
        with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, object=objs[0]):
            bpy.ops.object.join()
    objs[0].name = name
    objs[0].data.name = name
    return objs[0]


def model(asset, col, name, x, z, w, d, y0=0.0, h=None, yaw=0.0):
    ob = import_model(asset, col, name)
    fit_to(ob, x, z, w, d, y0=y0, h=h, yaw_deg=yaw)
    allowed = {'ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeTexImage', 'ShaderNodeNormalMap',
               'ShaderNodeSeparateColor', 'ShaderNodeSeparateRGB', 'ShaderNodeUVMap'}  # keep the packed roughness route
    for m in ob.data.materials:   # drop only math/mix nodes the glTF export cannot carry
        if m and m.use_nodes:
            for n in [n for n in m.node_tree.nodes if n.bl_idname not in allowed]:
                m.node_tree.nodes.remove(n)
    return ob  # Poly Haven models keep their own UVs


def arched_mirror(name, col, wall, at, width, y0, y1, mirror_m, edge_m, normal):
    """Arched frameless mirror 6 mm thick with a chamfered (bevelled) edge, 1 cm proud of a wall.
    wall: 'x' (wall at game x = at[0], mirror centred at z = at[1]) or 'z' (wall at z = at[1], centred at x = at[0]).
    normal: +1/-1, the game-axis direction the mirror faces."""
    r = width / 2
    n = 20

    def outline(inset):
        rr = r - inset
        yc = y1 - r
        pts = [(rr * math.cos(math.pi * i / n), yc + rr * math.sin(math.pi * i / n)) for i in range(n + 1)]
        return pts + [(-rr, y0 + inset), (rr, y0 + inset)]

    def P(u, y, depth):
        if wall == 'x':
            return bl(at[0] + normal * depth, at[1] + u, y)
        return bl(at[0] + u, at[1] + normal * depth, y)

    back, front_edge, front = outline(0), outline(0), outline(.012)
    loops = [[P(u, y, .002) for u, y in back], [P(u, y, .010) for u, y in front_edge], [P(u, y, .014) for u, y in front]]
    ob = loft(name, col, loops, edge_m, 'down', 'up', smooth=False)
    ob.data.materials.append(mirror_m)
    # The front cap (largest |normal| along the mirror axis, facing the room) gets the mirror material.
    ax = 0 if wall == 'x' else 1
    sgn = normal if wall == 'x' else -normal
    best = max(ob.data.polygons, key=lambda p: p.normal[ax] * sgn * p.area)
    best.material_index = 1
    return ob


def cloth_drape(name, col, rail, z0, z1, y_rail, drop_front, drop_back, out, mat, folds=5, steps=14):
    """A towel hanging over a rail on a wall at game x = rail[0] (out = +1 east of the wall face direction):
    front and back sheets joined over the rail, with soft vertical folds. Single closed strip, 1 cm thick."""
    xr = rail
    nu = 18
    rows = []
    # path across the rail: back side bottom -> top over the rail -> front bottom
    path = []
    for k in range(steps + 1):
        path.append((-.012, y_rail - drop_back * (1 - k / steps)))
    for k in range(1, 8):
        a = math.pi * k / 8
        path.append((-.012 * math.cos(a), y_rail + .012 * math.sin(a)))
    for k in range(steps + 1):
        path.append((.012 + .004 * k / steps, y_rail - drop_front * k / steps))
    verts_o, verts_i = [], []
    for (dx, y) in path:
        hang = max(0.0, (y_rail - y))
        for i in range(nu + 1):
            t = i / nu
            z = z0 + (z1 - z0) * t
            fold = .008 * math.sin(t * math.pi * folds * 2) * min(1, hang * 4) * (1 if dx > 0 else .6)
            xo = xr + out * (dx + fold)
            verts_o.append(bl(xo + out * .004, z, y))
            verts_i.append(bl(xo - out * .004, z, y))
    m = nu + 1
    faces = []
    rows_n = len(path)
    for j in range(rows_n - 1):
        for i in range(nu):
            a, b = j * m + i, (j + 1) * m + i
            faces.append((a, a + 1, b + 1, b))
    off = len(verts_o)
    faces += [tuple(off + k for k in f[::-1]) for f in faces]
    for j in range(rows_n - 1):   # side edges
        for i in (0, nu):
            a, b = j * m + i, (j + 1) * m + i
            faces.append((a, b, off + b, off + a) if i == 0 else (a, off + a, off + b, b))
    for j in (0, rows_n - 1):     # bottom hems
        for i in range(nu):
            a = j * m + i
            faces.append((a, off + a, off + a + 1, a + 1) if j == 0 else (a, a + 1, off + a + 1, off + a))
    ob = mesh_object(name, col, verts_o + verts_i, faces, [mat])
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    ob.data.shade_smooth()
    return ob


def rect_path(x0, x1, z0, z1, y, r=.01, seg=3):
    """Closed rounded-rectangle path (game points) for wire frames."""
    pts = []
    for ox, oz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((ox + r * math.cos(a), oz + r * math.sin(a), y))
    return pts + [pts[0], pts[1]]

# ---------- room ----------

def build(ctx):
    col = ctx.col
    # M-021 step 2: every flat colour carries a lib detail kind (roughness + normal maps); whites ≤ #e6e6e2.
    ceramic = pbr('bath_ceramic', colour=hex_rgb('#e4e6e6'), kind='ceramic')   # glazed, near white, a hair cool
    enamel = pbr('bath_enamel', colour=hex_rgb('#e3e5e5'), kind='ceramic')
    chrome = pbr('bath_chrome', colour=(.92, .92, .93), metallic=1.0, kind='metal_brushed')
    mirror_m = pbr('bath_mirror', colour=(.96, .97, .97), roughness=.02, metallic=1.0)   # mirrors: step 4
    mirror_edge = pbr('bath_mirror_edge', colour=(.78, .86, .84), kind='glass')
    curtain_m = pbr('bath_curtain', colour=hex_rgb('#e4e4e1'), kind='plastic_matte')   # PVC shower curtain
    water = pbr('bath_water', colour=hex_rgb('#c9d6d8'), kind='glass')
    tiles = image_material('tiles_wall_4x3', marble_tiles('wall_tiles_4x3', cols=4, rows=3), .18)   # shell's material
    mat_grey = pbr('bath_mat_grey', 'polar_fleece', tint=hex_rgb('#6d6e70'), res='1k', normal_strength=.6)
    black = pbr('bath_black_plastic', colour=hex_rgb('#2a2a2c'), kind='plastic_gloss')
    white_pl = pbr('bath_white_plastic', colour=hex_rgb('#e2e2de'), kind='plastic_gloss')
    pink = pbr('bath_pink_plastic', colour=hex_rgb('#d8335a'), kind='plastic_gloss')
    teal = pbr('bath_teal_plastic', colour=hex_rgb('#2f8f8a'), kind='plastic_gloss')
    blue = pbr('bath_blue_plastic', colour=hex_rgb('#2f5fa8'), kind='plastic_gloss')
    yellow = pbr('bath_yellow_sponge', colour=hex_rgb('#e8c838'), kind='rubber')
    bin_m = pbr('bath_bin_steel', colour=hex_rgb('#8d9092'), metallic=1.0, kind='metal_brushed')
    bin_base = pbr('bath_bin_green', colour=hex_rgb('#2e8a5a'), kind='plastic_matte')
    glass = pbr('bath_glass', colour=(.85, .92, .92), alpha=.35, kind='glass')
    bulb = pbr('bath_bulb', colour=(1, .97, .9), emission=((1, .9, .75), 6.0), kind='glass')

    # ----- bathtub: enamel shell wall to wall, tiled apron, mixer + hand shower, curtain -----
    x0, x1, z0, z1 = 4.945, 6.677, 1.108, 1.80
    top = .55
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    tub = loft('bath__bathtub', col, [
        rrect(cx, cz, w, d, .03, .47),
        rrect(cx, cz, w, d, .03, top - .012),
        rrect(cx, cz, w - .006, d - .006, .028, top - .003),
        rrect(cx, cz, w - .016, d - .016, .025, top),
        rrect(cx + .005, cz, w - .13, d - .12, .13, top - .002),
        rrect(cx + .005, cz, w - .145, d - .135, .125, top - .012),
        rrect(cx + .005, cz, w - .17, d - .16, .12, top - .07),
        rrect(cx + .02, cz, w - .27, d - .25, .13, .25),
        rrect(cx + .03, cz, w - .34, d - .30, .12, .175),
        rrect(cx + .03, cz, w - .37, d - .33, .10, .16),
    ], enamel, cap_last='up')  # no bottom cap: the cavity reaches below it, and closing it made bmesh flip
    ctx.furniture(tub, 'bathtub')  # every face into the enamel (a black bake inside the tub); the apron hides it
    apron = rounded_block('bath__bathtub_apron', col, x0 + .003, x1 - .003, z1 - .05, z1 - .004, .001, .47, tiles, r=.006, top_r=.004)
    drain = loft('bath__bathtub_drain', col, [circle(x0 + .2, cz, .025, .161, 16), circle(x0 + .2, cz, .022, .164, 16)], chrome, 'down', 'up')
    # Wall mixer on the west wall: two eccentric connectors, a horizontal body, cross knobs, curved spout.
    # 4.943, not on the wall (4.925): the tub collider starts at 4.97 and children must stay within 3 cm of it.
    tx, tz, ty = 4.943, 1.45, .74
    mix = [tube('bath__bathtub_mixer_body', col, [(tx + .045, tz - .085, ty), (tx + .045, tz + .085, ty)], .02, chrome, 16),
           tube('bath__bathtub_mixer_link_a', col, [(tx + .003, tz - .075, ty), (tx + .045, tz - .075, ty)], .01, chrome),
           tube('bath__bathtub_mixer_link_b', col, [(tx + .003, tz + .075, ty), (tx + .045, tz + .075, ty)], .01, chrome),
           loft('bath__bathtub_flange_a', col, [ring_x(tx, tz - .075, ty, .025, 16), ring_x(tx + .006, tz - .075, ty, .022, 16)], chrome, 'up', 'up'),
           loft('bath__bathtub_flange_b', col, [ring_x(tx, tz + .075, ty, .025, 16), ring_x(tx + .006, tz + .075, ty, .022, 16)], chrome, 'up', 'up'),
           tube('bath__bathtub_spout', col, bezier((tx + .045, tz, ty - .01), (tx + .16, tz, ty - .005), (tx + .17, tz, ty - .07), 10), .011, chrome),
           tube('bath__bathtub_diverter', col, [(tx + .045, tz, ty), (tx + .045, tz, ty + .05)], .008, chrome)]
    for k, zz in enumerate((tz - .105, tz + .105)):
        sgn = -1 if k == 0 else 1
        mix.append(tube(f'bath__bathtub_knob{k}', col, [(tx + .045, zz - sgn * .02, ty), (tx + .045, zz + sgn * .015, ty)], .016, chrome, 12))
        mix.append(tube(f'bath__bathtub_knob{k}_x', col, [(tx + .045, zz + sgn * .012, ty - .03), (tx + .045, zz + sgn * .012, ty + .03)], .006, chrome, 8))
        mix.append(tube(f'bath__bathtub_knob{k}_y', col, [(tx + .015, zz + sgn * .012, ty), (tx + .075, zz + sgn * .012, ty)], .006, chrome, 8))
    # Hose from the mixer into the tub, hand shower lying on the bottom.
    hose = tube('bath__bathtub_hose', col, bezier((tx + .045, tz, ty - .02), (tx + .12, tz - .02, .05), (5.16, 1.36, .19), 16), .008, chrome, 8)
    head = [tube('bath__bathtub_shower_handle', col, [(5.16, 1.36, .19), (5.34, 1.33, .19)], .014, chrome, 12, radii=[.012, .016]),
            loft('bath__bathtub_shower_head', col, [circle(5.38, 1.33, .03, .162, 20), circle(5.38, 1.33, .042, .18, 20), circle(5.38, 1.33, .04, .19, 20)], chrome, 'down', 'up')]
    duck = model('rubber_duck_toy', col, 'bath__bathtub_duck', 6.50, 1.112, .07, .055, y0=top + .001, yaw=-30)
    curtain = curtain_mesh(col, curtain_m)
    for p in [apron, drain, hose, duck, curtain] + mix + head:
        parent(p, tub)

    # Curtain rail wall to wall over the tub front (decor, above 1.9 m) with flanges and curtain rings.
    rail_y = 2.0
    rail = [tube('bath__decor__curtain_rail', col, [(WALL_W + .004, 1.79, rail_y), (WALL_E - .004, 1.79, rail_y)], .011, chrome, 12),
            loft('bath__decor__rail_flange_w', col, [ring_x(WALL_W, 1.79, rail_y, .028, 16), ring_x(WALL_W + .01, 1.79, rail_y, .02, 16)], chrome, 'up', 'up'),
            loft('bath__decor__rail_flange_e', col, [ring_x(WALL_E, 1.79, rail_y, .028, 16), ring_x(WALL_E - .01, 1.79, rail_y, .02, 16)], chrome, 'up', 'up')]
    for i in range(12):
        xr = 6.03 + i * .052
        ring = [(xr, 1.79 + .02 * math.cos(a), rail_y + .005 + .02 * math.sin(a)) for a in [2 * math.pi * k / 10 for k in range(11)]]
        rail.append(tube(f'bath__decor__curtain_ring{i}', col, ring, .003, white_pl, 6, caps=False))
    join(rail, 'bath__decor__curtain_rail')

    # ----- sink: pedestal + basin against the east wall, mixer, cup with brushes, soap -----
    back = WALL_E - .002
    sx0, sz0, sz1 = back - .48, 2.292, 2.723
    scx, scz, sw, sd = (sx0 + back) / 2, (sz0 + sz1) / 2, back - sx0, sz1 - sz0
    basin = loft('bath__bathSink', col, [
        rrect(scx + .05, scz, sw - .14, sd - .16, .11, .66),
        rrect(scx + .02, scz, sw - .05, sd - .05, .15, .76),
        rrect(scx, scz, sw, sd, .17, .815),
        rrect(scx, scz, sw, sd, .17, .84),
        rrect(scx - .002, scz, sw - .006, sd - .006, .168, .848),
        rrect(scx - .006, scz, sw - .018, sd - .018, .16, .852),
        rrect(scx - .02, scz, sw - .13, sd - .07, .15, .85),
        rrect(scx - .02, scz, sw - .15, sd - .09, .14, .835),
        rrect(scx - .02, scz, sw - .22, sd - .19, .11, .77),
        rrect(scx - .015, scz, sw - .32, sd - .30, .06, .73),
    ], ceramic, cap_first='down', cap_last='up')
    ctx.furniture(basin, 'bathSink')
    px = back - .11
    ped = loft('bath__bathSink_pedestal', col, [
        rrect(px, scz, .20, .25, .09, .001), rrect(px, scz, .19, .24, .085, .015), rrect(px, scz, .16, .2, .075, .06),
        rrect(px, scz, .125, .15, .055, .30), rrect(px, scz, .13, .16, .06, .50), rrect(px, scz, .2, .24, .09, .67),
    ], ceramic, 'down', 'up')
    # One mesh with the basin: alone the basin is under the bake's 0.6 m probe size and gets a single lightmap
    # texel (flat taupe on the phone, M-019 note); with the pedestal it is a lightmapped piece.
    basin = join([basin, ped], 'bath__bathSink')
    tpx = back - .055
    drain_s = loft('bath__bathSink_drain', col, [circle(scx - .02, scz, .018, .731, 12), circle(scx - .02, scz, .016, .733, 12)], chrome, 'down', 'up')
    tap = [loft('bath__bathSink_tap', col, [circle(tpx, scz, .024, .85, 16), circle(tpx, scz, .022, .86, 16), circle(tpx, scz, .019, .95, 16),
                                            circle(tpx, scz, .016, .962, 16)], chrome, 'down', 'up'),
           tube('bath__bathSink_spout', col, bezier((tpx, scz, .935), (tpx - .1, scz, .955), (tpx - .12, scz, .91), 10), .01, chrome, 10),
           tube('bath__bathSink_lever', col, [(tpx, scz, .965), (tpx + .01, scz, .98), (tpx - .06, scz, .985)], .006, chrome, 8)]
    # Toothbrush cup (black) with brushes, soap pump, a white bottle, a pink comb on the back ledge.
    cz_cup = sz0 + .05
    cup = loft('bath__bathSink_cup', col, [circle(tpx, cz_cup, .028, .852, 16), circle(tpx, cz_cup, .034, .95, 16), circle(tpx, cz_cup, .031, .95, 16),
                                           circle(tpx, cz_cup, .026, .86, 16)], black, None, None)
    brushes = []
    for i, (m, a) in enumerate(((teal, .2), (white_pl, -.15), (pink, .05))):
        bx, bz = tpx + .008 * math.cos(a * 9), cz_cup + .01 * math.sin(a * 9)
        brushes.append(tube(f'bath__bathSink_brush{i}', col, [(bx, bz, .87), (bx - .03 * math.sin(a + .3), bz + a * .1, 1.04)], .0045, m, 6))
        brushes.append(rounded_block(f'bath__bathSink_brush{i}_head', col, bx - .03 * math.sin(a + .3) - .006, bx - .03 * math.sin(a + .3) + .006,
                                     bz + a * .1 - .005, bz + a * .1 + .005, 1.035, 1.06, white_pl, r=.003, seg=2))
    soap = [bottle('bath__bathSink_soap', col, tpx, sz1 - .05, .852, .026, .11, black, neck=.5),
            tube('bath__bathSink_soap_pump', col, [(tpx, sz1 - .05, .96), (tpx, sz1 - .05, .99), (tpx - .035, sz1 - .05, .99)], .006, black, 8),
            bottle('bath__bathSink_bottle', col, tpx + .01, sz1 - .1, .852, .02, .13, white_pl, cap_mat=pink)]
    comb = rounded_block('bath__bathSink_soapbar', col, scx - .09, scx - .03, sz1 - .06, sz1 - .02, .852, .87, pink, r=.012, top_r=.008, seg=3)
    for p in [drain_s, cup, comb] + tap + brushes + soap:
        parent(p, basin)

    # ----- toilet: bowl facing west, cistern on the east wall, seat and lid [open] closed -----
    tcz, bcx = 3.303, back - .315
    toilet = loft('bath__bathToilet', col, [
        rrect(bcx + .04, tcz, .27, .22, .09, .001),
        rrect(bcx + .04, tcz, .25, .2, .085, .02),
        rrect(bcx + .03, tcz, .22, .18, .08, .17),
        rrect(bcx + .01, tcz, .34, .29, .13, .30),
        rrect(bcx, tcz, .40, .35, .165, .37),
        rrect(bcx, tcz, .41, .355, .17, .392),
        rrect(bcx, tcz, .40, .345, .165, .40),
        rrect(bcx + .01, tcz, .31, .25, .12, .398),
        rrect(bcx + .015, tcz, .27, .21, .10, .37),
        rrect(bcx + .025, tcz, .17, .13, .06, .26),
        rrect(bcx + .03, tcz, .11, .09, .04, .20),
    ], ceramic, cap_first='down', cap_last='up')
    ctx.furniture(toilet, 'bathToilet')
    cis_x0 = back - .165
    # Bowl, neck, cistern and cistern lid are one ceramic mesh, so the toilet is a lightmapped piece instead of
    # four single-texel probes (each part alone is under the bake's 0.6 m probe size).
    toilet = join([toilet,
                   rounded_block('bath__bathToilet_cistern', col, cis_x0, back, tcz - .19, tcz + .19, .40, .745, ceramic, r=.035, top_r=.01),
                   rounded_block('bath__bathToilet_cistern_lid', col, cis_x0 - .01, back, tcz - .2, tcz + .2, .74, .78, ceramic, r=.04, top_r=.018),
                   rounded_block('bath__bathToilet_neck', col, bcx + .12, cis_x0 + .02, tcz - .11, tcz + .11, .26, .41, ceramic, r=.05, top_r=.01)],
                  'bath__bathToilet')
    tparts = [
        loft('bath__bathToilet_water', col, [rrect(bcx + .025, tcz, .17, .13, .06, .26)], water, None, 'up', smooth=False),
        loft('bath__bathToilet_button', col, [circle(back - .07, tcz, .028, .779, 20), circle(back - .07, tcz, .026, .786, 20),
                                              circle(back - .07, tcz, .022, .788, 20)], chrome, 'down', 'up'),
        model('plunger', col, 'bath__bathToilet_plunger', bcx - .14, 3.495, .1, .1, y0=.001, h=.44),
    ]
    hinge_x, seat_y = cis_x0 - .025, .40
    seat = loft('bath__bathToilet__open_seat', col, [
        rrect(bcx, tcz, .40, .345, .165, seat_y + .004), rrect(bcx, tcz, .405, .35, .168, seat_y + .016),
        rrect(bcx, tcz, .395, .34, .162, seat_y + .025), rrect(bcx + .01, tcz, .27, .21, .10, seat_y + .025),
        rrect(bcx + .01, tcz, .26, .20, .095, seat_y + .012), rrect(bcx + .01, tcz, .265, .205, .098, seat_y + .004),
    ], white_pl, None, None)
    set_origin(seat, hinge_x, tcz, seat_y + .015)
    opening(seat, 'lid', 'y', 95)
    lid = loft('bath__bathToilet__open_lid', col, [
        rrect(bcx - .005, tcz, .41, .355, .17, seat_y + .028), rrect(bcx - .005, tcz, .415, .36, .172, seat_y + .038),
        rrect(bcx - .005, tcz, .40, .345, .165, seat_y + .047), rrect(bcx, tcz, .36, .30, .14, seat_y + .051),
    ], white_pl, 'down', 'up')
    set_origin(lid, hinge_x, tcz, seat_y + .04)
    opening(lid, 'lid', 'y', 100)
    hinges = [tube(f'bath__bathToilet_hinge{k}', col, [(hinge_x - .02, tcz + s * .09, seat_y + .02), (hinge_x + .02, tcz + s * .09, seat_y + .02)], .01, white_pl, 10)
              for k, s in enumerate((-1, 1))]
    for p in tparts + hinges + [seat, lid]:
        parent(p, toilet)

    # ----- decor -----
    # Arched frameless mirror above the sink, glass shelf on chrome brackets with toiletries.
    arched_mirror('bath__decor__mirror', col, 'x', (WALL_E, scz), .46, 1.04, 1.80, mirror_m, mirror_edge, -1)
    sy = .99
    shelf = [rounded_block('bath__decor__shelf_glass', col, WALL_E - .115, WALL_E - .004, scz - .25, scz + .25, sy, sy + .008, glass, r=.012, top_r=.003)]
    for k, s in enumerate((-1, 1)):
        shelf.append(tube(f'bath__decor__shelf_bracket{k}', col, bezier((WALL_E, scz + s * .2, sy - .03), (WALL_E - .06, scz + s * .2, sy - .03), (WALL_E - .1, scz + s * .2, sy - .002), 6), .005, chrome, 8))
    for i, (dz, h, r, m, cm) in enumerate(((-.19, .12, .019, teal, white_pl), (-.13, .09, .016, white_pl, blue), (.13, .08, .02, pink, white_pl), (.19, .11, .017, white_pl, teal))):
        shelf.append(bottle(f'bath__decor__shelf_bottle{i}', col, WALL_E - .055, scz + dz, sy + .008, r, h, m, cap_mat=cm))
    join(shelf, 'bath__decor__mirror_shelf')

    # Shower caddy: two chrome wire baskets on the west wall above the tub, with bottles and a sponge.
    caddy = [tube('bath__decor__caddy_post', col, [(WALL_W + .012, 1.33, 1.22), (WALL_W + .012, 1.33, 1.86)], .006, chrome, 8)]
    for k, y in enumerate((1.28, 1.55)):
        for j, yy in enumerate((y, y + .06)):
            caddy.append(tube(f'bath__decor__caddy_rim{k}{j}', col, rect_path(WALL_W + .004, WALL_W + .11, 1.20, 1.46, yy, .015), .003, chrome, 6, caps=False))
        for i in range(7):
            zz = 1.21 + i * .04
            caddy.append(tube(f'bath__decor__caddy_wire{k}{i}', col, [(WALL_W + .006, zz, y), (WALL_W + .108, zz, y), (WALL_W + .108, zz, y + .06)], .0022, chrome, 5))
    for i, (zz, h, r, m, cm) in enumerate(((1.25, .17, .024, teal, white_pl), (1.32, .14, .022, white_pl, pink), (1.40, .19, .025, black, white_pl))):
        caddy.append(bottle(f'bath__decor__caddy_bottle{i}', col, WALL_W + .055, zz, 1.283, r, h, m, cap_mat=cm))
    caddy.append(rounded_block('bath__decor__caddy_sponge', col, WALL_W + .02, WALL_W + .095, 1.25, 1.37, 1.553, 1.61, yellow, r=.02, top_r=.012, seg=3))
    join(caddy, 'bath__decor__caddy')

    # Toilet roll holder on the east wall next to the sink.
    zr = 2.86
    roll = [loft('bath__decor__paper_flange', col, [ring_x(WALL_E, zr - .06, .70, .025, 16), ring_x(WALL_E - .012, zr - .06, .70, .022, 16)], chrome, 'up', 'up'),
            tube('bath__decor__paper_arm', col, [(WALL_E - .006, zr - .06, .70), (WALL_E - .07, zr - .06, .70), (WALL_E - .07, zr + .07, .70)], .005, chrome, 8),
            loft('bath__decor__paper_roll', col, [ring_z(WALL_E - .07, zr - .045, .70, .048, 20), ring_z(WALL_E - .07, zr + .055, .70, .048, 20)], white_pl, 'up', 'up')]
    join(roll, 'bath__decor__paper')

    # Grey bath mat in front of the tub (flat, 1.5 cm, rounded corners).
    rounded_block('bath__decor__bath_mat', col, 5.25, 5.85, 1.86, 2.26, .001, .016, mat_grey, r=.03, top_r=.006, seg=4)

    # Pedal bin next to the pedestal (inside the sink footprint) and a cleaner bottle.
    bxx, bzz = sx0 + .1, sz1 - .1
    bin_parts = [loft('bath__decor__bin', col, [circle(bxx, bzz, .082, .02, 24), circle(bxx, bzz, .09, .215, 24), circle(bxx, bzz, .088, .215, 24),
                                                circle(bxx, bzz, .08, .03, 24)], bin_m, None, 'down'),
                 loft('bath__decor__bin_base', col, [circle(bxx, bzz, .085, .001, 24), circle(bxx, bzz, .087, .035, 24), circle(bxx, bzz, .082, .04, 24)], bin_base, 'down', 'up'),
                 loft('bath__decor__bin_lid', col, [circle(bxx, bzz, .093, .215, 24), circle(bxx, bzz, .093, .225, 24), circle(bxx, bzz, .07, .245, 24),
                                                    circle(bxx, bzz, .03, .252, 24)], bin_m, 'down', 'up'),
                 rounded_block('bath__decor__bin_pedal', col, bxx - .12, bxx - .07, bzz - .03, bzz + .03, .005, .02, bin_base, r=.008, top_r=.004, seg=2)]
    join(bin_parts, 'bath__decor__bin')
    model('multi_cleaner_bottle', col, 'bath__decor__cleaner', sx0 + .02, sz0 + .02, .09, .09, y0=.001, h=.26)

    # Ceiling fixture: ceramic batten with a bare bulb, in the room centre (as in the photos).
    lx, lz = 5.81, 2.38
    fix = [loft('bath__decor__lamp_base', col, [circle(lx, lz, .065, CEILING - .03, 24), circle(lx, lz, .07, CEILING - .01, 24), circle(lx, lz, .07, CEILING, 24)], white_pl, 'down', 'up'),
           loft('bath__decor__lamp_holder', col, [circle(lx, lz, .026, CEILING - .07, 16), circle(lx, lz, .028, CEILING - .03, 16)], white_pl, 'down', 'up'),
           loft('bath__decor__lamp_bulb', col, [circle(lx, lz, .012, CEILING - .165, 16), circle(lx, lz, .035, CEILING - .155, 16), circle(lx, lz, .046, CEILING - .13, 16),
                                                circle(lx, lz, .04, CEILING - .10, 16), circle(lx, lz, .016, CEILING - .07, 16)], bulb, 'down', 'up')]
    join(fix, 'bath__decor__ceiling_lamp')

    light = bpy.data.lights.new('bath__light__0', 'POINT')
    light.energy = 60
    light.color = (1.0, .88, .74)
    light.shadow_soft_size = .05
    lo = bpy.data.objects.new('bath__light__0', light)
    lo.location = bl(lx, lz, CEILING - .13)
    col.objects.link(lo)
    ctx.ceiling_light = False


def curtain_mesh(col, mat):
    """Shower curtain gathered at the east end of the tub: a pleated double-sided sheet from the rings into the tub,
    folds deepening and spreading towards the hem."""
    xs0, xs1, zc, ytop, ybot = 6.01, 6.665, 1.772, 1.98, .36
    nu, nv, folds = 64, 24, 11
    verts, faces = [], []
    for j in range(nv + 1):
        s = j / nv
        y = ytop + (ybot - ytop) * s
        amp = .012 + .02 * s
        for i in range(nu + 1):
            t = i / nu
            x = xs0 + (xs1 - xs0) * t - .05 * s * (1 - t) + .01 * math.sin(7 * t + 3 * s) * s
            z = zc + amp * math.sin(2 * math.pi * folds * t + .6 * s) * (.4 if i in (0, nu) else 1)
            y_hem = y + (.01 * math.sin(13 * t) if j == nv else 0)
            verts.append(bl(x, min(z, 1.799), y_hem))
    m = nu + 1
    for j in range(nv):
        for i in range(nu):
            a, b = j * m + i, (j + 1) * m + i
            faces.append((a, b, b + 1, a + 1))
    off = len(verts)
    verts += [(v[0], v[1] + .0025, v[2]) for v in verts]
    faces += [tuple(off + k for k in f[::-1]) for f in faces[:nu * nv]]
    ob = mesh_object('bath__bathtub_curtain', col, verts, faces, [mat])
    ob.data.shade_smooth()
    return ob
