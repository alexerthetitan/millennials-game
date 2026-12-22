"""M-030 step 10: the 25 bag items (M-054: six finds of the floors, no sweater), modelled from scratch (low-poly, flat Principled materials).

Run:  B=/Volumes/Blender/Blender.app/Contents/MacOS/Blender
      $B -b --factory-startup -P tools/items/build.py [-- --no-render]
Writes shared/items/items.glb, tools/items/preview/<id>.png (256 px) + sheet.png (5 x 5), and
logs/m030/items/stats.json. All dimensions below are in centimetres; Item.finish() scales to metres.
Blender axes: X right, -Y front (= glTF +Z after export_yup), Z up.
"""
import bpy, bmesh, math, os, sys, json
from mathutils import Matrix, Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'shared', 'items', 'items.glb')
PREV = os.path.join(HERE, 'preview')
LOGS = os.path.join(ROOT, 'logs', 'm030', 'items')
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ONLY = [a for a in ARGS if not a.startswith('--')]

# ---------------------------------------------------------------- materials (warm, slightly muted)
PALETTE = {
    'paper':     ((0.90, 0.87, 0.80), 0.55, 0.0),
    'cover':     ((0.70, 0.47, 0.32), 0.25, 0.0),
    'ink':       ((0.07, 0.06, 0.06), 0.40, 0.0),
    'red':       ((0.68, 0.17, 0.14), 0.55, 0.0),
    'denim':     ((0.19, 0.29, 0.45), 0.90, 0.0),
    'tshirt':    ((0.86, 0.62, 0.24), 0.90, 0.0),
    'thread':    ((0.85, 0.52, 0.20), 0.70, 0.0),
    'plastic_k': ((0.10, 0.10, 0.11), 0.45, 0.0),
    'rubber':    ((0.40, 0.40, 0.42), 0.75, 0.0),
    'porcelain': ((0.93, 0.91, 0.86), 0.18, 0.0),
    'brass':     ((0.86, 0.66, 0.32), 0.35, 0.6),
    'strap':     ((0.16, 0.17, 0.19), 0.90, 0.0),
    'housing':   ((0.88, 0.64, 0.17), 0.45, 0.0),
    'lens':      ((0.98, 0.95, 0.80), 0.08, 0.0),
    'pink':      ((0.93, 0.42, 0.66), 0.30, 0.0),
    'lilac':     ((0.62, 0.42, 0.86), 0.45, 0.0),
    'gold':      ((0.96, 0.76, 0.28), 0.30, 0.4),
    'jam':       ((0.55, 0.05, 0.10), 0.10, 0.0),
    'spraycan':  ((0.16, 0.50, 0.28), 0.35, 0.2),
    'mug':       ((0.74, 0.37, 0.25), 0.30, 0.0),
    'tea':       ((0.36, 0.17, 0.06), 0.08, 0.0),
    'wood':      ((0.76, 0.57, 0.37), 0.80, 0.0),
    'wood_dk':   ((0.52, 0.35, 0.20), 0.85, 0.0),
    'cardboard': ((0.66, 0.50, 0.32), 0.90, 0.0),
    'steel':     ((0.74, 0.74, 0.76), 0.35, 0.6),
    'steel_dk':  ((0.20, 0.20, 0.21), 0.50, 0.3),
    'grip':      ((0.55, 0.14, 0.12), 0.70, 0.0),
    'bucket':    ((0.24, 0.45, 0.56), 0.45, 0.0),
    'cloth':     ((0.88, 0.71, 0.27), 1.00, 0.0),
    'cloth_dk':  ((0.70, 0.50, 0.15), 1.00, 0.0),
    'tape':      ((0.58, 0.59, 0.60), 0.45, 0.3),
    'silver':    ((0.82, 0.82, 0.82), 0.30, 0.7),
    'silver_dk': ((0.55, 0.55, 0.56), 0.45, 0.6),
    'mint':      ((0.34, 0.60, 0.45), 0.50, 0.0),
    'white':     ((0.93, 0.93, 0.90), 0.50, 0.0),
    'sock':      ((0.60, 0.60, 0.62), 1.00, 0.0),
    'oil':       ((0.83, 0.55, 0.10), 0.06, 0.0),
    'label':     ((0.95, 0.80, 0.26), 0.50, 0.0),
    'maroon':    ((0.45, 0.12, 0.10), 0.50, 0.0),
    'orange':    ((0.86, 0.42, 0.18), 0.45, 0.0),
}
MATS = {}
BG = 0.84  # preview background (display value)


def material(name):
    if name in MATS:
        return MATS[name]
    col, rough, metal = PALETTE[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*col, 1.0)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    m.diffuse_color = (*col, 1.0)
    m.use_backface_culling = True   # glTF doubleSided = false
    MATS[name] = m
    return m


# ---------------------------------------------------------------- geometry primitives -> (verts, faces[, tags])
def M(loc=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1)):
    return (Matrix.Translation(Vector(loc)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
            @ Matrix.Diagonal((*sc, 1.0)))


def from_bm(bm):
    bm.verts.index_update()
    return [tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]


def rbox(sx, sy, sz, r=0.0, seg=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if r > 0:
        bmesh.ops.bevel(bm, geom=list(bm.verts) + list(bm.edges), offset=r, offset_type='OFFSET', segments=seg,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    g = from_bm(bm)
    bm.free()
    return g


def lathe(prof, segs=24, closed=False, flutes=0):
    """prof: [(r, z[, flute_amp])] bottom to top around Z. r = 0 collapses to a pole. tags = profile segment."""
    V, rings = [], []
    for p in prof:
        r, z = p[0], p[1]
        amp = p[2] if len(p) > 2 else 0.0
        if r < 1e-6:
            rings.append([len(V)]); V.append((0.0, 0.0, z))
            continue
        ring = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            rr = r * (1 + amp * math.cos(flutes * a)) if amp else r
            ring.append(len(V)); V.append((rr * math.cos(a), rr * math.sin(a), z))
        rings.append(ring)
    F, T = [], []
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for k, (A, B) in enumerate(pairs):
        if len(A) == 1 and len(B) == 1:
            continue
        for i in range(segs):
            j = (i + 1) % segs
            if len(A) == 1:
                F.append((A[0], B[j], B[i]))
            elif len(B) == 1:
                F.append((A[i], A[j], B[0]))
            else:
                F.append((A[i], A[j], B[j], B[i]))
            T.append(k)
    return V, F, T


def prism(poly, z0, z1):
    n = len(poly)
    V = [(x, y, z0) for x, y in poly] + [(x, y, z1) for x, y in poly]
    F = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    F += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return V, F


def holed_prism(outer, inner, z0, z1):
    n = len(outer)
    V = ([(x, y, z0) for x, y in outer] + [(x, y, z0) for x, y in inner]
         + [(x, y, z1) for x, y in outer] + [(x, y, z1) for x, y in inner])
    ob, ib, ot, it = 0, n, 2 * n, 3 * n
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [(ot + i, ot + j, it + j, it + i), (ob + j, ob + i, ib + i, ib + j),
              (ob + i, ob + j, ot + j, ot + i), (ib + j, ib + i, it + i, it + j)]
    return V, F


def circle(r, n, c=(0, 0), ry=None, a0=0.0):
    ry = r if ry is None else ry
    return [(c[0] + r * math.cos(a0 + 2 * math.pi * i / n), c[1] + ry * math.sin(a0 + 2 * math.pi * i / n))
            for i in range(n)]


def seg_box(p, q, w, z0, z1):
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    n = Vector((-d.y, d.x))
    a, b = p - d * (w / 2), q + d * (w / 2)
    return prism([tuple(a - n * w / 2), tuple(b - n * w / 2), tuple(b + n * w / 2), tuple(a + n * w / 2)], z0, z1)


def sweep(path, sec, up=(0, 0, 1), closed=False, caps=True):
    """path: [Vector]; sec: list of (u, w) or callable(i) -> list. u along side, w along `up`. tags = ring index."""
    up = Vector(up)
    n = len(path)
    V, rings = [], []
    for i, p in enumerate(path):
        if closed:
            t = path[(i + 1) % n] - path[i - 1]
        else:
            t = path[min(i + 1, n - 1)] - path[max(i - 1, 0)]
        t.normalize()
        side = t.cross(up).normalized()
        w_ax = side.cross(t).normalized()
        s = sec(i) if callable(sec) else sec
        ring = []
        for u, w in s:
            ring.append(len(V)); V.append(tuple(p + side * u + w_ax * w))
        rings.append(ring)
    m = len(rings[0])
    F, T = [], []
    pairs = list(range(n if closed else n - 1))
    for k in pairs:
        A, B = rings[k], rings[(k + 1) % n]
        for i in range(m):
            j = (i + 1) % m
            F.append((A[i], A[j], B[j], B[i])); T.append(k)
    if caps and not closed:
        for ring, k in ((rings[0], 0), (rings[-1], n - 2)):
            c = Vector((0, 0, 0))
            for idx in ring:
                c += Vector(V[idx])
            c /= m
            ci = len(V); V.append(tuple(c))
            for i in range(m):
                F.append((ring[i], ring[(i + 1) % m], ci)); T.append(k)
    return V, F, T


def shell_grid(nx, ny, top, bottom):
    """Closed slab over a grid: top(i, j) / bottom(i, j) -> (x, y, z). tags: 1 = border ring, 0 = inside."""
    V, F, T = [], [], []
    def idx(layer, i, j):
        return layer * (nx + 1) * (ny + 1) + j * (nx + 1) + i
    for fn in (bottom, top):
        for j in range(ny + 1):
            for i in range(nx + 1):
                V.append(tuple(fn(i, j)))
    for j in range(ny):
        for i in range(nx):
            border = 1 if i in (0, nx - 1) or j in (0, ny - 1) else 0
            F.append((idx(1, i, j), idx(1, i + 1, j), idx(1, i + 1, j + 1), idx(1, i, j + 1))); T.append(border)
            F.append((idx(0, i, j + 1), idx(0, i + 1, j + 1), idx(0, i + 1, j), idx(0, i, j))); T.append(1)
    loop = ([(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)]
            + [(i, ny) for i in range(nx, 0, -1)] + [(0, j) for j in range(ny, 0, -1)])
    for k in range(len(loop)):
        a, b = loop[k], loop[(k + 1) % len(loop)]
        F.append((idx(0, *a), idx(0, *b), idx(1, *b), idx(1, *a))); T.append(1)
    return V, F, T


def slab_grid(sx, sy, th, nx, ny=1):
    def at(z):
        return lambda i, j: (-sx / 2 + sx * i / nx, -sy / 2 + sy * j / ny, z)
    V, F, _ = shell_grid(nx, ny, at(th / 2), at(-th / 2))
    return V, F


def quad_line(p, q, w, z):
    """Single upward-facing quad along p->q (a printed/stitched line); add with fix=False."""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    n = Vector((-d.y, d.x))
    a, b = p - d * (w / 2), q + d * (w / 2)
    return [(*(a - n * w / 2), z), (*(b - n * w / 2), z), (*(b + n * w / 2), z), (*(a + n * w / 2), z)], [(0, 1, 2, 3)]


def flat_poly(poly, z):
    """Single upward-facing n-gon (CCW in XY); add with fix=False."""
    return [(x, y, z) for x, y in poly], [tuple(range(len(poly)))]


def deform(geo, fn):
    return ([tuple(fn(Vector(v))) for v in geo[0]],) + tuple(geo[1:])


# ---------------------------------------------------------------- stroke text (unit-box glyph polylines)
def _ring(cx, cy, rx, ry, n):
    pts = [(cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n)) for k in range(n)]
    return pts + [pts[0]]


GLYPHS = {
    'Z': [[(0, 1), (1, 1), (0, 0), (1, 0)]],
    'A': [[(0, 0), (0.5, 1), (1, 0)], [(0.24, 0.4), (0.76, 0.4)]],
    'R': [[(0, 0), (0, 1), (0.62, 1), (0.9, 0.88), (0.9, 0.62), (0.62, 0.5), (0, 0.5)], [(0.42, 0.5), (1, 0)]],
    '2': [[(0.05, 0.78), (0.25, 1), (0.75, 1), (0.95, 0.8), (0.95, 0.62), (0, 0), (1, 0)]],
    '0': [_ring(0.5, 0.5, 0.45, 0.5, 12)],
    '%': [_ring(0.2, 0.8, 0.17, 0.17, 8), _ring(0.8, 0.2, 0.17, 0.17, 8), [(0.92, 1), (0.08, 0)]],
    '1': [[(0.15, 0.72), (0.55, 1), (0.55, 0)], [(0.2, 0), (0.9, 0)]],
    'L': [[(0, 1), (0, 0), (0.9, 0)]],
    'E': [[(0.95, 1), (0, 1), (0, 0), (0.95, 0)], [(0, 0.5), (0.8, 0.5)]],
    'U': [[(0, 1), (0, 0.15), (0.2, 0), (0.8, 0), (1, 0.15), (1, 1)]],
}


def text(item, s, x0, y0, ch, cw, gap, w, z0, z1, mat, xf=None, decal=True):
    for k, c in enumerate(s):
        ox = x0 + k * (cw + gap)
        for line in GLYPHS[c]:
            pts = [(ox + gx * cw, y0 + gy * ch) for gx, gy in line]
            for p, q in zip(pts, pts[1:]):
                if decal:
                    item.add(quad_line(p, q, w, z1), mat, xf, fix=False)
                else:
                    item.add(seg_box(p, q, w, z0, z1), mat, xf)


# ---------------------------------------------------------------- item assembly
class Item:
    def __init__(self, id, mats, origin=None, el=28.0, az=25.0, note=''):
        self.id, self.mats, self.origin, self.el, self.az, self.note = id, mats, origin, el, az, note
        self.V, self.F, self.FM, self.FS = [], [], [], []

    def add(self, geo, mat=0, xf=None, smooth=True, fix=True):
        # smooth=True everywhere: Item.finish() marks edges over 42 degrees sharp, so boxes stay crisp and
        # curved parts share vertices (smaller GLB).
        verts, faces = geo[0], geo[1]
        tags = geo[2] if len(geo) > 2 else [0] * len(faces)
        vs = [Vector(v) for v in verts]
        if xf is not None:
            vs = [xf @ v for v in vs]
        # Consistent outward normals per part.
        bm = bmesh.new()
        bv = [bm.verts.new(v) for v in vs]
        made = []
        for f, t in zip(faces, tags):
            try:
                bf = bm.faces.new([bv[i] for i in f])
            except ValueError:
                continue
            m = mat(t) if callable(mat) else (mat.get(t, 0) if isinstance(mat, dict) else mat)
            bf.material_index = m
            made.append(bf)
        if fix:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.verts.index_update()
        base = len(self.V)
        self.V += [v.co.copy() for v in bm.verts]
        for bf in bm.faces:
            self.F.append(tuple(base + v.index for v in bf.verts))
            self.FM.append(bf.material_index)
            self.FS.append(smooth)
        bm.free()

    def deform(self, fn):
        self.V = [fn(v) for v in self.V]

    def finish(self):
        vs = [v * 0.01 for v in self.V]
        xs, ys, zs = [v.x for v in vs], [v.y for v in vs], [v.z for v in vs]
        if self.origin is None:
            cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        else:
            cx, cy = self.origin[0] * 0.01, self.origin[1] * 0.01
        off = Vector((cx, cy, min(zs)))
        vs = [v - off for v in vs]
        me = bpy.data.meshes.new(self.id)
        me.from_pydata([tuple(v) for v in vs], [], self.F)
        for name in self.mats:
            me.materials.append(material(name))
        me.polygons.foreach_set('material_index', self.FM)
        me.polygons.foreach_set('use_smooth', self.FS)
        try:
            me.set_sharp_from_angle(angle=math.radians(42))
        except Exception as e:  # older API
            print('sharp-from-angle unavailable:', e)
        me.validate()
        me.update()
        ob = bpy.data.objects.new(self.id, me)
        ob['item'] = self.id
        bpy.context.scene.collection.objects.link(ob)
        me.calc_loop_triangles()
        self.obj, self.tris = ob, len(me.loop_triangles)
        dims = [round((max(a) - min(a)) * 100, 1) for a in (xs, ys, zs)]
        self.dims = dims
        return ob


# ---------------------------------------------------------------- the 20 items
def zara():
    it = Item('zara', ['paper', 'cover', 'ink'], el=58, note='A4 glossy magazine lying cover-up, ZARA wordmark')
    it.add(rbox(20.7, 27.3, 0.5, 0.12, 2), 0, M((0.12, 0, 0.3)))
    it.add(rbox(21, 27.5, 0.05), 1, M((0, 0, 0.575)))
    it.add(rbox(21, 27.5, 0.05), 1, M((0, 0, 0.025)))
    it.add(rbox(0.08, 27.5, 0.6), 1, M((-10.46, 0, 0.3)))
    top = 0.6
    text(it, 'ZARA', -8.78, 8.0, 4.4, 3.9, 0.65, 0.6, top, top + 0.04, 2)
    it.add(prism(circle(1.35, 12, (0.6, 3.4)), top, top + 0.025), 0)
    it.add(prism([(-4.2, -12.2), (5.4, -12.2), (2.8, 1.6), (-1.6, 1.6)], top, top + 0.025), 0)
    it.add(prism([(-0.6, 1.6), (1.8, 1.6), (1.4, -1.5), (-0.2, -1.5)], top + 0.025, top + 0.04), 2)  # scarf
    for x0, x1, y in ((-9.3, -5.0, -8.6), (-9.3, -6.2, -9.7), (-9.3, -5.6, -10.8)):
        it.add(quad_line((x0, y), (x1, y), 0.4, top + 0.03), 2, fix=False)
    return it


def cupon():
    it = Item('cupon', ['paper', 'ink', 'red'], el=58, note='15 x 6.5 cm paper voucher, curled, ZARA / 20%')
    t = 0.08
    it.add(slab_grid(15, 6.5, t, 20, 2), 0, M((0, 0, t / 2)))
    it.add(slab_grid(4.2, 6.5, 0.02, 6, 2), 1, M((-5.4, 0, t + 0.01)))
    text(it, 'ZARA', -6.97, -0.5, 1.0, 0.65, 0.18, 0.15, t + 0.02, t + 0.035, 0)
    for k in range(8):
        y = -3.0 + k * 0.8
        it.add(quad_line((-2.6, y), (-2.6, y + 0.35), 0.08, t + 0.015), 1, fix=False)
    text(it, '20%', -1.6, -1.4, 3.0, 2.0, 0.45, 0.42, t, t + 0.03, 2)
    for y, x1 in ((-2.3, 5.2), (-2.75, 3.6)):
        it.add(quad_line((-1.6, y), (x1, y), 0.13, t + 0.015), 1, fix=False)
    it.deform(lambda v: Vector((v.x, v.y, v.z + 0.012 * v.x * v.x)))
    return it


def haine():
    it = Item('haine', ['denim', 'tshirt', 'thread'], note='folded jeans (pocket stitching, waistband, button) under a folded tee')
    it.add(rbox(30, 24, 3.0, 1.2, 2), 0, M((0, 0, 1.5)), True)
    it.add(rbox(29.4, 23.4, 2.8, 1.2, 2), 0, M((0.3, 0.2, 4.3)), True)
    it.add(rbox(26.5, 0.5, 1.1), 0, M((0.3, -11.5, 4.9)))
    for x in (-9, -1, 9.5):
        it.add(rbox(0.7, 0.5, 1.7), 0, M((x, -11.7, 4.9)))
    it.add(lathe([(0, 0), (0.55, 0), (0.55, 0.25), (0.3, 0.32), (0, 0.32)], 10), 2, M((5.5, -11.75, 4.9), (90, 0, 0)), True)
    z = 5.7
    pocket = [(-10.5, 5.8), (-3.5, 5.8), (-3.5, 0.2), (-7.0, -1.3), (-10.5, 0.2), (-10.5, 5.8)]
    for p, q in zip(pocket, pocket[1:]):
        it.add(quad_line(p, q, 0.2, z + 0.03), 2, fix=False)
    it.add(quad_line((-10.5, 4.4), (-3.5, 4.4), 0.16, z + 0.03), 2, fix=False)
    it.add(quad_line((7.0, -10.6), (7.0, 10.6), 0.18, z + 0.03), 2, fix=False)
    mt = M((0.8, 1.0, 6.9), (0, 0, 4))
    it.add(rbox(24, 19, 2.4, 1.0, 2), 1, mt, True)
    hole = [(2.9 * math.cos(a), 8.5 + 2.4 * math.sin(a)) for a in [math.radians(180 + 22.5 * k) for k in range(9)]]
    it.add(flat_poly(hole, 1.22), 0, mt, fix=False)                     # neck opening (shows the jeans)
    rib_o = [(3.6 * math.cos(a), 8.5 + 3.1 * math.sin(a)) for a in [math.radians(180 + 22.5 * k) for k in range(9)]]
    for p, q in zip(rib_o, rib_o[1:]):
        it.add(seg_box(p, q, 0.7, 1.1, 1.42), 1, mt, True)              # ribbed neckband
    for x in (-6.2, 6.2):
        it.add(quad_line((x, -8.4), (x, 8.0), 0.12, 1.21), 2, mt, fix=False)  # fold creases
    return it


def telecomanda():
    it = Item('telecomanda', ['plastic_k', 'rubber', 'red'], note='17 cm TV remote, d-pad, number pad, red power key')
    it.add(rbox(4.6, 17, 1.9, 0.6, 2), 0, M((0, 0, 0.95)), True)
    top = 1.9
    it.add(lathe([(0, 0), (0.45, 0), (0.45, 0.25), (0, 0.25)], 12), 2, M((-1.1, 7.2, top - 0.05)))
    it.add(holed_prism(circle(1.45, 16), circle(0.75, 16), top - 0.05, top + 0.2), 1, M((0, 3.6, 0)))
    it.add(lathe([(0, 0), (0.55, 0), (0.55, 0.22), (0, 0.22)], 12), 1, M((0, 3.6, top - 0.05)))
    for x, y in ((-1.3, 5.7), (1.3, 5.7), (-1.3, 1.5), (1.3, 1.5)):
        it.add(rbox(0.7, 0.45, 0.3), 1, M((x, y, top + 0.05)))
    for x in (-1.15, 1.15):
        it.add(rbox(0.8, 2.3, 0.35), 1, M((x, -0.6, top + 0.05)))
    for r, y in enumerate((-2.7, -3.8, -4.9, -6.0)):
        for x in (-1.15, 0, 1.15):
            it.add(rbox(0.8, 0.6, 0.3), 1, M((x, y, top + 0.05)))
    it.add(rbox(2.4, 0.12, 0.8), 2, M((0, 8.47, 0.95)))
    return it


def siguranta():
    it = Item('siguranta', ['porcelain', 'brass', 'red'], el=30,
              note='screw-in porcelain fuse: fluted white cap, brass thread and tip, red indicator')
    it.add(lathe([(0, 0), (0.42, 0), (0.5, 0.08), (0.5, 0.35), (0, 0.35)], 12), 1, None, True)
    it.add(lathe([(0, 0.3), (0.95, 0.3), (1.02, 0.4), (1.02, 0.72), (0, 0.72)], 16), 0, None, True)
    thread = [(0, 0.7)]
    z = 0.7
    for k in range(5):
        thread += [(1.22, z), (1.36, z + 0.16)]
        z += 0.32
    thread += [(1.22, z), (0, z)]
    it.add(lathe(thread, 14), 1)
    head = [(0, 2.25), (1.45, 2.25), (1.85, 2.45), (1.92, 2.65), (1.92, 4.35), (1.78, 4.68),
            (1.1, 4.86), (0.72, 4.86), (0.66, 4.72), (0, 4.72)]
    it.add(lathe(head, 24), 0, None, True)
    it.add(lathe([(0, 4.6), (0.62, 4.6), (0.62, 4.8), (0.45, 4.84), (0, 4.84)], 12), 2, None, True)
    return it


def lanterna():
    it = Item('lanterna', ['strap', 'housing', 'lens'], note='head torch: elastic strap loop, yellow lamp body, lens')
    path = [Vector((9.0 * math.cos(a), 7.6 * math.sin(a), 1.25)) for a in [2 * math.pi * k / 28 for k in range(28)]]
    it.add(sweep(path, [(-0.15, -1.25), (0.15, -1.25), (0.15, 1.25), (-0.15, 1.25)], closed=True), 0, None, True)
    it.add(rbox(3.2, 0.7, 2.9), 0, M((0, 8.0, 1.45)))       # buckle at the back
    it.add(rbox(4.4, 0.8, 2.8), 0, M((0, -7.95, 1.4)))      # mount plate
    it.add(rbox(6.2, 3.0, 3.6, 0.8, 2), 1, M((0, -9.75, 1.8)), True)
    it.add(rbox(1.0, 1.0, 0.35), 1, M((1.8, -9.75, 3.7)))  # top button
    it.add(lathe([(0, 0), (1.55, 0), (1.55, 0.5), (1.3, 0.55), (0, 0.55)], 16), 1, M((-0.7, -11.15, 1.8), (90, 0, 0)), True)
    it.add(lathe([(0, 0), (1.2, 0), (1.2, 0.35), (0.6, 0.45), (0, 0.47)], 16), 2, M((-0.7, -11.6, 1.8), (90, 0, 0)), True)
    it.add(lathe([(0, 0), (0.4, 0), (0.4, 0.2), (0, 0.2)], 8), 2, M((1.8, -11.2, 1.8), (90, 0, 0)))
    return it


def ceai():
    it = Item('ceai', ['mug', 'tea', 'paper'], origin=(0, 0), el=34,
              note='terracotta mug of dark tea, D handle, tea-bag string and paper tag over the front rim')
    prof = [(0, 0), (3.5, 0), (3.85, 0.25), (4.05, 0.9), (4.2, 9.2), (4.22, 9.55), (4.0, 9.7), (3.82, 9.55),
            (3.75, 1.0), (0, 1.0)]
    it.add(lathe(prof, 24), 0, None, True)
    it.add(lathe([(0, 7.6), (3.79, 7.6), (3.8, 8.1), (0, 8.1)], 24), 1, None, True)
    hp = [Vector((3.5 + 2.4 * math.cos(a), 0, 5.2 + 2.6 * math.sin(a))) for a in
          [math.radians(80 - 160 * k / 11) for k in range(12)]]
    it.add(sweep(hp, circle(0.38, 8, ry=0.55), up=(0, 1, 0)), 0, None, True)
    a = math.radians(245)
    rad, tan = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    sp = [rad * 2.2 + Vector((0, 0, 8.1)), rad * 3.2 + Vector((0, 0, 9.4)), rad * 3.95 + Vector((0, 0, 9.85)),
          rad * 4.3 + Vector((0, 0, 9.5)), rad * 4.36 + Vector((0, 0, 8.0)), rad * 4.38 + Vector((0, 0, 6.3))]
    it.add(sweep(sp, circle(0.05, 4), up=tuple(tan)), 2)
    tag = M(tuple(rad * 4.42 + Vector((0, 0, 5.2))), (0, 0, math.degrees(a) + 90))
    it.add(rbox(2.0, 0.1, 2.3), 2, tag)
    it.add(rbox(1.4, 0.03, 0.25), 1, tag @ M((0, -0.06, 0.4)))  # print line on the tag
    it.add(rbox(1.0, 0.03, 0.2), 1, tag @ M((0, -0.06, -0.1)))
    return it


def scandura():
    it = Item('scandura', ['wood', 'wood_dk'], note='60 x 10 x 2 cm plank, bevelled, grain lines and a knot')
    it.add(rbox(60, 10, 2, 0.3, 2), 0, M((0, 0, 1)))
    for x0, x1, y in ((-28, 6, -3.2), (-12, 27, -1.4), (-26, -3, 0.6), (4, 28, 2.4), (-20, 14, 3.9), (-28, -16, 2.6)):
        it.add(quad_line((x0, y), (x1, y + 0.3), 0.16, 2.01), 1, fix=False)
    knot = _ring(12, 1.0, 1.3, 0.6, 10)
    for p, q in zip(knot, knot[1:]):
        it.add(quad_line(p, q, 0.22, 2.012), 1, fix=False)
    it.add(flat_poly(circle(0.45, 8, (12, 1.0), ry=0.22), 2.015), 1, fix=False)
    for x0, x1, z in ((-27, 10, 0.7), (-5, 27, 1.35)):
        it.add(rbox(x1 - x0, 0.06, 0.12), 1, M(((x0 + x1) / 2, -5.0, z)))
    return it


def nail(L=5.0, rs=0.12, rh=0.3):
    return lathe([(0, 0), (rs * 0.4, 0.15), (rs, 0.55), (rs, L - 0.08), (rh, L - 0.08), (rh, L), (0, L)], 6)


def cuie():
    it = Item('cuie', ['cardboard', 'steel', 'red'], note='small open cardboard box of nails, lid flipped back, loose nails')
    W, D, H, t = 7.0, 4.6, 2.6, 0.1
    it.add(rbox(W, D, t), 0, M((0, 0, t / 2)))
    for x in (-W / 2 + t / 2, W / 2 - t / 2):
        it.add(rbox(t, D, H), 0, M((x, 0, H / 2)))
    for y in (-D / 2 + t / 2, D / 2 - t / 2):
        it.add(rbox(W, t, H), 0, M((0, y, H / 2)))
    it.add(rbox(W, D, t), 0, M((0, D / 2, H)) @ M((0, 0, 0), (-110, 0, 0)) @ M((0, -D / 2, 0)))  # lid hinged at back
    it.add(rbox(6.2, 0.04, 1.3), 2, M((0, -D / 2 - 0.02, 1.35)))
    it.add(seg_box((-2.0, 0), (1.6, 0), 0.18, -0.03, 0.03), 1, M((0, -D / 2 - 0.05, 1.35), (90, 0, 0)))
    it.add(seg_box((1.6, -0.3), (1.6, 0.3), 0.14, -0.03, 0.03), 1, M((0, -D / 2 - 0.05, 1.35), (90, 0, 0)))
    it.add(rbox(W - 0.3, D - 0.3, 0.3), 1, M((0, 0, 2.05)))   # nail mass
    for x, y in ((-2.6, -1.4), (-1.2, -0.8), (0.4, -1.5), (1.9, -0.6), (2.8, 1.2), (-2.2, 1.3), (-0.4, 1.0),
                 (1.2, 1.6)):
        it.add(lathe([(0, 0), (0.3, 0), (0.3, 0.08), (0, 0.08)], 7), 1, M((x, y, 2.45)))
    for x, y, yaw in ((-1.5, 0.0, 20), (0.5, -0.4, -35), (1.0, 0.8, 75)):
        it.add(nail(4.5), 1, M((x, y, 2.55), (0, 90, yaw)) @ M((0, 0, -2.25)))
    for x, y, yaw in ((-1.5, -4.2, 10), (2.2, -4.0, -25)):
        it.add(nail(5.0), 1, M((x, y, 0.3), (0, 90, yaw)) @ M((0, 0, -2.5)))
    return it


def ciocan():
    it = Item('ciocan', ['steel', 'wood', 'grip'], note='claw hammer on its side: steel head and claw, wood handle, red grip')
    it.add(rbox(2.6, 3.4, 2.6, 0.3, 1), 0, M((0, 0, 0)))
    it.add(lathe([(0, 0), (1.05, 0), (1.05, 1.0), (1.35, 2.2), (1.35, 2.8), (1.2, 2.95), (0, 2.95)], 16), 0,
           M((0, -1.6, 0), (90, 0, 0)), True)
    def claw(t0, t1, n=7):
        P0, P1, P2 = Vector((0, 1.4)), Vector((0, 5.0)), Vector((2.6, 6.6))
        L, R = [], []
        for k in range(n + 1):
            t = t0 + (t1 - t0) * k / n
            p = (1 - t) ** 2 * P0 + 2 * (1 - t) * t * P1 + t * t * P2
            d = (2 * (1 - t) * (P1 - P0) + 2 * t * (P2 - P1)).normalized()
            nrm = Vector((-d.y, d.x))
            w = 1.25 * (1 - t) + 0.18 * t
            L.append(tuple(p + nrm * w)); R.append(tuple(p - nrm * w))
        return L + R[::-1]
    it.add(prism(claw(0.0, 0.25, 3), -1.25, 1.25), 0)
    it.add(prism(claw(0.2, 1.0), -1.25, -0.18), 0)
    it.add(prism(claw(0.2, 1.0), 0.18, 1.25), 0)
    sc = M((0, 0, 0), (0, 90, 0)) @ Matrix.Diagonal((1, 1.35, 1, 1))
    it.add(lathe([(0, 0.8), (0.98, 0.8), (0.9, 6), (1.0, 12), (1.12, 17.6), (0, 17.6)], 12), 1, sc, True)
    grip = [(0, 17.2), (1.2, 17.2), (1.28, 18.5), (1.36, 21), (1.3, 22), (1.4, 23), (1.34, 24), (1.45, 26.5),
            (1.42, 28.6), (1.15, 29.4), (0, 29.5)]
    it.add(lathe(grip, 12), 2, sc, True)
    return it


def cheie():
    it = Item('cheie', ['brass', 'steel', 'steel_dk'], el=50,
              note='4.5 cm radiator bleed key: brass wing with key-ring hole, steel shaft, square socket')
    n = 24
    outer, inner = [], []
    for k in range(n):
        a = 2 * math.pi * k / n
        c, s = math.cos(a), math.sin(a)
        outer.append((1.4 * math.copysign(abs(c) ** 0.5, c), 1.15 * math.copysign(abs(s) ** 0.5, s)))
        inner.append((-0.3 + 0.42 * c, 0.42 * s))
    it.add(holed_prism(outer, inner, -0.14, 0.14), 0)
    sh = M((0, 0, 0), (0, 90, 0))
    it.add(lathe([(0, 1.15), (0.52, 1.15), (0.52, 1.6), (0.38, 1.72), (0.38, 3.35), (0.33, 3.45), (0, 3.45)], 12),
           1, sh, True)
    it.add(rbox(0.06, 0.34, 0.34), 2, M((3.44, 0, 0)))
    return it


def galeata():
    it = Item('galeata', ['bucket', 'steel'], origin=(0, 0), note='25 cm plastic bucket, rim lip, two ribs, wire handle with grip')
    r = lambda z: 11.1 + 2.8 * (z - 0.9) / 23.1
    prof = [(0, 0), (10.4, 0), (10.9, 0.3), (11.1, 0.9), (r(5.6), 5.6), (r(5.8) + 0.3, 5.8), (r(6.6) + 0.3, 6.6),
            (r(6.8), 6.8), (r(20.0), 20.0), (r(20.2) + 0.3, 20.2), (r(21.0) + 0.3, 21.0), (r(21.2), 21.2),
            (r(23.9), 23.9), (14.6, 24.1), (14.7, 24.7), (14.45, 25.0), (13.95, 25.0), (13.55, 24.6), (10.6, 1.3),
            (0, 1.3)]
    it.add(lathe(prof, 18), 0, None, True)
    x = r(22) + 0.35
    for s in (-1, 1):
        it.add(rbox(0.8, 2.6, 2.6, 0.25, 1), 0, M((s * x, 0, 22)))
    tilt = M((0, 0, 22), (-30, 0, 0))
    hp = [tilt @ Vector((x * math.cos(a), 0, 13.0 * math.sin(a))) for a in [math.pi * k / 15 for k in range(16)]]
    it.add(sweep(hp, circle(0.22, 6), up=tuple(tilt.to_3x3() @ Vector((0, 1, 0)))), 1, None, True)
    gp = [tilt @ Vector((x * math.cos(a), 0, 13.0 * math.sin(a))) for a in
          [math.radians(68 + 44 * k / 6) for k in range(7)]]
    it.add(sweep(gp, circle(0.6, 8), up=tuple(tilt.to_3x3() @ Vector((0, 1, 0)))), 0, None, True)
    return it


def _nz(x, y, s):
    return (math.sin(1.7 * x + 0.3 * y + s) + 0.7 * math.sin(0.9 * y - 1.3 * x + 2 * s)
            + 0.4 * math.sin(2.9 * x + 2.3 * y + 3 * s)) / 2.1


def carpa():
    it = Item('carpa', ['cloth', 'cloth_dk'], el=45, note='crumpled yellow cleaning cloth: low irregular heap with tent folds, darker hem')
    N = 12
    folds = [((-3.0, -2.0), (1.0, 0.35), 1.3, 2.2), ((2.0, 2.5), (0.3, 1.0), 1.1, 2.0), ((-4.0, 4.0), (1.0, -0.8), 0.8, 1.6),
             ((4.5, -3.5), (0.9, 0.6), 0.7, 1.5)]
    def xy(i, j):
        u, v = -1 + 2 * i / N, -1 + 2 * j / N
        x, y = u * 13, v * 13
        rr = math.hypot(x, y); th = math.atan2(y, x)
        k = 0.68 + 0.14 * _nz(math.cos(th) * 2, math.sin(th) * 2, 1.0) + 0.06 * _nz(u * 3, v * 3, 4.0)
        return rr * k * math.cos(th), rr * k * math.sin(th), rr * k
    def top(i, j):
        x, y, rr = xy(i, j)
        fall = max(0.0, 1 - (rr / 12.5) ** 2)
        h = 0.9 * fall
        for (px, py), (dx, dy), amp, wid in folds:
            l = math.hypot(dx, dy)
            dist = abs((x - px) * dy / l - (y - py) * dx / l)
            h += amp * max(0.0, 1 - dist / wid) * fall ** 0.5
        h += 0.2 * _nz(x * 0.6, y * 0.6, 3.0) * fall
        return x, y, max(h, 0.25)
    def bottom(i, j):
        x, y, _ = xy(i, j)
        return x, y, 0.0
    it.add(shell_grid(N, N, top, bottom), {0: 0, 1: 1})
    return it


def banda():
    it = Item('banda', ['tape', 'cardboard'], origin=(0, 0), el=40, note='grey duct-tape roll lying flat, cardboard core, loose end')
    it.add(lathe([(3.9, 0), (5.2, 0), (5.3, 0.1), (5.3, 4.7), (5.2, 4.8), (3.9, 4.8)], 26, closed=True), 0, None, True)
    it.add(lathe([(3.55, 0.0), (3.92, 0.0), (3.92, 4.85), (3.55, 4.85)], 26, closed=True), 1, None, True)
    a0 = math.radians(-75)
    pts = []
    for k in range(4):
        a = a0 - math.radians(24) + math.radians(8) * k
        pts.append(Vector((5.33 * math.cos(a), 5.33 * math.sin(a), 2.4)))
    p0, tg = pts[-1], Vector((-math.sin(a0), math.cos(a0), 0))
    out = Vector((math.cos(a0), math.sin(a0), 0))
    for k in range(1, 5):
        pts.append(p0 + tg * (1.1 * k) + out * (0.12 * k * k))
    it.add(sweep(pts, [(-0.035, -2.38), (0.035, -2.38), (0.035, 2.38), (-0.035, 2.38)]), 0)
    return it


def moneda():
    it = Item('moneda', ['silver', 'silver_dk'], el=55, note='1 leu coin, 2.375 cm, raised rim, "1 LEU" relief')
    it.add(lathe([(0, 0), (1.15, 0), (1.188, 0.035), (1.188, 0.155), (1.15, 0.19), (1.06, 0.19), (1.02, 0.16),
                  (0, 0.16)], 24), 0, None, True)
    text(it, '1', -0.33, -0.25, 0.95, 0.55, 0, 0.14, 0.15, 0.19, 1, decal=False)
    text(it, 'LEU', -0.52, -0.68, 0.28, 0.24, 0.1, 0.06, 0.15, 0.165, 1)
    return it


def guma():
    it = Item('guma', ['mint', 'white', 'steel'], note='stick-pack of mint chewing gum, white band, foil sticks at the open end')
    it.add(rbox(7.2, 2.6, 1.6, 0.15, 1), 0, M((-0.2, 0, 0.8)))
    it.add(rbox(2.2, 2.64, 1.64, 0.15, 1), 1, M((-1.6, 0, 0.8)))
    leaf = [(-1.6 + 0.75 * math.cos(a), 0.4 * math.sin(a)) for a in [2 * math.pi * k / 10 for k in range(10)]]
    it.add(prism(leaf, 1.6, 1.66), 0, M((0, 0, 0)) @ M((-1.6, 0, 0), (0, 0, 25)) @ M((1.6, 0, 0)))
    it.add(seg_box((-1.6, -0.35), (-1.25, 0.3), 0.08, 1.6, 1.67), 1)
    wave = [(0.0 + 0.5 * k, 0.45 * math.sin(k * 1.3)) for k in range(7)]
    for p, q in zip(wave, wave[1:]):
        it.add(seg_box(p, q, 0.18, 1.58, 1.64), 1)
    for k, (y, ext) in enumerate(zip((-1.0, -0.5, 0.0, 0.5, 1.0), (0.4, 1.1, 0.6, 0.9, 0.3))):
        it.add(rbox(1.0 + ext, 0.26, 1.35), 2, M((3.4 + (ext - 1.0) / 2 + 0.5, y, 0.8)))
    return it


def _sock_path():
    pts = [Vector((0, 19 - 14.4 * k / 4, 0)) for k in range(5)]
    for k in range(1, 7):
        a = math.radians(180 + 90 * k / 6)
        pts.append(Vector((4.6 + 4.6 * math.cos(a), 4.6 + 4.6 * math.sin(a), 0)))
    for k in range(1, 5):
        pts.append(Vector((4.6 + 11.4 * k / 4, 0, 0)))
    pts += [Vector((17.2, 0.05, 0)), Vector((18.2, 0.1, 0)), Vector((18.9, 0.15, 0))]
    return pts


def ciorapi():
    it = Item('ciorapi', ['sock', 'red'], el=55, note='pair of grey socks lying flat (nested L shapes), red heel, toe, cuff stripes')
    path = _sock_path()
    n = len(path)
    def sec(i):
        w, h = 3.8, 0.75
        if i <= 1:
            w = 4.0
        if 5 <= i <= 10:
            w = 4.2
        tail = n - 1 - i
        if tail <= 2:
            f = (0.85, 0.65, 0.35)[2 - tail] if tail >= 0 else 0.3
            w, h = 4.0 * f, 0.75 * max(f, 0.5)
        return [(w * math.cos(a), h * math.sin(a)) for a in [2 * math.pi * k / 8 for k in range(8)]]
    def mat(k):
        if k in (1, 3) or 5 <= k <= 9 or k >= n - 4:
            return 1
        return 0
    lift = M((0, 0, 0.75))
    it.add(sweep(path, sec), mat, lift, True)
    it.add(sweep(path, sec), mat, M((9.0, 9.0, 0.75), (0, 0, 2)), True)
    return it


def ulei():
    it = Item('ulei', ['oil', 'label', 'maroon'], origin=(0, 0), el=24,
              note='1 L sunflower-oil PET bottle, amber oil, yellow label with a sunflower, maroon cap')
    prof = [(0, 0), (3.5, 0), (3.9, 0.4), (4.1, 1.2), (4.1, 9.5), (3.7, 11.0), (3.6, 12.5), (3.75, 13.5),
            (4.1, 14.5), (4.1, 19.6), (3.7, 21.5), (2.6, 23.6), (1.55, 25.0), (1.4, 25.4), (1.4, 25.7), (0, 25.7)]
    it.add(lathe(prof, 18), 0, None, True)
    it.add(lathe([(4.06, 14.8), (4.2, 14.8), (4.2, 15.3), (4.15, 15.3), (4.15, 18.9), (4.2, 18.9), (4.2, 19.4),
                  (4.06, 19.4)], 18, closed=True), {0: 2, 1: 2, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 1}, None, True)
    it.add(lathe([(0, 25.5), (1.75, 25.5), (1.75, 25.8), (1.65, 25.9), (1.65, 28.2), (1.5, 28.5), (0, 28.5)], 16),
           2, None, True)
    R = 4.15
    wrap = lambda v: Vector(((R + v.y) * math.sin(v.x / R), -(R + v.y) * math.cos(v.x / R), v.z))
    cz = 17.1
    def flat(poly, d0, d1):
        V, F = prism(poly, d0, d1)               # built in (x, z) with depth along local z
        return [(x, z, y + cz) for x, y, z in V], F   # -> (x, depth, height)
    it.add(deform(flat(circle(0.55, 10), 0.02, 0.1), wrap), 2)
    for k in range(8):
        a = 2 * math.pi * k / 8
        petal = [(1.05 * math.cos(a) + 0.5 * math.cos(b) * math.cos(a) - 0.24 * math.sin(b) * math.sin(a),
                  1.05 * math.sin(a) + 0.5 * math.cos(b) * math.sin(a) + 0.24 * math.sin(b) * math.cos(a))
                 for b in [2 * math.pi * j / 6 for j in range(6)]]
        it.add(deform(flat(petal, 0.01, 0.06), wrap), 0)
    return it


def foarfeca():
    it = Item('foarfeca', ['steel', 'orange'], el=55, note='scissors lying flat, slightly open, orange handle loops')
    blade = [(-1.2, -0.45), (-1.2, 0.6), (2.0, 0.78), (6.0, 0.62), (9.0, 0.32), (10.8, 0.0), (6.0, -0.05),
             (2.0, -0.12), (0.0, -0.4)]
    loop_o = circle(2.3, 18, (-5.6, -1.9), ry=1.7)
    loop_i = circle(1.6, 18, (-5.6, -1.9), ry=1.05)
    neck = [(-1.0, -0.5), (-1.0, 0.5), (-3.6, -0.6), (-3.9, -1.6)]
    for s, z0, ang in ((1, 0.2, 7), (-1, 0.0, -7)):
        mir = Matrix.Diagonal((1, s, 1, 1))
        rot = M((0, 0, 0), (0, 0, ang))
        it.add(prism(blade, z0, z0 + 0.2), 0, rot @ mir)
        it.add(holed_prism(loop_o, loop_i, 0.0, 0.6), 1, rot @ mir, True)
        it.add(prism(neck, 0.0, 0.5), 1, rot @ mir)
    it.add(lathe([(0, 0), (0.38, 0), (0.38, 0.5), (0.3, 0.55), (0, 0.55)], 10), 0, None, True)
    return it


def sclipici():
    it = Item('sclipici', ['pink', 'gold', 'white'], el=24, note='round jar of pink glitter, white lid, gold flakes')
    it.add(lathe([(0, 0), (3.1, 0), (3.4, 0.3), (3.4, 5.6), (2.9, 6.3), (0, 6.3)], 20), 0, None, True)
    it.add(lathe([(0, 6.2), (3.1, 6.2), (3.1, 8.0), (2.8, 8.3), (0, 8.3)], 20), 2, None, True)
    for k in range(26):                                           # flakes all round, a little proud of the jar
        a, z = math.radians(k * 137.5), 0.9 + (k * 0.618 % 1) * 4.4
        it.add(rbox(0.75, 0.12, 0.75), 1, M((3.4 * math.cos(a), 3.4 * math.sin(a), z), (0, 45 + k * 31, math.degrees(a) + 90)))
    return it


def tort():
    it = Item('tort', ['porcelain', 'pink', 'gold'], el=30, note='small round cake, pink icing with drips, unicorn horn and ears')
    it.add(lathe([(0, 0), (9.5, 0), (10, 0.3), (10, 0.8), (0, 0.8)], 28), 0, None, True)      # plate
    it.add(lathe([(0, 0.8), (7.6, 0.8), (7.8, 1.1), (7.8, 6.6), (0, 6.6)], 28), 0, None, True)
    it.add(lathe([(0, 6.4), (8.0, 6.4), (8.1, 7.0), (7.7, 7.5), (0, 7.5)], 28), 1, None, True)
    for k in range(12):                                           # drips
        a, l = 2 * math.pi * k / 12, 1.2 + (k * 0.618 % 1) * 1.8
        it.add(rbox(1.7, 0.7, l + 0.8, 0.3, 1), 1, M((7.85 * math.cos(a), 7.85 * math.sin(a), 6.8 - l / 2), (0, 0, math.degrees(a) + 90)), True)
    horn = [(0, 7.4)] + [(1.3 * (1 - k / 9) + (0.12 if k % 2 else 0), 7.4 + k * 0.85) for k in range(9)] + [(0, 15.4)]
    it.add(lathe(horn, 14), 2, M((0, -1.0, 0)))
    for x in (-3.2, 3.2):                                         # ears
        it.add(lathe([(0, 0), (1.2, 0), (0.7, 1.7), (0, 2.8)], 8), 1, M((x, 0.6, 7.3), (0, 12 if x > 0 else -12, 0), (1, 0.5, 1)))
    for k in range(6):                                            # sprinkles
        a = 2 * math.pi * k / 6 + 0.4
        it.add(rbox(0.9, 0.3, 0.3), 2, M((5.6 * math.cos(a), 5.6 * math.sin(a), 7.6), (0, 0, k * 57)))
    return it


def dulceata():
    it = Item('dulceata', ['jam', 'cloth', 'white'], el=22, note="Bunica's jam: dark red jar, yellow cloth over the lid, paper label")
    it.add(lathe([(0, 0), (3.6, 0), (4.0, 0.4), (4.0, 7.6), (3.4, 8.6), (3.4, 9.2), (0, 9.2)], 24), 0, None, True)
    it.add(lathe([(0, 9.0), (3.7, 9.0), (3.75, 10.2), (3.4, 10.5), (0, 10.6)], 24), 1, None, True)
    it.add(lathe([(3.55, 9.05), (3.7, 9.3), (4.9, 7.9, 0.07), (4.7, 7.8, 0.07)], 48, True, 12), 1, None, True)  # its frill
    it.add(sweep([Vector((3.72 * math.cos(a), 3.72 * math.sin(a), 9.2)) for a in [2 * math.pi * k / 20 for k in range(20)]], circle(0.18, 6), closed=True), 2, None, True)
    lab = [(4.08 * math.cos(a), 4.08 * math.sin(a)) for a in [math.radians(-125 + 7 * k) for k in range(11)]]
    for p, q in zip(lab, lab[1:]):
        it.add(seg_box(p, q, 0.12, 2.2, 6.0), 2)
    return it


def facalet():
    it = Item('facalet', ['wood', 'wood_dk'], note='wooden rolling pin with turned handles')
    prof = [(0, -21), (0.9, -20.9), (1.35, -20), (1.3, -17), (0.85, -14.6), (0.85, -14.1), (2.5, -14.0), (2.75, -13.6),
            (2.75, 13.6), (2.5, 14.0), (0.85, 14.1), (0.85, 14.6), (1.3, 17), (1.35, 20), (0.9, 20.9), (0, 21)]
    it.add(lathe(prof, 20), 0, M((0, 0, 2.75), (0, 90, 0)), True)
    for x in (-13.0, 13.0):
        it.add(lathe([(2.74, -0.25), (2.82, -0.2), (2.82, 0.2), (2.74, 0.25)], 20, True), 1, M((x, 0, 2.75), (0, 90, 0)), True)
    return it


def spray():
    it = Item('spray', ['spraycan', 'plastic_k', 'label'], el=20, note='green insect spray can, yellow band with a cockroach, black nozzle')
    it.add(lathe([(0, 0), (3.0, 0), (3.2, 0.3), (3.2, 14.5), (2.6, 15.6), (1.5, 16.1), (0, 16.1)], 24), 0, None, True)
    it.add(lathe([(3.18, 4.6), (3.26, 4.7), (3.26, 11.4), (3.18, 11.5)], 24, True), 2, None, True)
    it.add(lathe([(0, 16.0), (1.2, 16.0), (1.2, 17.6), (0.9, 18.0), (0, 18.0)], 14), 1, None, True)
    it.add(rbox(0.7, 0.9, 0.7), 1, M((0, -1.2, 17.2)))
    for dz, r in ((0, 1.0), (1.35, 0.6)):                         # the cockroach: body, head, legs, feelers
        it.add(lathe([(0, 0), (r, 0), (r * 0.7, 0.25), (0, 0.35)], 12), 1, M((0, -3.18, 7.6 + dz), (90, 0, 0), (0.75, 1.25, 1)))
    for z in (6.9, 7.6, 8.3):
        for sgn in (-1, 1):
            it.add(rbox(1.3, 0.14, 0.2), 1, M((sgn * 1.15, -3.06, z), (0, sgn * -22, sgn * 21)))
    for sgn in (-1, 1):
        it.add(rbox(0.16, 0.14, 1.3), 1, M((sgn * 0.45, -3.27, 9.9), (0, sgn * 22, 0)))
    return it


def lant():
    it = Item('lant', ['steel', 'steel_dk', 'orange'], el=42, note='bicycle chain in a loop, side plates and rollers, orange lock')
    n, rx, ry = 30, 11.0, 7.6
    at = [Vector((rx * math.cos(2 * math.pi * k / n), ry * math.sin(2 * math.pi * k / n), 0)) for k in range(n)]
    for k in range(n):
        p, q = at[k], at[(k + 1) % n]
        for z in ((0.0, 0.3), (1.5, 1.8)) if k % 2 else ((0.3, 0.6), (1.2, 1.5)):
            it.add(seg_box(p.xy, q.xy, 1.15, *z), k % 2)
        it.add(lathe([(0, 0), (0.42, 0), (0.42, 1.95), (0, 1.95)], 8), 1, M(tuple(p)), True)
    it.add(rbox(6.0, 4.2, 3.2, 0.7, 2), 2, M((0, -7.6, 1.6)), True)
    it.add(lathe([(0, 0), (0.9, 0), (0.9, 0.2), (0, 0.25)], 12), 1, M((0, -9.65, 1.7), (90, 0, 0)))
    return it


ITEMS = [zara, cupon, haine, telecomanda, siguranta, lanterna, ceai, scandura, cuie, ciocan, cheie,
         galeata, carpa, banda, moneda, guma, ciorapi, ulei, foarfeca, sclipici, tort, dulceata, facalet, spray, lant]


# ---------------------------------------------------------------- scene, export, previews
def clear():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for d in list(coll):
            coll.remove(d)


def export(objs):
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for ob in bpy.context.scene.objects:
        ob.select_set(ob in objs)
    bpy.context.view_layer.objects.active = objs[0]
    kw = dict(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_extras=True,
              export_apply=True, export_normals=True, export_texcoords=False, export_tangents=False,
              export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False,
              export_image_format='NONE')
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError as e:
        print('gltf option fallback:', e)
        kw.pop('export_image_format')
        bpy.ops.export_scene.gltf(**kw)


def setup_render():
    sc = bpy.context.scene
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            continue
    try:
        sc.eevee.taa_render_samples = 32
    except Exception:
        pass
    sc.render.resolution_x = sc.render.resolution_y = 256
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('grey') if not sc.world else sc.world
    sc.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (0.38, 0.38, 0.38, 1)
    bg.inputs['Strength'].default_value = 1.0
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 2.3
    sun.angle = math.radians(8)
    so = bpy.data.objects.new('sun', sun)
    so.rotation_euler = Euler((math.radians(42), 0, math.radians(-35)))
    sc.collection.objects.link(so)
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.clip_start, cam.clip_end = 0.01, 50
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    return co


def frame(co, item):
    el, az = math.radians(item.el), math.radians(item.az)
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    q = (-d).to_track_quat('-Z', 'Y')
    rot = q.to_matrix()
    right, up = rot @ Vector((1, 0, 0)), rot @ Vector((0, 1, 0))
    corners = [item.obj.matrix_world @ Vector(c) for c in item.obj.bound_box]
    centre = sum(corners, Vector()) / 8
    xs = [(c - centre).dot(right) for c in corners]
    ys = [(c - centre).dot(up) for c in corners]
    centre += right * (max(xs) + min(xs)) / 2 + up * (max(ys) + min(ys)) / 2
    co.data.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.18
    co.rotation_euler = q.to_euler()
    co.location = centre + d * 10


def previews(items):
    import numpy as np
    os.makedirs(PREV, exist_ok=True)
    co = setup_render()
    sc = bpy.context.scene
    for it in items:
        for other in items:
            other.obj.hide_render = other is not it
        frame(co, it)
        sc.render.filepath = os.path.join(PREV, f'{it.id}.png')
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(sc.render.filepath)          # flatten onto the light grey background
        a = np.empty(256 * 256 * 4, dtype=np.float32)
        img.pixels.foreach_get(a)
        a = a.reshape(-1, 4)
        al = a[:, 3:4]
        a[:, :3] = a[:, :3] * al + BG * (1 - al)
        a[:, 3] = 1.0
        img.pixels.foreach_set(a.ravel())
        img.save()
        bpy.data.images.remove(img)
    if len(items) != 25:
        return
    S, C, Rw = 256, 5, 5
    sheet = np.zeros((Rw * S, C * S, 4), dtype=np.float32)
    for k, it in enumerate(items):
        img = bpy.data.images.load(os.path.join(PREV, f'{it.id}.png'))
        a = np.empty(S * S * 4, dtype=np.float32)
        img.pixels.foreach_get(a)
        r, c = divmod(k, C)
        y0 = (Rw - 1 - r) * S
        sheet[y0:y0 + S, c * S:(c + 1) * S] = a.reshape(S, S, 4)
        bpy.data.images.remove(img)
    out = bpy.data.images.new('sheet', C * S, Rw * S, alpha=True)
    out.pixels.foreach_set(sheet.ravel())
    out.filepath_raw = os.path.join(PREV, 'sheet.png')
    out.file_format = 'PNG'
    out.save()


def main():
    clear()
    items = []
    for fn in ITEMS:
        it = fn()
        if ONLY and it.id not in ONLY:
            continue
        it.finish()
        items.append(it)
        print(f'ITEM {it.id:12s} tris={it.tris:5d} mats={len(it.mats)} dims_cm={it.dims}')
    if not ONLY:
        export([it.obj for it in items])
        print('GLB', OUT, os.path.getsize(OUT))
    os.makedirs(LOGS, exist_ok=True)
    stats = {it.id: {'tris': it.tris, 'materials': it.mats, 'dims_cm': it.dims, 'note': it.note} for it in items}
    if not ONLY:
        stats['_glb_bytes'] = os.path.getsize(OUT)
        json.dump(stats, open(os.path.join(LOGS, 'stats.json'), 'w'), indent=1)
    if '--no-render' not in ARGS:
        previews(items)


main()
