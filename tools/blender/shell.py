"""The apartment shell from tools/layout/apartment.json: per room floor, ceiling, painted or tiled wall faces with
window holes, skirting, door frames and lintels, windows with sills and radiators, the front door and the arch.
Door leaves go to the 'doors' collection as 'door__<id>' (the game shows a leaf when the door is closed).
Used by run.py (room previews) and bake.py (the full apartment)."""
import math
import bpy
from lib import LAYOUT, WALL_HEIGHT, bl, box, collection, hex_rgb, Parts, image_material, marble_tiles, mesh_object, pbr, room_at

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
         'bath2': dict(cols=4, rows=3)}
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
        return image_material(f'tiles_wall_{t["cols"]}x{t["rows"]}', marble_tiles(f'wall_tiles_{t["cols"]}x{t["rows"]}', **t), .18)
    accent = ACCENT.get((room, side))
    # The accent covers the whole TV wall plane, door stub and lintel included (Xer: blue over its full width),
    # but no other north-facing face (the pilaster stays white).
    if accent and abs(rect['z'] - accent[1]) < .005:
        return pbr(f'paint_{room}_accent', 'white_plaster_02', tint=hex_rgb(accent[0]), normal_strength=.3)
    return pbr(f'paint_{room}', 'white_plaster_02', tint=hex_rgb(PAINT.get(room, '#eeeeea')), normal_strength=.3)


COVERED = {}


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
            # Overlapping wall rects in the plan give coplanar duplicate faces, which shadow each other black
            # in Cycles: emit only the part of this run no earlier face on the same plane already covers.
            plane = (faxis, round(fval, 4), nx + nz, round(y0, 3), round(y1, 3))
            spans = [(lo, hi)]
            for (c0, c1) in COVERED.setdefault(plane, []):
                spans = [piece for (a, b) in spans for piece in ((a, min(b, c0)), (max(a, c1), b)) if piece[1] - piece[0] > 1e-4]
            COVERED[plane].append((lo, hi))
            for (s0, s1, h0, h1) in [q for (a, b) in spans for q in cut(a, b, y0, y1, holes)]:
                yield room, name, rect, quad(faxis, fval, aaxis, s0, s1, h0, h1, nx, nz)


def cut(lo, hi, y0, y1, holes):
    pieces = [(lo, hi, y0, y1)]
    for (h_lo, h_hi, sill, top) in holes:
        nxt = []
        for (a, b, c, e) in pieces:
            if h_hi <= a or h_lo >= b or top <= c or sill >= e:
                nxt.append((a, b, c, e)); continue
            if a < h_lo: nxt.append((a, h_lo, c, e))
            if h_hi < b: nxt.append((h_hi, b, c, e))
            m0, m1 = max(a, h_lo), min(b, h_hi)
            if c < sill: nxt.append((m0, m1, c, sill))
            if top < e: nxt.append((m0, m1, top, e))
        pieces = nxt
    return [p for p in pieces if p[1] - p[0] > 1e-4 and p[3] - p[2] > 1e-4]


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
            mesh_object(f'shell__{room}__{suffix}', cols[room], vs, fs, ms, fm)
        self.parts = {}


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
    root = collection('shell')
    cols = {r['id']: collection(f'shell__{r["id"]}', root) for r in LAYOUT['rooms']}
    doors_col = collection('doors')
    b = Builder()
    plaster_white = pbr('paint_ceiling', 'white_plaster_02', tint=hex_rgb('#f4f3ef'), normal_strength=.2)
    trim = pbr('trim_white', colour=hex_rgb('#f1efe9'), roughness=.45)
    veneer = pbr('door_oak', 'oak_veneer_01', normal_strength=.4)
    pvc = pbr('window_pvc', colour=hex_rgb('#f4f4f1'), roughness=.35)
    glass = pbr('window_glass', colour=(.85, .92, .95), roughness=.03, alpha=.12)
    radiator = pbr('radiator', colour=hex_rgb('#f2f1ec'), roughness=.4)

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
        if y0 > 0:  # underside of a lintel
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
            for verts in ([bl(x, z, s), bl(x + w, z, s), bl(x + w, z + d, s), bl(x, z + d, s)],
                          [bl(x, z + d, t), bl(x + w, z + d, t), bl(x + w, z, t), bl(x, z, t)]):
                b.add(room, verts, trim)
            if w < d:
                b.add(room, [bl(x, z, s), bl(x, z, t), bl(x + w, z, t), bl(x + w, z, s)], trim)
                b.add(room, [bl(x + w, z + d, s), bl(x + w, z + d, t), bl(x, z + d, t), bl(x, z + d, s)], trim)
            else:
                b.add(room, [bl(x, z + d, s), bl(x, z + d, t), bl(x, z, t), bl(x, z, s)], trim)
                b.add(room, [bl(x + w, z, s), bl(x + w, z, t), bl(x + w, z + d, t), bl(x + w, z + d, s)], trim)
    b.flush('walls', cols)

    # Floors and ceilings over each room area.
    for room in LAYOUT['rooms']:
        rid = room['id']
        if rid not in wanted: continue
        if rid in FLOOR:
            floor = pbr(f'floor_{FLOOR[rid]}', FLOOR[rid], normal_strength=.5)
        elif rid == 'kitchen':
            floor = image_material('floor_kitchen_stone', marble_tiles('floor_kitchen_stone', **KITCHEN_FLOOR), .35)
        else:
            floor = image_material('floor_grey_marble', marble_tiles('floor_grey_marble', **GREY_FLOOR), .3)
        for a in room['areas']:
            x, z, w, d = a['x'], a['z'], a['w'], a['d']
            b.add(rid, [bl(x, z + d, 0), bl(x + w, z + d, 0), bl(x + w, z, 0), bl(x, z, 0)], floor)
            b.add(rid, [bl(x, z, H), bl(x + w, z, H), bl(x + w, z + d, H), bl(x, z + d, H)], plaster_white)
    b.flush('floor', cols)

    # Skirting along painted walls (not in the tiled rooms).
    skirting = pbr('skirting', 'oak_veneer_01', tint=(.85, .78, .7), normal_strength=.2)
    for rect, y0, y1, wins in solids:
        if y0 > 0: continue
        for room, side, r, verts in side_faces(rect, 0, .07, []):
            if room not in wanted or room in TILED: continue
            off = {'W': (-.012, 0), 'E': (.012, 0), 'N': (0, -.012), 'S': (0, .012)}[side]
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
    leaf_mats = {'andrei': pbr('door_red', colour=hex_rgb('#8c2621'), roughness=.35)}
    frosted = pbr('door_frosted', colour=(.9, .93, .94), roughness=.25, alpha=.55)
    for door in list(LAYOUT['doors']) + [{'id': 'front', 'box': FRONT, 'glass': False}]:
        r = door['box']
        vertical = r['w'] < r['d']
        x, z, w, d = r['x'], r['z'], r['w'], r['d']
        sides = [room_at(x - .05, z + d / 2), room_at(x + w + .05, z + d / 2)] if vertical else \
                [room_at(x + w / 2, z - .05), room_at(x + w / 2, z + d + .05)]
        for k, room in enumerate(sides):
            if room not in wanted: continue
            col = cols[room]
            if vertical:
                fx = x - .015 if k == 0 else x + w
                box(f'shell__{room}__frame_{door["id"]}_a', col, fx, z - .07, .015, .07, 0, DOOR_TOP + .07, veneer)
                box(f'shell__{room}__frame_{door["id"]}_b', col, fx, z + d, .015, .07, 0, DOOR_TOP + .07, veneer)
                box(f'shell__{room}__frame_{door["id"]}_top', col, fx, z, .015, d, DOOR_TOP, .07, veneer)
            else:
                fz = z - .015 if k == 0 else z + d
                box(f'shell__{room}__frame_{door["id"]}_a', col, x - .07, fz, .07, .015, 0, DOOR_TOP + .07, veneer)
                box(f'shell__{room}__frame_{door["id"]}_b', col, x + w, fz, .07, .015, 0, DOOR_TOP + .07, veneer)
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
            if vertical:
                box(f'shell__{lining_room}__jamb_{door["id"]}_a', col, x, z, w, .015, 0, DOOR_TOP, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_b', col, x, z + d - .015, w, .015, 0, DOOR_TOP, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_head', col, x, z, w, d, DOOR_TOP - .001, .001, veneer)
            else:
                box(f'shell__{lining_room}__jamb_{door["id"]}_a', col, x, z, .015, d, 0, DOOR_TOP, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_b', col, x + w - .015, z, .015, d, 0, DOOR_TOP, veneer)
                box(f'shell__{lining_room}__jamb_{door["id"]}_head', col, x, z, w, d, DOOR_TOP - .001, .001, veneer)
        door_leaf(door, x, z, w, d, vertical, mat, frosted, doors_col)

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
        frame.box(a, a + sw, y0, y1, f + .004, h - f - .004, bevel=.007)
        frame.box(b - sw, b, y0, y1, f + .004, h - f - .004, bevel=.007)
        panes.append((a + sw, b - sw, f + .004 + sw, h - f - .004 - sw))
        hx = b - .03 if x1 < 0 else a + .03                                  # handle near the mullion
        frame.box(hx - .012, hx + .012, y1, y1 + .012, h / 2 - .04, h / 2 + .04, bevel=.004, mat=1)
        frame.box(hx - .008, hx + .008, y1 + .012, y1 + .03, h / 2 - .11, h / 2 + .005, bevel=.006, mat=1)
    nx, nz = normal
    v = Vector((nx, -nz, 0))                       # toward the room, Blender space
    theta = math.atan2(-v.x, v.y)
    m = Matrix.Translation(Vector((cx, -cz, sill))) @ Matrix.Rotation(theta, 4, 'Z')
    handle = pbr('window_handle', colour=(.93, .93, .92), roughness=.35)
    frame.build(f'{name}_frame', col, [pvc, handle], matrix=m)
    g = Parts()
    for x0, x1, z0, z1 in panes:
        g.box(x0 - .005, x1 + .005, .008, .014, z0 - .005, z1 + .005, bevel=0)
    g.build(f'{name}_glass', col, [glass], matrix=m)
    # Sill on the room side, from the wall face, slightly wider than the opening.
    sill_parts = Parts().box(-hw - .04, hw + .04, depth / 2 - .01, depth / 2 + .2, -.03, 0, bevel=.006, segments=2)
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
        rad.box(x - .012, x + .012, y0r + .02, y0r + .05, zlo + .02, zhi - .02, bevel=.004)
    rad.box(-rl / 2, rl / 2, y0r + .02, y0r + .05, zhi - .03, zhi, bevel=.004)       # top grille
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
    metal = pbr('door_metal', colour=(.62, .62, .6), roughness=.3, metallic=1.0)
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
            parts.box(.11, .13, s_ * t / 2 - .006, s_ * t / 2 + .006, .34, 1.86, bevel=.003)
            parts.box(width - .13, width - .11, s_ * t / 2 - .006, s_ * t / 2 + .006, .34, 1.86, bevel=.003)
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
    plate = pbr('switch_plate', colour=hex_rgb('#f3f2ee'), roughness=.35)
    rocker = pbr('switch_rocker', colour=hex_rgb('#e6e4df'), roughness=.3)
    for room in LAYOUT['rooms']:
        if rooms and room['id'] not in rooms: continue
        sx, sz = room['switch']['x'], room['switch']['z']
        # Put it on the nearest wall face.
        # The nearest wall face that faces into the switch's own room and runs past the switch.
        best = None
        for r in WALLS:
            for (nx, nz, fx, fz) in ((-1, 0, r['x'], None), (1, 0, r['x'] + r['w'], None), (0, -1, None, r['z']), (0, 1, None, r['z'] + r['d'])):
                if fx is not None and r['z'] + .04 <= sz <= r['z'] + r['d'] - .04:
                    d = abs(sx - fx)
                    front = room_at(fx + nx * .06, sz)
                elif fz is not None and r['x'] + .04 <= sx <= r['x'] + r['w'] - .04:
                    d = abs(sz - fz)
                    front = room_at(sx, fz + nz * .06)
                else:
                    continue
                if front == room['id'] and not inside_wall(*((fx + nx * .06, sz) if fx is not None else (sx, fz + nz * .06))) \
                        and (best is None or d < best[0]):
                    best = (d, nx, nz, fx, fz)
        _, nx, nz, fx, fz = best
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
