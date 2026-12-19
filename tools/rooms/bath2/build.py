"""Bathroom 2 ("Baia 2", end of the corridor), from the 2026-12-18 video (Apartment/rooms/bathroom-2/*,
reference-frames/video3-bath2-*.jpg) and plan v3.5.

Plan (game metres): inner faces x 5.273..6.697, z 10.318..12.106; door in the north wall. Toilet on the east wall by
the door (facing west, cream seat and lid [open], white cistern hung on the wall with a flush pipe), open white
shower tray in the SE corner with a wall mixer, feed pipes and hose, sink on a light-blue bowed vanity with a white
hinged door [open] in the SW corner (against the south wall), arched mirror and fluorescent bar above it, corner
glass shelf with toiletries, towel rail with a towel, toilet roll."""
import math
import bpy, bmesh
from lib import bl, mesh_object, pbr, hex_rgb, import_model, fit_to

WALL_W, WALL_E, WALL_N, WALL_S = 5.273, 6.697, 10.318, 12.106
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

def bowed_outline(x0, x1, zb, zf, bow, y, r=.012, n=12):
    """Cabinet plan outline (flat back at zb, bowed front at zf bulging by `bow` towards -z), CCW in Blender."""
    pts = [(x1, zb), (x0, zb), (x0, zf + r)]
    for i in range(n + 1):
        t = i / n
        pts.append((x0 + (x1 - x0) * t, zf - bow * math.sin(math.pi * t)))
    pts.append((x1, zf + r))
    vs = [bl(x, z, y) for x, z in pts]
    area = sum(vs[i][0] * vs[(i + 1) % len(vs)][1] - vs[(i + 1) % len(vs)][0] * vs[i][1] for i in range(len(vs)))
    return vs if area > 0 else vs[::-1]


def build(ctx):
    col = ctx.col
    # M-021 step 2: every material has base colour + roughness + normal (lib.pbr kind= detail sets or Poly Haven).
    # Whites kept at or below #e6e6e2 so the small tiled room does not blow out in the bake.
    ceramic = pbr('bath2_ceramic', colour=hex_rgb('#e0e0dc'), kind='ceramic')
    cream = pbr('bath2_seat_cream', colour=hex_rgb('#d8cba2'), kind='plastic_gloss')   # beige seat (photos), A44
    chrome = pbr('bath2_chrome', colour=(.92, .92, .93), metallic=1.0, kind='metal_brushed')
    black_metal = pbr('bath2_black_tap', colour=hex_rgb('#2b2b2d'), metallic=.6, kind='metal_brushed')
    mirror_m = pbr('bath2_mirror', colour=(.96, .97, .97), roughness=.02, metallic=1.0)   # mirrors: M-021 step 4
    mirror_edge = pbr('bath2_mirror_edge', colour=(.78, .86, .84), kind='glass')
    blue = pbr('bath2_vanity_blue', colour=hex_rgb('#86acd8'), metallic=0.0, kind='painted')   # matte light blue, A37
    white_pl = pbr('bath2_white_plastic', colour=hex_rgb('#dcdcd6'), kind='plastic_gloss')
    soap_m = pbr('bath2_soap_yellow', colour=hex_rgb('#efd27a'), kind='plastic_gloss')
    glass = pbr('bath2_glass', colour=(.85, .92, .92), alpha=.35, kind='glass')
    hose_m = pbr('bath2_hose', colour=(.75, .76, .78), metallic=1.0, kind='metal_brushed')
    tube_m = pbr('bath2_tube', colour=hex_rgb('#e6e6e2'), emission=((1, .97, .92), 5.0), kind='plastic_gloss')
    teal = pbr('bath2_teal_plastic', colour=hex_rgb('#2f6f9a'), kind='plastic_gloss')
    pink = pbr('bath2_pink_plastic', colour=hex_rgb('#d8335a'), kind='plastic_gloss')
    # Terry towel (A36): looped pile texture, stronger contrast and relief than the old fleece.
    towel_m = pbr('bath2_towel', 'curly_teddy_natural', tint=hex_rgb('#c9b38f'), contrast=.9, res='1k', normal_strength=1.4)
    red = pbr('bath2_knob_red', colour=hex_rgb('#c03a3a'), kind='plastic_gloss')
    blue_k = pbr('bath2_knob_blue', colour=hex_rgb('#3a6ec0'), kind='plastic_gloss')

    # ----- toilet: bowl facing west on the east wall by the door; cream seat and lid [open], closed -----
    tcz, bcx = 11.068, 6.39
    toilet = loft('bath2__bath2Toilet', col, [
        rrect(bcx + .05, tcz, .26, .22, .09, .001),   # 1 mm above the floor
        rrect(bcx + .05, tcz, .24, .2, .085, .02),
        rrect(bcx + .04, tcz, .21, .18, .08, .17),
        rrect(bcx + .01, tcz, .33, .29, .13, .30),
        rrect(bcx, tcz, .39, .345, .16, .37),
        rrect(bcx, tcz, .40, .35, .165, .392),
        rrect(bcx, tcz, .39, .34, .16, .40),
        rrect(bcx + .01, tcz, .30, .245, .115, .398),
        rrect(bcx + .015, tcz, .26, .205, .10, .37),
        rrect(bcx + .025, tcz, .16, .13, .06, .26),
        rrect(bcx + .03, tcz, .11, .09, .04, .20),
    ], ceramic, cap_first='down', cap_last='up')
    ctx.furniture(toilet, 'bath2Toilet')
    water = pbr('bath2_water', colour=hex_rgb('#c9d6d8'), kind='glass')
    back = WALL_E - .002
    tparts = [loft('bath2__bath2Toilet_water', col, [rrect(bcx + .025, tcz, .16, .13, .06, .26)], water, None, 'up', smooth=False),
              rounded_block('bath2__bath2Toilet_back', col, bcx + .14, back, tcz - .1, tcz + .1, .02, .39, ceramic, r=.04, top_r=.015)]
    hinge_x, seat_y = bcx + .165, .40
    seat = loft('bath2__bath2Toilet__open_seat', col, [
        rrect(bcx, tcz, .39, .34, .16, seat_y + .004), rrect(bcx, tcz, .395, .345, .163, seat_y + .016),
        rrect(bcx, tcz, .385, .335, .158, seat_y + .025), rrect(bcx + .01, tcz, .26, .205, .098, seat_y + .025),
        rrect(bcx + .01, tcz, .25, .195, .093, seat_y + .012), rrect(bcx + .01, tcz, .255, .2, .095, seat_y + .004),
        rrect(bcx, tcz, .39, .34, .16, seat_y + .004),   # back to the first loop: closes the slit under the seat
    ], cream, None, None)
    bm = bmesh.new(); bm.from_mesh(seat.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(seat.data); bm.free()
    set_origin(seat, hinge_x, tcz, seat_y + .015)
    opening(seat, 'lid', 'y', 95)
    lid = loft('bath2__bath2Toilet__open_lid', col, [
        rrect(bcx - .005, tcz, .40, .35, .165, seat_y + .028), rrect(bcx - .005, tcz, .405, .355, .168, seat_y + .038),
        rrect(bcx - .005, tcz, .39, .34, .16, seat_y + .047), rrect(bcx, tcz, .35, .29, .135, seat_y + .051),
    ], cream, 'down', 'up')
    set_origin(lid, hinge_x, tcz, seat_y + .04)
    opening(lid, 'lid', 'y', 100)
    hinges = [tube(f'bath2__bath2Toilet_hinge{k}', col, [(hinge_x - .02, tcz + s * .09, seat_y + .02), (hinge_x + .02, tcz + s * .09, seat_y + .02)], .01, cream, 10)
              for k, s in enumerate((-1, 1))]
    for p in tparts + hinges + [seat, lid]:
        parent(p, toilet)
    # Cistern hung on the wall above the bowl with its flush pipe and lever (wall decor, as in the video).
    cistern = [rounded_block('bath2__decor__cistern', col, WALL_E - .14, back, tcz - .19, tcz + .19, .82, 1.13, white_pl, r=.035, top_r=.02),
               tube('bath2__decor__flush_pipe', col, [(WALL_E - .07, tcz + .08, .83), (WALL_E - .07, tcz + .08, .50), (WALL_E - .08, tcz + .06, .43),
                                                     (WALL_E - .1, tcz + .03, .41)], .017, white_pl, 12),
               tube('bath2__decor__flush_lever', col, [(WALL_E - .1, tcz - .17, 1.06), (WALL_E - .1, tcz - .23, 1.06), (WALL_E - .1, tcz - .25, 1.02)], .006, chrome, 8)]
    join(cistern, 'bath2__decor__cistern')

    # ----- shower: open white tray, 15 cm, SE corner; wall mixer + hose + hand shower (children) -----
    x0, x1, z0, z1 = 5.85, WALL_E - .002, 11.335, WALL_S - .002
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    tray = loft('bath2__bath2Shower', col, [
        rrect(cx, cz, w - .02, d - .02, .02, .001),   # 1 mm above the floor
        rrect(cx, cz, w - .004, d - .004, .02, .02),
        rrect(cx, cz, w, d, .02, .14),
        rrect(cx, cz, w - .006, d - .006, .018, .148),
        rrect(cx, cz, w - .02, d - .02, .015, .15),
        rrect(cx, cz, w - .09, d - .09, .05, .149),
        rrect(cx, cz, w - .1, d - .1, .05, .14),
        rrect(cx, cz, w - .13, d - .13, .06, .10),
        rrect(cx, cz, w - .15, d - .15, .07, .095),
    ], ceramic, cap_first='down', cap_last='up')
    ctx.furniture(tray, 'bath2Shower')
    mx, my, mz = 6.30, 1.05, WALL_S
    parts = [loft('bath2__bath2Shower_drain', col, [circle(cx, cz, .045, .096, 20), circle(cx, cz, .042, .099, 20)], chrome, 'down', 'up'),
             tube('bath2__bath2Shower_mixer_body', col, [(mx - .085, mz - .05, my), (mx + .085, mz - .05, my)], .02, chrome, 16),
             tube('bath2__bath2Shower_spout', col, bezier((mx, mz - .05, my - .01), (mx, mz - .16, my - .005), (mx, mz - .17, my - .06), 10), .01, chrome),
             tube('bath2__bath2Shower_diverter', col, [(mx, mz - .05, my), (mx, mz - .05, my + .05)], .007, chrome)]
    for k, (s, km) in enumerate(((-1, red), (1, blue_k))):
        xx = mx + s * .075
        # link starts inside the flange (its back cap was coplanar with the flange's back), flange 1 mm off the tiles
        parts.append(tube(f'bath2__bath2Shower_link{k}', col, [(xx, mz - .004, my), (xx, mz - .05, my)], .01, chrome))
        parts.append(loft(f'bath2__bath2Shower_flange{k}', col, [ring_z(xx, mz - .001, my, .025, 16), ring_z(xx, mz - .007, my, .022, 16)], chrome, 'up', 'up'))
        kx = mx + s * .1
        parts.append(tube(f'bath2__bath2Shower_knob{k}', col, [(kx - s * .015, mz - .05, my), (kx + s * .015, mz - .05, my)], .017, km, 12))
        # feed pipes down the wall, as in the photos
        parts.append(tube(f'bath2__bath2Shower_feed{k}', col, [(xx + s * .01, mz - .012, my - .02), (xx + s * .03, mz - .012, .60), (xx + s * .03, mz - .012, .16)], .009, chrome, 8))
    hose = bezier((mx, mz - .05, my - .02), (mx - .05, mz - .07, .05), (6.12, 11.98, .112), 18)
    parts.append(tube('bath2__bath2Shower_hose', col, hose, .008, hose_m, 8))
    parts.append(tube('bath2__bath2Shower_handle', col, [(6.12, 11.98, .112), (6.0, 11.88, .112)], .014, chrome, 12, radii=[.012, .016]))
    parts.append(loft('bath2__bath2Shower_head', col, [circle(5.975, 11.86, .03, .097, 20), circle(5.975, 11.86, .042, .115, 20), circle(5.975, 11.86, .04, .125, 20)], chrome, 'down', 'up'))
    for p in parts:
        parent(p, tray)
    model('bleach_bottle', col, 'bath2__decor__bleach', 6.50, 11.43, .1, .07, y0=.096, h=.24)

    # ----- sink: light-blue vanity with a bowed front and a white hinged door [open], basin, black mixer -----
    vx0, vx1, vzb, vzf, bow = 5.295, 5.795, WALL_S - .002, 11.66, .035
    sink = loft('bath2__bath2Sink', col, [bowed_outline(vx0 + .025, vx1 - .025, vzb, vzf + .03, bow, .001, .01),
                                          bowed_outline(vx0 + .025, vx1 - .025, vzb, vzf + .03, bow, .07, .01),
                                          bowed_outline(vx0, vx1, vzb, vzf, bow, .07, .012),
                                          bowed_outline(vx0, vx1, vzb, vzf, bow, .74, .012)], blue, 'down', 'up', sharp=30)
    ctx.furniture(sink, 'bath2Sink')
    # Door: west half of the bowed front (white, right-hand seen from the doorway), 18 mm, 3 mm gap, hinge on its
    # west edge.
    dx0, dx1 = vx0 + .012, 5.545
    loops = []
    for i in range(11):
        t = i / 10
        x = dx0 + (dx1 - dx0) * t
        tt = (x - vx0) / (vx1 - vx0)
        zf = vzf - bow * math.sin(math.pi * tt) - .003
        loops.append([bl(x, zf + dz, y) for dz, y in ((0, .10), (-.018, .10), (-.018, .76), (0, .76))])
    door = loft('bath2__bath2Sink__open_door', col, loops, white_pl, 'up', 'up', sharp=30)
    hz = vzf - bow * math.sin(math.pi * (dx0 - vx0) / (vx1 - vx0)) - .012
    set_origin(door, dx0, hz, .43)
    opening(door, 'hinge', 'z', 100)
    knob_z = vzf - bow * math.sin(math.pi * (dx1 - .04 - vx0) / (vx1 - vx0)) - .021
    knob = tube('bath2__bath2Sink_door_knob', col, [(dx1 - .04, knob_z, .66), (dx1 - .04, knob_z - .025, .66)], .009, chrome, 12, radii=[.006, .012])
    parent(knob, door)
    bcx2, bcz2 = (vx0 + vx1) / 2, 11.855
    basin = loft('bath2__bath2Sink_basin', col, [
        rrect(bcx2, bcz2, .515, .49, .05, .74),
        rrect(bcx2, bcz2, .52, .50, .055, .83),
        rrect(bcx2, bcz2, .515, .495, .052, .858),
        rrect(bcx2, bcz2, .505, .485, .048, .862),
        rrect(bcx2, bcz2 - .03, .41, .34, .13, .86),
        rrect(bcx2, bcz2 - .03, .39, .32, .12, .845),
        rrect(bcx2, bcz2 - .025, .30, .23, .1, .78),
        rrect(bcx2, bcz2 - .02, .16, .12, .05, .755),
    ], ceramic, 'down', 'up')
    tz = 12.03
    tap = [loft('bath2__bath2Sink_tap', col, [circle(bcx2, tz, .022, .863, 16), circle(bcx2, tz, .019, .875, 16), circle(bcx2, tz, .017, 1.03, 16),
                                              circle(bcx2, tz, .014, 1.04, 16)], black_metal, 'down', 'up'),
           tube('bath2__bath2Sink_spout', col, bezier((bcx2, tz, 1.02), (bcx2, tz - .13, 1.05), (bcx2, tz - .14, .99), 10), .009, black_metal, 10),
           tube('bath2__bath2Sink_lever', col, [(bcx2, tz + .005, 1.04), (bcx2, tz + .03, 1.07)], .006, black_metal, 8),
           loft('bath2__bath2Sink_drain', col, [circle(bcx2, bcz2 - .02, .018, .756, 12), circle(bcx2, bcz2 - .02, .016, .758, 12)], chrome, 'down', 'up')]
    soap = [bottle('bath2__bath2Sink_soap', col, 5.36, 12.03, .863, .025, .12, soap_m, neck=.4),
            tube('bath2__bath2Sink_pump', col, [(5.36, 12.03, .98), (5.36, 12.03, 1.01), (5.36, 11.995, 1.01)], .006, white_pl, 8),
            bottle('bath2__bath2Sink_bottle', col, 5.73, 12.04, .863, .02, .12, white_pl, cap_mat=teal)]
    for p in [basin, door] + tap + soap:
        parent(p, sink)

    # ----- mirror and fluorescent bar on the south wall above the sink -----
    arched_mirror('bath2__decor__mirror', col, 'z', (bcx2, WALL_S), .46, 1.12, 1.80, mirror_m, mirror_edge, -1)
    lamp = [rounded_block('bath2__decor__strip_lamp', col, bcx2 - .27, bcx2 + .27, WALL_S - .06, WALL_S - .002, 1.87, 1.94, white_pl, r=.012, top_r=.012),
            tube('bath2__decor__strip_tube', col, [(bcx2 - .24, WALL_S - .072, 1.893), (bcx2 + .24, WALL_S - .072, 1.893)], .014, tube_m, 12),
            rounded_block('bath2__decor__strip_switch', col, bcx2 + .245, bcx2 + .265,   # clear of the tube end cap
                          WALL_S - .075, WALL_S - .055, 1.875, 1.895, chrome, r=.004, top_r=.003, seg=2)]
    join(lamp, 'bath2__decor__strip_lamp')

    # ----- corner glass shelf with toiletries (NE corner, above the toilet), towel rail + towel, paper -----
    sy = 1.45
    shelf = [rounded_block('bath2__decor__shelf_glass', col, WALL_E - .14, WALL_E - .003, WALL_N + .003, WALL_N + .42, sy, sy + .008, glass, r=.03, top_r=.003)]
    shelf.append(tube('bath2__decor__shelf_rail', col, [(WALL_E, WALL_N + .40, sy + .05), (WALL_E - .125, WALL_N + .40, sy + .05),
                                                       (WALL_E - .125, WALL_N + .02, sy + .05), (WALL_E, WALL_N + .02, sy + .05)], .004, chrome, 8))
    for k, zz in enumerate((WALL_N + .05, WALL_N + .37)):
        shelf.append(tube(f'bath2__decor__shelf_post{k}', col, [(WALL_E - .125, zz, sy), (WALL_E - .125, zz, sy + .05)], .004, chrome, 8))
    for i, (zz, h, r, m, cm) in enumerate(((.08, .17, .025, teal, white_pl), (.15, .12, .02, white_pl, pink), (.22, .09, .03, pink, white_pl),
                                           (.30, .14, .022, soap_m, teal))):
        shelf.append(bottle(f'bath2__decor__shelf_bottle{i}', col, WALL_E - .06, WALL_N + zz, sy + .009, r, h, m, cap_mat=cm))
    join(shelf, 'bath2__decor__corner_shelf')

    rail_x = WALL_W + .07
    towel = [tube('bath2__decor__towel_rail', col, [(rail_x, 10.42, 1.15), (rail_x, 11.0, 1.15)], .009, chrome, 12)]
    for k, zz in enumerate((10.45, 10.97)):
        towel.append(tube(f'bath2__decor__towel_post{k}', col, [(WALL_W + .004, zz, 1.15), (rail_x, zz, 1.15)], .008, chrome, 10))
        towel.append(loft(f'bath2__decor__towel_flange{k}', col, [ring_x(WALL_W + .001, zz, 1.15, .022, 16), ring_x(WALL_W + .009, zz, 1.15, .019, 16)], chrome, 'up', 'up'))
    towel.append(cloth_drape('bath2__decor__towel_cloth', col, rail_x, 10.50, 10.92, 1.15 + .012, .48, .40, 1, towel_m))
    join(towel, 'bath2__decor__towel')

    zr = 10.55
    roll = [loft('bath2__decor__paper_flange', col, [ring_x(WALL_E - .001, zr - .06, .72, .025, 16), ring_x(WALL_E - .013, zr - .06, .72, .022, 16)], chrome, 'up', 'up'),
            tube('bath2__decor__paper_arm', col, [(WALL_E - .006, zr - .06, .72), (WALL_E - .07, zr - .06, .72), (WALL_E - .07, zr + .07, .72)], .005, chrome, 8),
            loft('bath2__decor__paper_roll', col, [ring_z(WALL_E - .07, zr - .045, .72, .048, 20), ring_z(WALL_E - .07, zr + .055, .72, .048, 20)], white_pl, 'up', 'up')]
    join(roll, 'bath2__decor__paper')

    # The fluorescent bar as a 0.48 x 0.04 m area light at the tube, tilted 30 deg down facing north (into the room).
    # M-021: replaces the 45 W point light that sat 14 cm off the wall and blew out the corner (decided in the vault).
    light = bpy.data.lights.new('bath2__light__0', 'AREA')
    light.shape = 'RECTANGLE'
    light.size, light.size_y = .48, .04
    light.energy = 25
    light.color = (1.0, .95, .88)
    lo = bpy.data.objects.new('bath2__light__0', light)
    lo.location = bl(bcx2, WALL_S - .09, 1.875)
    lo.rotation_euler = (math.radians(60), 0, 0)   # local -Z → (0, sin60, -cos60): north (Blender +Y), 30 deg down
    col.objects.link(lo)
    ctx.ceiling_light = False
