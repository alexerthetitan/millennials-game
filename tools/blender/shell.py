"""The apartment shell from tools/layout/apartment.json: per room floor, ceiling, painted or tiled wall faces with
window holes, skirting, door frames and lintels, windows with sills and radiators, the front door and the arch.
Door leaves go to the 'doors' collection as 'door__<id>' (the game shows a leaf when the door is closed).
Used by run.py (room previews) and bake.py (the full apartment)."""
import math
import bpy
from lib import LAYOUT, WALL_HEIGHT, bl, box, collection, hex_rgb, Parts, image_material, marble_tiles, mesh_object, pbr, room_at, world_uv

H = WALL_HEIGHT
DOOR_TOP = 2.08
WALLS = LAYOUT['walls']
FRONT = LAYOUT['frontDoor']

# Finishes from the room renders (Apartment/rooms/*/…-4-views.jpg).
PAINT = {
    'living': '#eeece6', 'hall': '#c9c1dd', 'sebi': '#efede8', 'andrei': '#c6bbb0', 'gaming': '#cfc8e3',
}
ACCENT = {  # (room, side) → (colour, plane): every face of that room on the plane, facing -z, is painted: the TV walls
    ('living', 'N'): ('#1f3d6e', 4.682), ('sebi', 'N'): ('#5b2c52', 4.894),
}
# Heating riser in the living room's south-east corner, in front of the pilaster (living-room photos).
RISERS = [('living', 11.375, 4.380)]  # clear of the pilaster skirting
# Tiled rooms: white marble-look wall tiles (bath ~25 x 33 cm, kitchen ~20 x 25 cm) and grey-veined floor tiles.
# Kitchen: small square white tiles with a faint grey cloud (kitchen photos); bathrooms: larger marble tiles.
TILED = {'kitchen': dict(cols=7, rows=7, vein=(.84, .84, .86), seed=3), 'bath': dict(cols=4, rows=3),
         'bath2': dict(cols=4, rows=3, base=(.84, .84, .845), grout=(.74, .74, .75))}  # M-021: bath 2 over-bright
GREY_FLOOR = dict(cols=3, rows=3, base=(.80, .80, .81), vein=(.36, .37, .40), grout=(.62, .62, .63), seed=11)
# The kitchen floor is a darker grey patterned stone tile (kitchen photos).
KITCHEN_FLOOR = dict(cols=3, rows=3, base=(.60, .61, .64), vein=(.24, .25, .28), grout=(.50, .50, .51), seed=23)
FLOOR = {'living': 'rectangular_parquet', 'sebi': 'rectangular_parquet', 'andrei': 'wood_floor',  # laminate planks
         'gaming': 'rectangular_parquet', 'hall': 'dark_wooden_planks'}


def same(a, b):
    return all(abs(a[k] - b[k]) < 1e-6 for k in ('x', 'z', 'w', 'd'))


def inside_wall(x, z):
    return any(r['x'] <= x <= r['x'] + r['w'] and r['z'] <= z <= r['z'] + r['d'] for r in WALLS if not same(r, FRONT))


def wall_material(room, side, rect):
    if room in TILED:
        t = TILED[room]
        key = f'{t["cols"]}x{t["rows"]}' + ('_' + room if 'base' in t else '')
        return image_material(f'tiles_wall_{key}', marble_tiles(f'wall_tiles_{key}', **t), .18)
    accent = ACCENT.get((room, side))
    # The accent covers the whole TV wall plane, door stub and lintel included (Xer: blue over its full width),
    # but no other north-facing face (the pilaster stays white).
    if accent and abs(rect['z'] - accent[1]) < .005:
        return pbr(f'paint_{room}_accent', 'white_plaster_02', tint=hex_rgb(accent[0]), normal_strength=.3)
    return pbr(f'paint_{room}', 'white_plaster_02', tint=hex_rgb(PAINT.get(room, '#eeeeea')), normal_strength=.3)


COVERED = {}
FLOOR_COVERED = []  # (x0, x1, z0, z1) of floor pieces already emitted


def side_faces(rect, y0, y1, holes):
    """Yield (room, side, rect, quad verts) for the four vertical faces of a solid, split where the room in front
    changes, minus window holes. holes: list of (axis_lo, axis_hi, sill, top) on this solid."""
    x, z, w, d = rect['x'], rect['z'], rect['w'], rect['d']
    sides = [  # name, fixed coordinate, along-axis range, normal (nx, nz)
        ('W', ('x', x), ('z', z, z + d), (-1, 0)), ('E', ('x', x + w), ('z', z, z + d), (1, 0)),
        ('N', ('z', z), ('x', x, x + w), (0, -1)), ('S', ('z', z + d), ('x', x, x + w), (0, 1)),
    ]
    for name, (faxis, fval), (aaxis, a0, a1), (nx, nz) in sides:
        step = .02
        n = max(1, round((a1 - a0) / step))
        runs, current, start = [], None, a0
        for i in range(n + 1):
            t = a0 + (a1 - a0) * min(i, n - .5 if i == n else i) / n if i < n else a1
            mid = a0 + (a1 - a0) * (i + .5) / n
            px, pz = (fval, mid) if faxis == 'x' else (mid, fval)
            px, pz = px + nx * .03, pz + nz * .03
            key = None if i == n or inside_wall(px, pz) else room_at(px, pz)
            edge = a0 + (a1 - a0) * i / n
            if key != current:
                if current is not None:
                    runs.append((current, start, edge))
                current, start = key, edge
        for room, lo, hi in runs:
            # Overlapping wall rects in the plan (and lintels over a wall face) give coplanar duplicate faces, which
            # shadow each other black in Cycles and z-fight in the game: emit only the part of this run that no
            # earlier face on the same plane already covers, in both directions (along the wall and in height).
            # Faces within 3 mm share a plane: the plan's rounded rects put the same wall face 1 mm apart (5.333 vs
            # 5.334), which is still z-fighting distance.
            plane = next((k for k in COVERED if k[0] == faxis and k[2] == nx + nz and abs(k[1] - fval) < .003),
                         (faxis, fval, nx + nz))
            pieces = [(lo, hi, y0, y1)]
            for c in COVERED.setdefault(plane, []):
                pieces = [q for p in pieces for q in subtract(p, c)]
            COVERED[plane].append((lo, hi, y0, y1))
            for (s0, s1, h0, h1) in [q for (a, b, c, e) in pieces for q in cut(a, b, c, e, holes)]:
                yield room, name, rect, quad(faxis, fval, aaxis, s0, s1, h0, h1, nx, nz)


def subtract(p, c):
    """Rectangle p minus rectangle c, both (lo, hi, y0, y1): up to four pieces."""
    a, b, y0, y1 = p
    c0, c1, d0, d1 = c
    if c1 <= a + 1e-4 or c0 >= b - 1e-4 or d1 <= y0 + 1e-4 or d0 >= y1 - 1e-4:
        return [p]
    out = []
    if a < c0: out.append((a, c0, y0, y1))
    if c1 < b: out.append((c1, b, y0, y1))
    m0, m1 = max(a, c0), min(b, c1)
    if y0 < d0: out.append((m0, m1, y0, d0))
    if d1 < y1: out.append((m0, m1, d1, y1))
    return [q for q in out if q[1] - q[0] > 1e-4 and q[3] - q[2] > 1e-4]


def cut(lo, hi, y0, y1, holes):
    """The wall piece minus window holes, cut on a grid through every hole edge, so neighbouring pieces always
    share whole edges (no T-junctions: weld() can then join the wall into one clean surface per side)."""
    xs = sorted({lo, hi, *[v for (h0, h1, _s, _t) in holes for v in (h0, h1) if lo < v < hi]})
    ys = sorted({y0, y1, *[v for (_h0, _h1, s_, t_) in holes for v in (s_, t_) if y0 < v < y1]})
    out = []
    for a, b in zip(xs, xs[1:]):
        for c, e in zip(ys, ys[1:]):
            mid_a, mid_y = (a + b) / 2, (c + e) / 2
            if any(h0 < mid_a < h1 and s_ < mid_y < t_ for (h0, h1, s_, t_) in holes):
                continue
            out.append((a, b, c, e))
    return [p for p in out if p[1] - p[0] > 1e-4 and p[3] - p[2] > 1e-4]


def quad(faxis, fval, aaxis, s0, s1, h0, h1, nx, nz):
    def P(a, h):
        x, z = (fval, a) if faxis == 'x' else (a, fval)
        return bl(x, z, h)
    v = [P(s0, h0), P(s1, h0), P(s1, h1), P(s0, h1)]
    # Wind so the face points along the outward normal (Blender Y is -z).
    nb = (nx, -nz)
    e1 = (v[1][0] - v[0][0], v[1][1] - v[0][1])
    cross_up = e1[0] * nb[1] - e1[1] * nb[0]
    return v if cross_up < 0 else list(reversed(v))


class Builder:
    def __init__(self):
        self.parts = {}  # room → (verts, faces, mats(list), face_mat_idx)

    def add(self, room, verts, mat):
        vs, fs, ms, fm = self.parts.setdefault(room, ([], [], [], []))
        if mat not in ms: ms.append(mat)
        base = len(vs)
        vs.extend(verts)
        fs.append(tuple(range(base, base + len(verts))))
        fm.append(ms.index(mat))

    def flush(self, suffix, cols):
        for room, (vs, fs, ms, fm) in self.parts.items():
            weld(mesh_object(f'shell__{room}__{suffix}', cols[room], vs, fs, ms, fm))
        self.parts = {}


def weld(ob):
    """M-021: one clean surface per wall side instead of loose 2 cm strips. Merge coincident vertices, split edges
    at T-junctions and drop duplicate faces. Connected, the quads of a wall plane unwrap as one lightmap island:
    no seams, no light/dark patches between strips. (No n-gon dissolve: its triangulation can overlap itself.)"""
    import bmesh
    from mathutils.geometry import intersect_point_line
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    # 1.5 mm: the plan's rounded rects leave wall corners up to 1 mm apart, a crack that showed as bright/dashed
    # hairlines down the corners (M-021 hunt A12-A14). Walls have no detail that small.
    TOL = 1.5e-3
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=TOL)
    for rounds in range(200):  # T-junctions: a vertex lying inside another face's boundary edge splits that edge
        split = False
        boundary = [e for e in bm.edges if e.is_boundary]
        verts = [v for v in bm.verts if v.is_boundary]
        for e in boundary:
            if not e.is_valid:
                continue
            a, b = e.verts[0].co, e.verts[1].co
            length = (b - a).length
            for v in verts:
                if v in e.verts or not v.is_valid:
                    continue
                p, t = intersect_point_line(v.co, a, b)
                if TOL < t * length < length - TOL and (p - v.co).length < TOL:
                    _e, nv = bmesh.utils.edge_split(e, e.verts[0], t)
                    bmesh.ops.pointmerge(bm, verts=[nv, v], merge_co=v.co)
                    split = True
                    break
        if not split:
            break
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=TOL)
    else:
        print(f'WELD WARNING {ob.name}: T-junctions left after 200 rounds')
    seen = {}
    bm.verts.index_update()
    for f in list(bm.faces):
        key = tuple(sorted(v.index for v in f.verts))
        if key in seen:
            bm.faces.remove(f)
        else:
            seen[key] = f
    bm.to_mesh(me)
    bm.free()
    me.update()
    world_uv(ob)


def windows_on(rect):
    out = []
    for win in LAYOUT['windows']:
        b = win['box']
        if b['x'] >= rect['x'] - 1e-6 and b['x'] + b['w'] <= rect['x'] + rect['w'] + 1e-6 and \
           b['z'] >= rect['z'] - 1e-6 and b['z'] + b['d'] <= rect['z'] + rect['d'] + 1e-6:
            out.append(win)
    return out


def build_shell(rooms=None):
    """Build the shell for the given room ids (default: all). Returns {room: collection}."""
    wanted = set(rooms or [r['id'] for r in LAYOUT['rooms']])
    COVERED.clear()
    FLOOR_COVERED.clear()
    root = collection('shell')
    cols = {r['id']: collection(f'shell__{r["id"]}', root) for r in LAYOUT['rooms']}
    doors_col = collection('doors')
    b = Builder()
    plaster_white = pbr('paint_ceiling', 'white_plaster_02', tint=hex_rgb('#e2e0da'), normal_strength=.2)
    trim = pbr('trim_white', colour=hex_rgb('#e4e2dc'), kind='painted', normal_strength=.4)
    veneer = pbr('door_oak', 'oak_veneer_01', normal_strength=.4)
    pvc = pbr('window_pvc', colour=hex_rgb('#e6e6e2'), kind='plastic_gloss', normal_strength=.5)
    glass = pbr('window_glass', colour=(.85, .92, .95), roughness=.03, alpha=.12)
    radiator = pbr('radiator', colour=hex_rgb('#e2e1dc'), kind='painted', normal_strength=.5)

    # Walls (full height) and lintels over doors and the balcony doorway (2.08 m → ceiling).
    solids = [(r, 0.0, H, windows_on(r)) for r in WALLS if not same(r, FRONT)]
    solids += [(d['box'], DOOR_TOP, H, []) for d in LAYOUT['doors']]
    solids += [(LAYOUT['balconyDoorway'], DOOR_TOP, H, []), (FRONT, DOOR_TOP, H, [])]
    for rect, y0, y1, wins in solids:
        holes = []
        for win in wins:
            wb = win['box']
            vertical = wb['w'] < wb['d']
            holes.append((wb['z'], wb['z'] + wb['d'], win['sill'], win['top']) if vertical
                         else (wb['x'], wb['x'] + wb['w'], win['sill'], win['top']))
        for room, side, r, verts in side_faces(rect, y0, y1, holes):
            if room in wanted:
                b.add(room, verts, wall_material(room, side, r))
        # Underside of a lintel; door openings get a wooden jamb head there instead (both drawn z-fought, M-021).
        if y0 > 0 and not any(same(rect, d['box']) for d in LAYOUT['doors']) and not same(rect, FRONT):
            room = room_at(rect['x'] + rect['w'] / 2 + .01, rect['z'] + rect['d'] / 2 + .01)
            if room in wanted:
                x, z, w, d = rect['x'], rect['z'], rect['w'], rect['d']
                b.add(room, [bl(x, z, y0), bl(x + w, z, y0), bl(x + w, z + d, y0), bl(x, z + d, y0)], trim)
        # Window reveals: the four faces of the hole through the wall.
        for win in wins:
            room = win['room']
            if room not in wanted: continue
            wb = win['box']
            x, z, w, d, s, t = wb['x'], wb['z'], wb['w'], wb['d'], win['sill'], win['top']
            # Sill reveal faces up, head reveal faces down (both were wound the other way, M-021 audit).
            for verts in ([bl(x, z + d, s), bl(x + w, z + d, s), bl(x + w, z, s), bl(x, z, s)],
                          [bl(x, z, t), bl(x + w, z, t), bl(x + w, z + d, t), bl(x, z + d, t)]):
                b.add(room, verts, trim)
            # Side reveals face into the opening (reversed from the M-019 winding, which faced into the wall).
            if w < d:
                b.add(room, [bl(x + w, z, s), bl(x + w, z, t), bl(x, z, t), bl(x, z, s)], trim)
                b.add(room, [bl(x, z + d, s), bl(x, z + d, t), bl(x + w, z + d, t), bl(x + w, z + d, s)], trim)
            else:
                b.add(room, [bl(x, z, s), bl(x, z, t), bl(x, z + d, t), bl(x, z + d, s)], trim)
                b.add(room, [bl(x + w, z + d, s), bl(x + w, z + d, t), bl(x + w, z, t), bl(x + w, z, s)], trim)
    b.flush('walls', cols)

    # Floors and ceilings over each room area.
    floor_mats = {}
    for room in LAYOUT['rooms']:
        rid = room['id']
        if rid not in wanted: continue
        if rid in FLOOR:
            floor = pbr(f'floor_{FLOOR[rid]}', FLOOR[rid], normal_strength=.5)
        elif rid == 'kitchen':
            floor = image_material('floor_kitchen_stone', marble_tiles('floor_kitchen_stone', **KITCHEN_FLOOR), .35)
        else:
            floor = image_material('floor_grey_marble', marble_tiles('floor_grey_marble', **GREY_FLOOR), .3)
        floor_mats[rid] = floor
        for a in room['areas']:
            # Room areas overlap a little at thresholds: each floor/ceiling piece skips what an earlier one covers.
            pieces = [(a['x'], a['x'] + a['w'], a['z'], a['z'] + a['d'])]
            for c in FLOOR_COVERED:
                pieces = [q for p in pieces for q in subtract(p, c)]
            FLOOR_COVERED.append((a['x'], a['x'] + a['w'], a['z'], a['z'] + a['d']))
            for x0, x1, z0, z1 in pieces:
                if x1 - x0 < 1e-4 or z1 - z0 < 1e-4: continue
                b.add(rid, [bl(x0, z1, 0), bl(x1, z1, 0), bl(x1, z0, 0), bl(x0, z0, 0)], floor)
                b.add(rid, [bl(x0, z0, H), bl(x1, z0, H), bl(x1, z1, H), bl(x0, z1, H)], plaster_white)
    # Thresholds: the floor (and the soffit) under each door opening and the balcony doorway is inside the wall's plan
    # rect, so no room area covers it and the background showed through as a bright line (M-021 hunt A22).
    openings = [d['box'] for d in LAYOUT['doors']] + [LAYOUT['balconyDoorway'], FRONT]
    for r in openings:
        vertical = r['w'] < r['d']
        x, z, w, d = r['x'], r['z'], r['w'], r['d']
        room = room_at(x - .05, z + d / 2) if vertical else room_at(x + w / 2, z - .05)
        if room not in wanted or room not in floor_mats:
            room = room_at(x + w + .05, z + d / 2) if vertical else room_at(x + w / 2, z + d + .05)
        if room not in wanted or room not in floor_mats: continue
        pieces = [(x, x + w, z, z + d)]
        for c in FLOOR_COVERED:
            pieces = [q for p_ in pieces for q in subtract(p_, c)]
        FLOOR_COVERED.append((x, x + w, z, z + d))
        for x0, x1, z0, z1 in pieces:
            b.add(room, [bl(x0, z1, 0), bl(x1, z1, 0), bl(x1, z0, 0), bl(x0, z0, 0)], floor_mats[room])
    b.flush('floor', cols)

    # Skirting along painted walls (not in the tiled rooms).
    skirting = pbr('skirting', 'oak_veneer_01', tint=(.85, .78, .7), normal_strength=.2)
    COVERED.clear()  # the skirting dedupes against itself only: the walls' entries on the same planes removed it all
    for rect, y0, y1, wins in solids:
        if y0 > 0: continue
        for room, side, r, verts in side_faces(rect, 0, .07, []):
            if room not in wanted or room in TILED: continue
            off = {'W': (-.012, 0), 'E': (.012, 0), 'N': (0, -.012), 'S': (0, .012)}[side]
            # N/S runs stand 3 mm taller: at inner corners the two runs' 12 mm top strips overlap in one plane.
            lift = .003 if side in 'NS' else 0
            verts = [(v[0], v[1], v[2] + lift if v[2] > .05 else v[2]) for v in verts]
            moved = [(v[0] + off[0], v[1] - off[1], v[2]) for v in verts]
            b.add(room, moved, skirting)
            top = [moved[3], moved[2], verts[2], verts[3]] if moved[2][2] > .05 else None
            if top: b.add(room, top, skirting)
    b.flush('skirting', cols)

    # Windows: white PVC units (outer frame, mullion, two sashes with handles, glass), inner sill, panel radiator.
    for i, win in enumerate(LAYOUT['windows']):
        room = win['room']
        if room not in wanted: continue
        wb = win['box']
        vertical = wb['w'] < wb['d']
        span = wb['d'] if vertical else wb['w']
        depth = wb['w'] if vertical else wb['d']
        cx, cz = wb['x'] + wb['w'] / 2, wb['z'] + wb['d'] / 2
        if vertical:
            inward = 1 if room_at(wb['x'] + wb['w'] + .1, cz) == room else -1
            normal = (inward, 0)
        else:
            inward = 1 if room_at(cx, wb['z'] + wb['d'] + .1) == room else -1
            normal = (0, inward)
        window_unit(f'shell__{room}__window{i}', cols[room], cx, cz, span, depth, win['sill'], win['top'], normal,
                    pvc, glass, trim, radiator)

    for room, x, z in RISERS:
        if room not in wanted: continue
        pipe = Parts()
        pipe.cyl((x, -z, H / 2), .017, H, segments=20)  # Blender coordinates (x, -z, y)
        for y in (.4, 1.3, 2.2):  # wall clips
            pipe.cyl((x, -z, y), .024, .03, segments=20)
        pipe.build(f'shell__{room}__riser', cols[room], [radiator])

    switches(wanted)

    # Door frames (architraves both sides) and leaves.
    leaf_mats = {'andrei': pbr('door_red', colour=hex_rgb('#8c2621'), kind='painted', normal_strength=.4)}
    frosted = pbr('door_frosted', colour=(.86, .9, .91), kind='glass', alpha=.55)
    for door in list(LAYOUT['doors']) + [{'id': 'front', 'box': FRONT, 'glass': False}]:
        r = dict(door['box'])
        vertical = r['w'] < r['d']
        # The walls beside an opening can be a plan pixel thicker than the door box: frames and linings follow the
        # wall faces, or the architrave sits inside the wall and z-fights with it (M-021 audit).
        if vertical:
            beside = [q for q in WALLS if abs(q['z'] + q['d'] - r['z']) < .02 or abs(q['z'] - (r['z'] + r['d'])) < .02]
            beside = [q for q in beside if q['x'] < r['x'] + r['w'] and q['x'] + q['w'] > r['x'] and not same(q, FRONT)]
            if beside:
                x0, x1 = min(q['x'] for q in beside), max(q['x'] + q['w'] for q in beside)
                r['x'], r['w'] = min(r['x'], x0), max(r['x'] + r['w'], x1) - min(r['x'], x0)
        else:
            beside = [q for q in WALLS if abs(q['x'] + q['w'] - r['x']) < .02 or abs(q['x'] - (r['x'] + r['w'])) < .02]
            beside = [q for q in beside if q['z'] < r['z'] + r['d'] and q['z'] + q['d'] > r['z'] and not same(q, FRONT)]
            if beside:
                z0, z1 = min(q['z'] for q in beside), max(q['z'] + q['d'] for q in beside)
                r['z'], r['d'] = min(r['z'], z0), max(r['z'] + r['d'], z1) - min(r['z'], z0)
        x, z, w, d = r['x'], r['z'], r['w'], r['d']
        sides = [room_at(x - .05, z + d / 2), room_at(x + w + .05, z + d / 2)] if vertical else \
                [room_at(x + w / 2, z - .05), room_at(x + w / 2, z + d + .05)]
        for k, room in enumerate(sides):
            if room not in wanted: continue
            col = cols[room]
            def width(at):
                # Architrave width, narrowed where a perpendicular wall is closer than 7 cm (it ran into it).
                wa = .07
                while wa > 0 and any(inside_wall(*at(t)) for t in (wa - .002, wa / 2)): wa -= .005
                return wa
            if vertical:
                fx = x - .016 if k == 0 else x + w + .001
                wa = width(lambda t: (fx + .008, z - t))
                wb = width(lambda t: (fx + .008, z + d + t))
                if wa > .01: box(f'shell__{room}__frame_{door["id"]}_a', col, fx, z - wa, .015, wa, 0, DOOR_TOP + .07, veneer)
                if wb > .01: box(f'shell__{room}__frame_{door["id"]}_b', col, fx, z + d, .015, wb, 0, DOOR_TOP + .07, veneer)
                box(f'shell__{room}__frame_{door["id"]}_top', col, fx, z, .015, d, DOOR_TOP, .07, veneer)
            else:
                fz = z - .016 if k == 0 else z + d + .001
                wa = width(lambda t: (x - t, fz + .008))
                wb = width(lambda t: (x + w + t, fz + .008))
                if wa > .01: box(f'shell__{room}__frame_{door["id"]}_a', col, x - wa, fz, wa, .015, 0, DOOR_TOP + .07, veneer)
                if wb > .01: box(f'shell__{room}__frame_{door["id"]}_b', col, x + w, fz, wb, .015, 0, DOOR_TOP + .07, veneer)
                box(f'shell__{room}__frame_{door["id"]}_top', col, x, fz, w, .015, DOOR_TOP, .07, veneer)
        if door['id'] == 'front':
            mat = pbr('door_front', 'walnut_veneer', normal_strength=.4)
        else:
            mat = leaf_mats.get(door['id'], veneer)
        thick = .04
        # Jamb linings across the wall thickness, so the reveal of the opening is wood, not bare plaster.
        lining_room = next((r for r in sides if r in wanted), None)
        if lining_room:
            col = cols[lining_room]
            # 4 mm inside both wall faces, the head between the side linings and under DOOR_TOP: no lining face is
            # coplanar with a wall face or with another lining (the M-021 audit found them z-fighting).
            e = .004
            # Side linings stop where the head starts; the head runs the full wall depth (its 1 mm edge faces sit in
            # the opening, under the lintel face, so nothing is coplanar) — an inset head left a 4 mm slit open to the
            # lintel's inside along both wall faces (M-021 review).
            t0 = DOOR_TOP - .002
            if vertical:
                box(f'shell__{lining_room}__jamb_{door["id"]}_a', col, x + e, z, w - 2 * e, .015, 0, t0, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_b', col, x + e, z + d - .015, w - 2 * e, .015, 0, t0, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_head', col, x, z + .015, w, d - .03, t0, .002, veneer)
            else:
                box(f'shell__{lining_room}__jamb_{door["id"]}_a', col, x, z + e, .015, d - 2 * e, 0, t0, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_b', col, x + w - .015, z + e, .015, d - 2 * e, 0, t0, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_head', col, x + .015, z, w - .03, d, t0, .002, veneer)
        b0 = door['box']  # the leaf follows the plan's door box, not the widened frame box
        door_leaf(door, b0['x'], b0['z'], b0['w'], b0['d'], vertical, mat, frosted, doors_col)

    # The arch between the entrance hall and the interior hall: a header over the opening at the dividing wall.
    if 'hall' in wanted:
        arch = pbr('paint_hall', 'white_plaster_02', tint=hex_rgb(PAINT['hall']), normal_strength=.3)
        top = next(r for r in WALLS if abs(r['x'] - (511 - 73) / 66) < .01 and r['d'] > 3)
        arch_header(cols['hall'], top['x'], top['w'], (389 - 73) / 66, top['z'], arch)
    return cols


def window_unit(name, col, cx, cz, span, depth, sill, top, normal, pvc, glass, trim, radiator):
    """One window as in the photos: bevelled white PVC frame in the middle of the wall, a mullion, two sashes
    (slightly proud, with lever handles), glass; a bevelled sill on the room side and a ribbed panel radiator
    under it. Local frame: X along the wall, Y toward the room, Z up; origin at the window centre."""
    import math
    from mathutils import Matrix, Vector
    h = top - sill
    hw = span / 2
    f, fd = .065, .07          # outer frame profile width / depth
    frame = Parts()
    frame.box(-hw, hw, -fd / 2, fd / 2, 0, f, bevel=.006)
    frame.box(-hw, hw, -fd / 2, fd / 2, h - f, h, bevel=.006)
    frame.box(-hw, -hw + f, -fd / 2, fd / 2, f, h - f, bevel=.006)
    frame.box(hw - f, hw, -fd / 2, fd / 2, f, h - f, bevel=.006)
    frame.box(-.04, .04, -fd / 2, fd / 2, f, h - f, bevel=.006)              # mullion
    sw = .055                                                                # sash profile
    panes = []
    for x0, x1 in ((-hw + f, -.04), (.04, hw - f)):
        a, b = x0 + .004, x1 - .004
        y0, y1 = -.01, fd / 2 + .012
        frame.box(a, b, y0, y1, f + .004, f + .004 + sw, bevel=.007)
        frame.box(a, b, y0, y1, h - f - .004 - sw, h - f - .004, bevel=.007)
        # Stiles between the rails, not over them: overlapping boxes put coplanar faces in one mesh (M-021 audit).
        frame.box(a, a + sw, y0, y1, f + .004 + sw, h - f - .004 - sw, bevel=.007)
        frame.box(b - sw, b, y0, y1, f + .004 + sw, h - f - .004 - sw, bevel=.007)
        panes.append((a + sw, b - sw, f + .004 + sw, h - f - .004 - sw))
        hx = b - .03 if x1 < 0 else a + .03                                  # handle near the mullion
        frame.box(hx - .012, hx + .012, y1, y1 + .012, h / 2 - .04, h / 2 + .04, bevel=.004, mat=1)
        frame.box(hx - .008, hx + .008, y1 + .012, y1 + .03, h / 2 - .11, h / 2 + .005, bevel=.006, mat=1)
    nx, nz = normal
    v = Vector((nx, -nz, 0))                       # toward the room, Blender space
    theta = math.atan2(-v.x, v.y)
    m = Matrix.Translation(Vector((cx, -cz, sill))) @ Matrix.Rotation(theta, 4, 'Z')
    handle = pbr('window_handle', colour=(.88, .88, .87), kind='plastic_gloss', normal_strength=.5)
    frame.build(f'{name}_frame', col, [pvc, handle], matrix=m)
    g = Parts()
    for x0, x1, z0, z1 in panes:
        g.box(x0 - .005, x1 + .005, .008, .014, z0 - .005, z1 + .005, bevel=0)
    g.build(f'{name}_glass', col, [glass], matrix=m)
    # Sill on the room side, from the wall face, slightly wider than the opening.
    # It starts 1 mm in front of the wall face: it overlapped the sill reveal by 1 cm, coplanar (M-021 audit).
    sill_parts = Parts().box(-hw - .04, hw + .04, depth / 2 + .001, depth / 2 + .2, -.03, 0, bevel=.006, segments=2)
    sill_parts.build(f'{name}_sill', col, [trim], matrix=m)
    # Panel radiator: back plate, front plate with vertical ribs, brackets, valve.
    rad = Parts()
    rl, y0r = span * .8, depth / 2 + .04
    zlo, zhi = .12 - sill, .67 - sill
    rad.box(-rl / 2, rl / 2, y0r, y0r + .02, zlo, zhi, bevel=.006)
    rad.box(-rl / 2, rl / 2, y0r + .05, y0r + .07, zlo, zhi, bevel=.006)
    n = max(4, int(rl / .05))
    for k in range(n):
        x = -rl / 2 + (k + .5) * rl / n
        rad.box(x - .012, x + .012, y0r + .021, y0r + .049, zlo + .02, zhi - .031, bevel=.004)
    rad.box(-rl / 2, rl / 2, y0r + .021, y0r + .049, zhi - .03, zhi - .003, bevel=.004)  # top grille, inside the plates
    for x in (-rl / 2 + .1, rl / 2 - .1):
        rad.box(x - .015, x + .015, depth / 2, y0r, zhi - .12, zhi - .06, bevel=.003)  # brackets
    rad.cyl((rl / 2 + .03, y0r + .035, zlo + .05), .014, .07, axis='z', segments=14, mat=0)  # valve
    rad.build(f'{name}_radiator', col, [radiator], matrix=m)


def arch_header(col, x, w, z0, z1, mat, spring=2.0, rise=.32, n=24):
    """The round plaster arch between the halls (hallway-4-views.jpg): a segmental arc from the spring line up to
    spring + rise at the middle, filled up to the ceiling, across the wall thickness, with a curved soffit."""
    import math
    span = z1 - z0
    radius = (span * span / 4 + rise * rise) / (2 * rise)
    centre = spring + rise - radius
    zs = [z0 + span * i / n for i in range(n + 1)]
    ys = [centre + math.sqrt(max(0.0, radius * radius - (zz - (z0 + z1) / 2) ** 2)) for zz in zs]
    ys[0] = ys[-1] = spring
    H = WALL_HEIGHT
    verts, faces = [], []
    for xx in (x, x + w):
        for zz, yy in zip(zs, ys):
            verts += [(xx, -zz, yy), (xx, -zz, H)]
    m = 2 * (n + 1)
    for i in range(n):
        a, b = 2 * i, 2 * (i + 1)
        faces.append((a, b, b + 1, a + 1))              # west face column
        faces.append((m + a, m + a + 1, m + b + 1, m + b))  # east face column
        faces.append((a, m + a, m + b, b))              # soffit
        faces.append((a + 1, b + 1, m + b + 1, m + a + 1))  # top (hidden by the ceiling; closed for the bake)
    faces.append((0, 1, m + 1, m))                      # spring ends against the walls
    faces.append((2 * n, m + 2 * n, m + 2 * n + 1, 2 * n + 1))
    ob = mesh_object('shell__hall__arch', col, verts, faces, [mat])
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])   # closed solid: all faces point outward
    bm.to_mesh(ob.data)
    bm.free()


def door_leaf(door, x, z, w, d, vertical, mat, frosted, col):
    """A real door leaf: flush bevelled slab (or a glazed frame for the living door), lever handles with roses on
    both faces, three hinges; the front door adds a lock cylinder and a peephole. The object origin sits on the
    hinge line ('a' end of the opening), with open_kind='hinge' so it can swing later (M-019 inventory [open])."""
    import math
    from mathutils import Matrix, Vector
    width = (w if not vertical else d) - .01
    t, top = .04, DOOR_TOP - .015
    metal = pbr('door_metal', colour=(.62, .62, .6), kind='metal_brushed', metallic=1.0)
    parts = Parts()
    glass = door.get('glass')
    if glass:
        # Stiles and rails around the frosted pane.
        parts.box(0, .11, -t / 2, t / 2, .005, top, bevel=.004)
        parts.box(width - .11, width, -t / 2, t / 2, .005, top, bevel=.004)
        parts.box(.11, width - .11, -t / 2, t / 2, .005, .34, bevel=.004)
        parts.box(.11, width - .11, -t / 2, t / 2, 1.86, top, bevel=.004)
        for s_ in (-1, 1):   # glazing beads
            parts.box(.11, width - .11, s_ * t / 2 - .006, s_ * t / 2 + .006, .335, .355, bevel=.003)
            parts.box(.11, width - .11, s_ * t / 2 - .006, s_ * t / 2 + .006, 1.845, 1.865, bevel=.003)
            # Side beads between the top and bottom beads (they overlapped them, coplanar, M-021 audit).
            parts.box(.11, .13, s_ * t / 2 - .006, s_ * t / 2 + .006, .355, 1.845, bevel=.003)
            parts.box(width - .13, width - .11, s_ * t / 2 - .006, s_ * t / 2 + .006, .355, 1.845, bevel=.003)
    else:
        # Flush slab like the photos (hallway-4-views.jpg), rounded edges.
        parts.box(0, width, -t / 2, t / 2, .005, top, bevel=.006, segments=3)
    hy = 1.02
    for s_ in (-1, 1):   # rose + lever on both faces
        parts.cyl((width - .07, s_ * (t / 2 + .006), hy), .026, .012, axis='y', segments=20, mat=1)
        parts.cyl((width - .07, s_ * (t / 2 + .03), hy), .009, .05, axis='y', segments=12, mat=1)
        parts.box(width - .2, width - .07, s_ * (t / 2 + .05) - .008, s_ * (t / 2 + .05) + .008, hy - .01, hy + .01,
                  bevel=.006, segments=3, mat=1)
        parts.cyl((width - .07, s_ * (t / 2 + .004), hy - .14), .017, .008, axis='y', segments=16, mat=1)  # key rose
    for hz in (.25, 1.05, 1.85):   # hinges on the 'a' edge
        parts.cyl((0, 0, hz), .009, .12, axis='z', segments=12, mat=1)
    if door['id'] == 'front':
        parts.cyl((width - .07, -(t / 2 + .012), hy - .14), .016, .03, axis='y', segments=16, mat=1)   # lock cylinder
        parts.cyl((width / 2, 0, 1.55), .012, t + .012, axis='y', segments=16, mat=1)                  # peephole
        parts.box(width / 2 - .06, width / 2 + .06, -t / 2 - .004, -t / 2, 1.3, 1.36, bevel=.002, mat=1)  # number plate
    # Local X runs along the opening from the hinge; Y across it.
    if vertical:   # along game +z = Blender -Y
        m = Matrix.Translation(Vector((x + w / 2, -(z + .005), 0))) @ Matrix.Rotation(-math.pi / 2, 4, 'Z')
    else:
        m = Matrix.Translation(Vector((x + .005, -(z + d / 2), 0)))
    leaf = parts.build(f'door__{door["id"]}', col, [mat, metal], matrix=m)
    leaf['door'] = door['id']
    leaf['open_kind'], leaf['open_axis'], leaf['open_max'] = 'hinge', 'z', 95.0
    if glass:
        pane = Parts().box(.12, width - .12, -.004, .004, .345, 1.855, bevel=.001).build(
            f'door__{door["id"]}__glass', col, [frosted], matrix=m)
        pane.parent = leaf
        pane.matrix_parent_inverse = leaf.matrix_world.inverted()
        pane['door'] = door['id']
    return leaf


def switches(rooms=None):
    """Each room's light switch: a white plate with a rocker at 1.15-1.30 m (same box as the game's target)."""
    plate = pbr('switch_plate', colour=hex_rgb('#e6e5e0'), kind='plastic_gloss', normal_strength=.4)
    rocker = pbr('switch_rocker', colour=hex_rgb('#dcdad4'), kind='plastic_gloss', normal_strength=.4)
    for room in LAYOUT['rooms']:
        if rooms and room['id'] not in rooms: continue
        sx, sz = room['switch']['x'], room['switch']['z']
        # The nearest wall face that faces into the switch's own room. The plate is clamped onto the face, so a point
        # up to 10 cm past a face's end still counts (the living switch point sits 1.5 cm into its door opening and the
        # plate used to go onto the west wall, 1.07 m away, M-021); the room test runs at the clamped spot.
        best = None
        for r in WALLS:
            for (nx, nz, fx, fz) in ((-1, 0, r['x'], None), (1, 0, r['x'] + r['w'], None), (0, -1, None, r['z']), (0, 1, None, r['z'] + r['d'])):
                if (r['d'] if fx is not None else r['w']) < .15: continue  # a wall end / door reveal
                if fx is not None:
                    if not r['z'] - .1 <= sz <= r['z'] + r['d'] + .1: continue
                    px, pz = fx, min(max(sz, r['z'] + .045), r['z'] + r['d'] - .045)
                else:
                    if not r['x'] - .1 <= sx <= r['x'] + r['w'] + .1: continue
                    px, pz = min(max(sx, r['x'] + .045), r['x'] + r['w'] - .045), fz
                d = math.hypot(px - sx, pz - sz)
                ax, az = px + nx * .02, pz + nz * .02
                if room_at(ax, az) == room['id'] and not inside_wall(ax, az) and (best is None or d < best[0]):
                    best = (d, nx, nz, fx, fz, px, pz)
        _, nx, nz, fx, fz, px, pz = best
        if fx is not None: sz = pz
        else: sx = px
        # Keep the plate clear of a door architrave (7 cm wide, it ran into three of them, M-021 audit): slide it along
        # the wall past the architrave (living 10 cm, the rest ≤ 4 cm; the USE reach is 1.25 m).
        for door in LAYOUT['doors']:
            r = door['box']
            if fx is not None and r['w'] < r['d'] and (abs(r['x'] - fx) < .2 or abs(r['x'] + r['w'] - fx) < .2):
                lo, hi = r['z'] - .075, r['z'] + r['d'] + .075
                if lo < sz + .04 and sz - .04 < hi:
                    sz = hi + .042 if sz > r['z'] + r['d'] / 2 else lo - .042
            if fz is not None and r['w'] >= r['d'] and (abs(r['z'] - fz) < .2 or abs(r['z'] + r['d'] - fz) < .2):
                lo, hi = r['x'] - .075, r['x'] + r['w'] + .075
                if lo < sx + .04 and sx - .04 < hi:
                    sx = hi + .042 if sx > r['x'] + r['w'] / 2 else lo - .042
        col = collection(f'shell__{room["id"]}')
        if fx is not None:
            x0 = fx if nx > 0 else fx - .012
            box(f'shell__{room["id"]}__switch', col, x0, sz - .04, .012, .08, 1.16, .08, plate)
            box(f'shell__{room["id"]}__switch_rocker', col, x0 + (.012 if nx > 0 else -.006), sz - .022, .006, .044, 1.178, .044, rocker)
        else:
            z0 = fz if nz > 0 else fz - .012
            box(f'shell__{room["id"]}__switch', col, sx - .04, z0, .08, .012, 1.16, .08, plate)
            box(f'shell__{room["id"]}__switch_rocker', col, sx - .022, z0 + (.012 if nz > 0 else -.006), .044, .006, 1.178, .044, rocker)


def ceiling_lights(rooms=None, power=60.0):
    """Default ceiling point light per room area centre (bake.py keeps them unless the room has its own)."""
    col = collection('lights')
    out = []
    for room in LAYOUT['rooms']:
        if rooms and room['id'] not in rooms: continue
        for k, a in enumerate(room['areas']):
            data = bpy.data.lights.new(f'{room["id"]}__light__ceiling{k}', 'POINT')
            data.energy = power
            data.color = (1.0, .9, .78)
            data.shadow_soft_size = .15
            ob = bpy.data.objects.new(data.name, data)
            ob.location = bl(a['x'] + a['w'] / 2, a['z'] + a['d'] / 2, H - .25)
            ob['room'] = room['id']
            col.objects.link(ob)
            out.append(ob)
    return out
