"""Living room ("Sufragerie") furniture and decor for M-019, second pass (quality bar: no box furniture).

Reference: Apartment/rooms/living-room/living-room-4-views.jpg, -entrance.jpg, reference-frames/video-liv1/2.jpg.
Plan (game metres): room x 6.773..11.409 (inner walls), z 0.076..4.682. North wall (z 0) holds the desk, sofa and
wardrobe; the south wall (z 4.682) is the dark-blue TV wall with the door at its west end; the window is on the
east wall. Geometry is written in world coordinates (objects at the origin) unless a part needs its own origin
(opening parts: hinge line / closed drawer position).
"""
import math, os, random
import bpy, bmesh
from mathutils import Matrix, Vector
from lib import _image, detail_files, fit_to, hex_rgb, import_model, pbr, world_uv

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'textures')
ROOM = 'living'


# ---------- generated textures (numpy, ≤512 px) ----------

def _save_png(path, rgb):
    import numpy as np
    h, w, _ = rgb.shape
    img = bpy.data.images.new(os.path.basename(path), w, h)
    px = np.ones((h, w, 4), dtype=np.float32)
    px[:, :, :3] = np.clip(rgb[::-1], 0, 1)          # Blender rows start at the bottom
    img.pixels[:] = px.ravel()
    tmp = f'{path}.{os.getpid()}.png'
    img.filepath_raw = tmp
    img.file_format = 'PNG'
    img.save()
    os.replace(tmp, path)
    bpy.data.images.remove(img)


def tiger_print():
    """Cream fabric with olive-brown leopard/tiger blots (the sofa cushions), tileable 512 px."""
    path = os.path.join(TEX, 'tiger_print.png')
    if os.path.exists(path):
        return path
    import numpy as np
    os.makedirs(TEX, exist_ok=True)
    n = 512
    rng = np.random.default_rng(11)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    rgb = np.ones((n, n, 3), np.float32) * np.array([.88, .83, .68], np.float32)
    dark = np.array([.24, .21, .11], np.float32)
    ochre = np.array([.62, .52, .27], np.float32)
    for _ in range(55):
        cx, cy = rng.uniform(0, n, 2)
        a, b = rng.uniform(40, 80), rng.uniform(13, 24)
        t = rng.uniform(-.5, .5) + math.pi / 2 * (rng.random() < .25)
        dx = (xx - cx + n / 2) % n - n / 2
        dy = (yy - cy + n / 2) % n - n / 2
        u = (dx * math.cos(t) + dy * math.sin(t)) / a
        v = (-dx * math.sin(t) + dy * math.cos(t)) / b
        wob = 1 + .18 * np.sin(u * 5 + cx) * np.cos(v * 3 + cy)
        r = np.sqrt(u * u + v * v) * wob
        rgb[(r < 1) & (r > .45)] = dark
        core = r <= .45
        rgb[core] = rgb[core] * .3 + ochre * .7
    _save_png(path, rgb + rng.normal(0, .025, (n, n, 1)).astype(np.float32))
    return path


def leaf_painting():
    """Small canvas print: tropical leaves in greens and orange on a dark ground (the picture on the west wall)."""
    path = os.path.join(TEX, 'leaf_painting.png')
    if os.path.exists(path):
        return path
    import numpy as np
    os.makedirs(TEX, exist_ok=True)
    w, h = 256, 320
    rng = np.random.default_rng(5)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    g = yy / h
    rgb = np.stack([.10 + .10 * g, .16 + .08 * g, .12 + .02 * g], -1).astype(np.float32)
    cols = [(.45, .62, .18), (.82, .55, .12), (.22, .45, .20), (.93, .78, .30), (.55, .70, .25), (.70, .30, .10)]
    for k in range(14):
        cx, cy = rng.uniform(.1, .9) * w, rng.uniform(.05, .95) * h
        a, b = rng.uniform(40, 95), rng.uniform(12, 26)
        t = rng.uniform(0, math.pi)
        u = ((xx - cx) * math.cos(t) + (yy - cy) * math.sin(t)) / a
        v = (-(xx - cx) * math.sin(t) + (yy - cy) * math.cos(t)) / b
        m = u * u + v * v < 1
        c = np.array(cols[k % len(cols)], np.float32)
        shade = (.75 + .25 * (1 - np.abs(v)))[..., None]
        rgb[m] = (c * shade)[m]
        rib = m & (np.abs(v) < .07)
        rgb[rib] = rgb[rib] * .6
    _save_png(path, rgb + rng.normal(0, .02, (h, w, 1)).astype(np.float32))
    return path


# Book spines: 16 x 2 cells of 32 x 256 px. Cells 0-11: the dark red/black/gold series on the long shelf (photo),
# 12-31: the mixed paperbacks in the box shelf. (base, accent, text, style)
SPINES = [('#5c1619', '#b8954a', '#d8c08a', 0), ('#1b1a1c', '#b8954a', '#cfb57c', 0), ('#7c1f24', '#e2d6bc', '#efe6d2', 2),
          ('#2a2626', '#a6262b', '#e9dfcf', 1), ('#3d1a1f', '#b8954a', '#cfb57c', 0), ('#8e2a2a', '#1b1a1c', '#f0e8d8', 1),
          ('#141416', '#c43b31', '#e6e0d6', 2), ('#5a2e22', '#cfb57c', '#e9dcc0', 0), ('#1f2328', '#b8954a', '#d6c18e', 3),
          ('#6f1720', '#f0e7d6', '#f0e7d6', 2), ('#262022', '#b8954a', '#cfb57c', 0), ('#a3302e', '#1b1a1c', '#f3ece0', 1),
          ('#24427a', '#e9e4d8', '#f3efe6', 2), ('#b8322e', '#f2eee6', '#f2eee6', 1), ('#ebe6da', '#2a3550', '#263048', 3),
          ('#8a8f96', '#d9822b', '#f4f1ea', 2), ('#d9822b', '#2b2b2b', '#232323', 0), ('#e5c235', '#1f2a44', '#1f2a44', 2),
          ('#2f5f3a', '#e9e4d8', '#f3efe6', 1), ('#f4f1ea', '#b8322e', '#2b2b2b', 3), ('#4b6c8f', '#f4f1ea', '#f4f1ea', 2),
          ('#c9a36a', '#3b2a21', '#2b2018', 0), ('#9b2f4f', '#f2e6d0', '#f2e6d0', 2), ('#363636', '#e5c235', '#f0efe9', 1),
          ('#dcd6c8', '#24427a', '#24427a', 2), ('#c45a2c', '#f6efe2', '#f6efe2', 3), ('#1f3552', '#d9822b', '#f1ece2', 0),
          ('#f0d24a', '#b8322e', '#2a2a2a', 1), ('#6b7f8f', '#f4f1ea', '#f4f1ea', 2), ('#e7e2d6', '#3f6a3a', '#2b2b2b', 0),
          ('#a6262b', '#f2eee6', '#f2eee6', 2), ('#3a5a7a', '#e5c235', '#f0efe9', 3)]


def _hex(c):
    import numpy as np
    return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def spine_atlas():
    """512 px atlas of book spines (SPINES): cloth/paper grain, rounded-spine shading, gold or printed bands,
    title and author lettering as small blocks along the spine, a publisher mark."""
    path = os.path.join(TEX, 'book_spines.png')
    if os.path.exists(path):
        return path
    import numpy as np
    os.makedirs(TEX, exist_ok=True)
    rng = np.random.default_rng(21)
    img = np.zeros((512, 512, 3), np.float32)
    for i, (base, acc, txt, style) in enumerate(SPINES):
        x0, y0 = (i % 16) * 32, (i // 16) * 256
        cell = np.ones((256, 32, 3), np.float32) * _hex(base)
        A, Tc = _hex(acc), _hex(txt)

        def letters(ya, yb, xa, xb, col, size=(5, 8)):
            y = ya
            while y < yb:
                hgt = int(rng.integers(size[0], size[1] + 1))
                if rng.random() < .15:
                    y += hgt // 2 + 3                       # word gap
                    continue
                w = int(rng.integers(max(2, (xb - xa) - 4), xb - xa + 1))
                cx = (xa + xb) // 2
                cell[y:min(yb, y + hgt), cx - w // 2:cx - w // 2 + w] = col
                y += hgt + 2

        if style == 0:                                      # cloth hardcover, gold bands
            for a, b in ((8, 11), (15, 17), (238, 241), (244, 246)):
                cell[a:b] = A
            letters(34, 150, 12, 21, Tc)
            letters(168, 205, 13, 19, Tc, (4, 6))
            cell[220:229, 12:20] = A
        elif style == 1:                                    # paperback, colour block at the top
            cell[0:72] = A
            letters(12, 64, 12, 21, _hex(base))
            letters(88, 190, 12, 21, Tc)
            cell[226:236, 11:21] = Tc
        elif style == 2:                                    # thin stripes, long title
            cell[26:29] = A
            cell[212:215] = A
            letters(40, 160, 11, 22, Tc)
            letters(172, 204, 13, 19, Tc, (4, 6))
        else:                                               # label panel with horizontal lines
            cell[58:126, 5:27] = A
            for yy in range(66, 120, 9):
                cell[yy:yy + 4, 8:24] = Tc if base != txt else _hex('#f4f1ea')
            letters(150, 205, 13, 19, Tc, (4, 6))
        grain = rng.normal(0, .035, (256, 32, 1)).astype(np.float32) + rng.normal(0, .02, (256, 1, 1)).astype(np.float32)
        shade = (.72 + .28 * np.sin(np.pi * (np.arange(32) + .5) / 32))[None, :, None].astype(np.float32)
        wear = 1 - .12 * (np.abs(np.arange(256) - 127.5) / 127.5)[:, None, None] ** 8
        img[y0:y0 + 256, x0:x0 + 32] = cell * (1 + grain) * shade * wear
    _save_png(path, img)
    return path


def spine_cell(i):
    """UV rect (u0, v0, u1, v1) of spine cell i (image rows start at the top)."""
    c, r = i % 16, i // 16
    return (c / 16 + .001, 1 - (r + 1) / 2 + .002, (c + 1) / 16 - .001, 1 - r / 2 - .002)


# Prints atlas (256 x 384 px): flower print, green botanical, two photos, the word sign.
PRINTS = {'flowers': (0, 0, 128, 160), 'botanical': (128, 0, 256, 160), 'photo_a': (0, 160, 128, 288),
          'photo_b': (128, 160, 256, 288), 'sign': (0, 304, 256, 368)}


def prints_rect(key):
    x0, y0, x1, y1 = PRINTS[key]
    return (x0 / 256, 1 - y1 / 384, x1 / 256, 1 - y0 / 384)


def shelf_prints():
    path = os.path.join(TEX, 'shelf_prints.png')
    if os.path.exists(path):
        return path
    import numpy as np
    os.makedirs(TEX, exist_ok=True)
    rng = np.random.default_rng(9)
    img = np.ones((384, 256, 3), np.float32) * .9

    def blot(reg, cx, cy, a, b, col, t=0.0):
        x0, y0, x1, y1 = reg
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        u = ((xx - cx) * math.cos(t) + (yy - cy) * math.sin(t)) / a
        v = (-(xx - cx) * math.sin(t) + (yy - cy) * math.cos(t)) / b
        m = u * u + v * v < 1
        sub = img[y0:y1, x0:x1]
        sub[m] = col

    # flowers: cream paper, thin green stems, small pink / yellow / white blossoms (the small shelf frame)
    R = PRINTS['flowers']
    img[R[1]:R[3], R[0]:R[2]] = _hex('#efe9dc')
    for k in range(7):
        bx = 20 + k * 15 + rng.integers(-4, 5)
        top = int(rng.integers(30, 80))
        for y in range(top, 150):
            x = int(bx + 6 * math.sin(y / 17 + k))
            img[y, x:x + 2] = _hex('#5d7a3a')
        for _ in range(3):
            fy = top + int(rng.integers(0, 40))
            fx = int(bx + 6 * math.sin(fy / 17 + k))
            col = _hex(['#d77a8f', '#e9c24a', '#f6f2ea', '#b55a74'][int(rng.integers(0, 4))])
            for p in range(5):
                ang = 2 * math.pi * p / 5
                blot(R, fx + 5 * math.cos(ang), fy + 5 * math.sin(ang), 4, 2.5, col, ang)
            blot(R, fx, fy, 2, 2, _hex('#c98f2a'))
        blot(R, bx + 8, 120, 9, 3, _hex('#6f8c46'), .6)
    # botanical: dark olive ground, lighter leaves and a pale bloom (the long shelf frame)
    R = PRINTS['botanical']
    yy = np.arange(160)[:, None, None] / 160
    img[0:160, 128:256] = _hex('#3e4a2c') * (.8 + .3 * yy)
    for k in range(16):
        blot(R, 128 + rng.uniform(15, 113), rng.uniform(15, 150), rng.uniform(14, 30), rng.uniform(5, 9),
             _hex(['#6f7f3a', '#8c9a55', '#55663a', '#a28a52'][k % 4]), rng.uniform(0, math.pi))
    blot(R, 192, 70, 16, 16, _hex('#e8dcc2'))
    blot(R, 192, 70, 6, 6, _hex('#c79a4a'))
    # photos: people on a beach / a city at dusk, as soft colour fields
    R = PRINTS['photo_a']
    img[160:288, 0:128] = np.linspace(_hex('#8fb0c8'), _hex('#d8c7a4'), 128)[:, None, :]
    blot(R, 45, 215, 12, 30, _hex('#2b2a30'))
    blot(R, 45, 178, 9, 9, _hex('#c89a7a'))
    blot(R, 82, 222, 12, 26, _hex('#6a3a3a'))
    blot(R, 82, 190, 8, 8, _hex('#c89a7a'))
    R = PRINTS['photo_b']
    img[160:288, 128:256] = np.linspace(_hex('#3a4a6a'), _hex('#c78a5a'), 128)[:, None, :]
    for k in range(9):
        h = int(rng.integers(20, 70))
        x = 132 + k * 14
        img[288 - h:288, x:x + 11] = _hex('#22242c')
    # sign: white painted wood with dark lettering
    R = PRINTS['sign']
    img[304:368, 0:256] = _hex('#f2efe8')
    glyphs = {'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
              'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
              'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
              'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX']}
    x, px = 40, 5
    for ch in 'HOME':
        for r, row in enumerate(glyphs[ch]):
            for c, on in enumerate(row):
                if on == 'X':
                    img[315 + r * px:315 + (r + 1) * px, x + c * px:x + (c + 1) * px] = _hex('#2a2a2c')
        x += 6 * px + 13
    img += rng.normal(0, .012, img.shape).astype(np.float32)
    _save_png(path, img)
    return path


def image_material(name, path, kind, normal_strength=1.0):
    """Own image as base colour plus the shared detail roughness + normal maps of a lib kind (M-021 step 2)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = _image(path, True)
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    files = detail_files(kind)
    r = nodes.new('ShaderNodeTexImage'); r.image = _image(files['rough'], False)
    links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
    n = nodes.new('ShaderNodeTexImage'); n.image = _image(files['nor_gl'], False)
    nm = nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength
    links.new(n.outputs['Color'], nm.inputs['Color'])
    links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mat['pbr_kind'] = kind
    return mat


# ---------- mesh builder: game coordinates (x, z plan; y up) → one Blender object ----------

def _axis(h, r, nr, nm):
    """Sorted coordinates from -h to h: nr rounding steps at each end, nm cells in the middle, support loops
    right next to the rounding so flat faces stay flat under smooth shading."""
    r = min(r, h * .999)
    a = [-h + r - r * math.cos(math.pi / 2 * k / nr) for k in range(nr + 1)]
    inner = h - r
    mid = []
    if inner > 1e-4:
        s = min(.002, inner * .1)
        mid = [-inner + s] + [-inner + 2 * inner * k / nm for k in range(1, nm)] + [inner - s]
    return a + mid + [-c for c in reversed(a)]


def _euler(rot):
    return Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')


def _about(rot, pivot):
    """Blender-space transform: rotation rot (Euler tuple or Matrix) about pivot (Blender coords)."""
    if rot is None:
        return Matrix.Identity(4)
    r = rot.to_4x4() if isinstance(rot, Matrix) else _euler(rot)
    p = Vector(pivot)
    return Matrix.Translation(p) @ r @ Matrix.Translation(-p)


class MB:
    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []
        self.uvfix = []          # (face, {vert: uv}): faces with their own UVs (atlas textures), kept by build()

    def _mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _finish(self, new, mat, smooth, rot, pivot, centre):
        verts = {v for f in new for v in f.verts}
        m = Matrix.Translation(Vector(centre))
        if rot is not None and (isinstance(rot, Matrix) or any(rot)):
            r = rot.to_4x4() if isinstance(rot, Matrix) else _euler(rot)
            p = Vector(pivot) if pivot else Vector(centre)
            m = Matrix.Translation(p) @ r @ Matrix.Translation(-p) @ m
        for v in verts:
            v.co = m @ v.co
        idx = self._mi(mat)
        for f in new:
            f.material_index = idx
            f.smooth = smooth

    def _new_faces(self, before):
        return [f for f in self.bm.faces if f not in before]

    def box(self, x0, x1, z0, z1, y0, y1, mat, bev=.003, seg=2, smooth=False, rot=None, pivot=None):
        """Hard box over plan x0..x1, z0..z1, height y0..y1 with bevelled edges. rot = Blender Euler about the
        centre (or pivot, Blender coords)."""
        before = set(self.bm.faces)
        res = bmesh.ops.create_cube(self.bm, size=1.0)
        sx, sy, sz = abs(x1 - x0), abs(z1 - z0), abs(y1 - y0)
        for v in res['verts']:
            v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
        b = min(bev, .45 * min(sx, sy, sz))
        if b > 1e-4:
            edges = list({e for v in res['verts'] for e in v.link_edges})
            bmesh.ops.bevel(self.bm, geom=edges, offset=b, offset_type='OFFSET', segments=seg, profile=.5,
                            affect='EDGES', clamp_overlap=True)
        self._finish(self._new_faces(before), mat, smooth, rot, pivot, ((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2))

    def soft(self, x0, x1, z0, z1, y0, y1, mat, r=.04, nr=3, nm=4, puff=0.0, sag=0.0, wrinkle=0.0, seed=0,
             rot=None, pivot=None, smooth=True):
        """Rounded box (true round edges of radius r, smooth shaded) with optional upholstery: puff bulges every
        face outward, sag pulls the top in, wrinkle adds small fabric folds."""
        before = set(self.bm.faces)
        h = (abs(x1 - x0) / 2, abs(z1 - z0) / 2, abs(y1 - y0) / 2)       # Blender X, Y, Z half sizes
        cs = [_axis(h[i], r, nr, nm) for i in range(3)]
        rr = min(r, *[x * .999 for x in h])
        cache = {}

        def vert(p):
            key = tuple(round(c, 7) for c in p)
            if key not in cache:
                cache[key] = self.bm.verts.new(p)
            return cache[key]

        for i in range(3):
            j, k = [a for a in range(3) if a != i]
            for s in (-1, 1):
                for a in range(len(cs[j]) - 1):
                    for b in range(len(cs[k]) - 1):
                        quad = []
                        for (da, db) in ((0, 0), (1, 0), (1, 1), (0, 1)):
                            p = [0, 0, 0]
                            p[i] = s * h[i]; p[j] = cs[j][a + da]; p[k] = cs[k][b + db]
                            quad.append(vert(p))
                        if s < 0:
                            quad.reverse()
                        if len(set(quad)) == 4:
                            try:
                                self.bm.faces.new(quad)
                            except ValueError:
                                pass
        rnd = random.Random(seed)
        waves = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized() * rnd.uniform(18, 45),
                  rnd.uniform(0, 6.3)) for _ in range(6)]
        for v in cache.values():
            p = v.co
            inner = Vector([max(-(h[a] - rr), min(h[a] - rr, p[a])) for a in range(3)])
            d = p - inner
            n = d.normalized() if d.length > 1e-9 else Vector((0, 0, 1))
            q = inner + n * rr
            t = [inner[a] / (h[a] - rr) if h[a] - rr > 1e-6 else 0 for a in range(3)]
            disp = 0.0
            if puff:
                for a in range(3):
                    o = [b for b in range(3) if b != a]
                    disp += puff * n[a] ** 2 * (1 - t[o[0]] ** 2) * (1 - t[o[1]] ** 2)
            if sag and n.z > 0:
                disp -= sag * n.z ** 2 * (1 - t[0] ** 2) * (1 - t[1] ** 2)
            if wrinkle:
                w = sum(math.sin(k.dot(q) + ph) for k, ph in waves) / 3
                disp += wrinkle * w * (1 - .7 * max(abs(t[0]), abs(t[1]), abs(t[2])) ** 4)
            v.co = q + n * disp
        new = self._new_faces(before)
        bmesh.ops.recalc_face_normals(self.bm, faces=new)
        self._finish(new, mat, smooth, rot, pivot, ((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2))

    def pillow(self, cx, cz, cy, w, h, t, mat, tilt=0.0, nu=22, nv=12, seed=0):
        """Throw pillow facing south (+z): w wide, h tall, t thick, pinched seams and corners, a few folds;
        tilt (deg) leans the top back toward the north."""
        before = set(self.bm.faces)
        rnd = random.Random(seed)
        ph = [rnd.uniform(0, 6.3) for _ in range(4)]
        grid = {}
        for side in (-1, 1):
            for i in range(nu + 1):
                for j in range(nv + 1):
                    u, v = -1 + 2 * i / nu, -1 + 2 * j / nv
                    edge = i in (0, nu) or j in (0, nv)
                    key = (i, j) if edge else (i, j, side)
                    if key in grid:
                        continue
                    f = max(0.0, (1 - abs(u) ** 2.2)) ** .45 * max(0.0, (1 - abs(v) ** 2.2)) ** .45
                    fold = .12 * math.sin(5 * u + 2 * v + ph[0]) * math.sin(3 * v + ph[1]) * f
                    x = u * w / 2 * (1 - .07 * v * v)
                    z = v * h / 2 * (1 - .07 * u * u)
                    y = side * (t / 2) * (f + fold) * (1 if not edge else 0)
                    grid[key] = self.bm.verts.new((x, y, z))
            for i in range(nu):
                for j in range(nv):
                    def g(a, b):
                        return grid[(a, b)] if (a in (0, nu) or b in (0, nv)) else grid[(a, b, side)]
                    q = [g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)]
                    if side > 0:
                        q.reverse()
                    self.bm.faces.new(q)
        new = self._new_faces(before)
        bmesh.ops.recalc_face_normals(self.bm, faces=new)
        if sum(f.calc_center_median().dot(f.normal) * f.calc_area() for f in new) < 0:    # inside out (M-021)
            bmesh.ops.reverse_faces(self.bm, faces=new)
        self._finish(new, mat, True, (math.radians(-tilt), 0, 0), None, (cx, -cz, cy))

    def lathe(self, cx, cz, profile, mat, n=20, y0=0.0, smooth=True, scale=(1, 1), rot=None, pivot=None):
        """Surface of revolution about a vertical axis: profile = [(radius, height)] bottom to top
        (radius 0 closes an end)."""
        before = set(self.bm.faces)
        rings = []
        for (r, y) in profile:
            if r < 1e-6:
                rings.append([self.bm.verts.new((0, 0, y))])
            else:
                rings.append([self.bm.verts.new((r * math.cos(2 * math.pi * k / n) * scale[0],
                                                 r * math.sin(2 * math.pi * k / n) * scale[1], y)) for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            if len(a) == 1 and len(b) == 1:
                continue
            for k in range(n):
                k2 = (k + 1) % n
                if len(a) == 1:
                    self.bm.faces.new((a[0], b[k], b[k2]))
                elif len(b) == 1:
                    self.bm.faces.new((a[k], a[k2], b[0]))
                else:
                    self.bm.faces.new((a[k], a[k2], b[k2], b[k]))
        new = self._new_faces(before)
        bmesh.ops.recalc_face_normals(self.bm, faces=new)
        self._finish(new, mat, smooth, rot, pivot, (cx, -cz, y0))

    def tube(self, pts, radius, mat, n=8, cap=True, smooth=True):
        """Tube through game points [(x, z, y)]; radius is a number or one per point."""
        before = set(self.bm.faces)
        P = [Vector((x, -z, y)) for (x, z, y) in pts]
        R = radius if isinstance(radius, (list, tuple)) else [radius] * len(P)
        rings = []
        prev_n = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if prev_n is None:
                ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
                nrm = t.cross(ref).normalized()
            else:
                nrm = (prev_n - t * prev_n.dot(t)).normalized()
            prev_n = nrm
            bn = t.cross(nrm)
            rings.append([self.bm.verts.new(p + (nrm * math.cos(2 * math.pi * k / n) + bn * math.sin(2 * math.pi * k / n)) * R[i])
                          for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n):
                self.bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        if cap:
            self.bm.faces.new(rings[0])
            self.bm.faces.new(list(reversed(rings[-1])))
        new = self._new_faces(before)
        bmesh.ops.recalc_face_normals(self.bm, faces=new)
        self._finish(new, mat, smooth, None, None, (0, 0, 0))

    def extrude_x(self, x0, x1, prof, mat, smooth=False):
        """Prism along game x from a closed, convex-ish cross-section prof = [(z, y)] (counter-clockwise)."""
        before = set(self.bm.faces)
        a = [self.bm.verts.new((x0, -z, y)) for z, y in prof]
        b = [self.bm.verts.new((x1, -z, y)) for z, y in prof]
        n = len(prof)
        for k in range(n):
            self.bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        self.bm.faces.new(a)
        self.bm.faces.new(list(reversed(b)))
        new = self._new_faces(before)
        bmesh.ops.recalc_face_normals(self.bm, faces=new)
        self._finish(new, mat, smooth, None, None, (0, 0, 0))

    def ellipse_z(self, cx, cy, z, rx, ry, mat, n=32):
        """Flat ellipse in a plane of constant plan z, facing +z (south)."""
        before = set(self.bm.faces)
        res = bmesh.ops.create_circle(self.bm, cap_ends=True, cap_tris=False, segments=n, radius=1.0)
        for v in res['verts']:
            v.co = Vector((v.co.x * rx, 0.0, v.co.y * ry))
        self._finish(self._new_faces(before), mat, False, None, None, (cx, -z, cy))

    def uvface(self, verts, uvs, mat, smooth=False):
        """One face from BMVerts (or Blender-space points) with explicit UVs (atlas textures)."""
        vs = [v if isinstance(v, bmesh.types.BMVert) else self.bm.verts.new(v) for v in verts]
        f = self.bm.faces.new(vs)
        f.material_index = self._mi(mat)
        f.smooth = smooth
        self.uvfix.append((f, dict(zip(vs, uvs))))
        return f

    def image_quad(self, x0, x1, z, y0, y1, rect, mat, rot=None, pivot=None):
        """Picture facing north (-z) on the plane z: rect = (u0, v0, u1, v1) of the image; the viewer's left is +x."""
        T = _about(rot, pivot)
        pts = [T @ Vector(p) for p in ((x1, -z, y0), (x0, -z, y0), (x0, -z, y1), (x1, -z, y1))]
        u0, v0, u1, v1 = rect
        return self.uvface(pts, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], mat)

    def book(self, x0, zf, y0, t, d, h, cell, M, lean=0.0):
        """Hardcover standing on y0 over x0..x0+t, spine (rounded, atlas cell) facing north with its front at plan
        z zf, page block between the covers. lean (rad) > 0 tips the top toward +x about the bottom edge."""
        c, n = .0022, 6
        bulge = min(.005, t * .16)
        u0, v0, u1, v1 = cell
        patch = (u0 + (u1 - u0) * .2, v0 + (v1 - v0) * .43)          # plain background of the cell for the covers
        arc = [(t / 2 - t / 2 * math.cos(math.pi * k / n), bulge - bulge * math.sin(math.pi * k / n)) for k in range(n + 1)]
        arci = [(t / 2 - (t / 2 - c) * math.cos(math.pi * k / n), bulge + .0018 - (bulge - .001) * math.sin(math.pi * k / n))
                for k in range(n + 1)]
        outer = [(0, d)] + arc + [(t, d)]
        inner = [(c, d)] + arci + [(t - c, d)]
        pivot = (x0 + (t if lean > 0 else 0), -(zf + d / 2), y0)
        T = _about((0, lean, 0), pivot) if lean else Matrix.Identity(4)
        V = lambda a, f, y: self.bm.verts.new(T @ Vector((x0 + a, -(zf + f), y0 + y)))
        ob, ot = [V(a, f, 0) for a, f in outer], [V(a, f, h) for a, f in outer]
        ib, it = [V(a, f, 0) for a, f in inner], [V(a, f, h) for a, f in inner]
        faces = []
        P = lambda vs: [patch] * len(vs)
        for i in range(len(outer) - 1):
            q = [ob[i], ob[i + 1], ot[i + 1], ot[i]]
            if 1 <= i <= n:                                  # the spine: u runs east→west as seen from the room
                ua, ub = u1 - (u1 - u0) * (i - 1) / n, u1 - (u1 - u0) * i / n
                faces.append(self.uvface(q, [(ua, v0), (ub, v0), (ub, v1), (ua, v1)], M['spines'], smooth=True))
            else:
                faces.append(self.uvface(q, P(q), M['spines']))
            for q in ([ib[i + 1], ib[i], it[i], it[i + 1]], [ot[i], ot[i + 1], it[i + 1], it[i]],
                      [ob[i + 1], ob[i], ib[i], ib[i + 1]]):
                faces.append(self.uvface(q, P(q), M['spines']))
        for j in (0, -1):
            q = [ob[j], ib[j], it[j], ot[j]]
            faces.append(self.uvface(q, P(q), M['spines']))
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        self.box(x0 + c + .0004, x0 + t - c - .0004, zf + bulge + .003, zf + d - .002, y0 + .003, y0 + h - .003,
                 M['pages'], bev=.001, seg=1, rot=(0, lean, 0) if lean else None, pivot=pivot)

    def frame(self, M, cx, zf, y0, w, h, rect, lean_deg=10.0, mat=None, border=.012, depth=.014):
        """Photo frame standing on y0 (front face at plan z zf), leaning back toward the wall by lean_deg, the
        picture (rect of the prints atlas) recessed behind the moulding."""
        mat = mat or M['frame']
        rot, pivot = (math.radians(lean_deg), 0, 0), (cx, -zf, y0)
        x0, x1, b = cx - w / 2, cx + w / 2, border
        for bx0, bx1, by0, by1 in ((x0, x1, y0, y0 + b), (x0, x1, y0 + h - b, y0 + h),
                                   (x0, x0 + b, y0 + b, y0 + h - b), (x1 - b, x1, y0 + b, y0 + h - b)):
            self.box(bx0, bx1, zf, zf + depth, by0, by1, mat, bev=.0018, seg=2, rot=rot, pivot=pivot)
        self.box(x0 + b - .002, x1 - b + .002, zf + .006, zf + depth - .003, y0 + b - .002, y0 + h - b + .002,
                 M['frame_back'], bev=.0005, seg=1, rot=rot, pivot=pivot)       # 2.5 mm behind the print (M-021)
        self.image_quad(x0 + b, x1 - b, zf + .0035, y0 + b, y0 + h - b, rect, M['prints'], rot=rot, pivot=pivot)

    def build(self, name, col, uv=1.0, parent=None, origin=None):
        for v in self.bm.verts:                     # rest on the floor, not coplanar with it (M-021)
            if abs(v.co.z) < 1e-5:
                v.co.z = .0005
        self.bm.verts.index_update()
        self.bm.faces.index_update()
        fix = [(f.index, {v.index: uv for v, uv in m.items()}) for f, m in self.uvfix if f.is_valid]
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(name, me)
        col.objects.link(ob)
        for m in self.mats:
            me.materials.append(m)
        world_uv(ob, uv)
        if fix:
            data = me.uv_layers[0].data
            for fi, m in fix:
                for li in me.polygons[fi].loop_indices:
                    data[li].uv = m[me.loops[li].vertex_index]
        if origin is not None:                      # game point (x, z, y) → object origin there
            o = Vector((origin[0], -origin[1], origin[2]))
            me.transform(Matrix.Translation(-o))
            ob.location = o
        if parent:
            ob.parent = parent
        return ob


def opening(ob, kind, axis, amount):
    ob['open_kind'] = kind
    ob['open_axis'] = axis
    ob['open_max'] = amount
    return ob


# ---------- imported CC0 models ----------

def clean_model_materials(ob, roughness=.6, alpha=False):
    """Poly Haven glTF materials carry Math/SeparateColor nodes the export drops: keep diffuse (+alpha) and the
    normal map, use a constant roughness."""
    for mat in ob.data.materials:
        if not mat or mat.get('cleaned'):
            continue
        nt = mat.node_tree
        bsdf = next(n for n in nt.nodes if n.bl_idname == 'ShaderNodeBsdfPrincipled')
        diff = nor = rough = None
        for n in list(nt.nodes):
            if n.bl_idname == 'ShaderNodeTexImage' and n.image:
                nm = n.image.name.lower()
                if 'diff' in nm or 'col' in nm:
                    diff = n
                elif 'rough' in nm:
                    rough = n
                elif 'nor' in nm:
                    nor = n
        for n in list(nt.nodes):
            if n.bl_idname not in ('ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeNormalMap',
                                   'ShaderNodeSeparateColor') and n not in (diff, nor, rough):
                nt.nodes.remove(n)
        if diff:
            nt.links.new(diff.outputs['Color'], bsdf.inputs['Base Color'])
            if alpha:
                nt.links.new(diff.outputs['Alpha'], bsdf.inputs['Alpha'])
        bsdf.inputs['Metallic'].default_value = 0.0
        if rough:                                    # keep the model's roughness map (M-021 step 2)
            sep = next((n for n in nt.nodes if n.bl_idname == 'ShaderNodeSeparateColor'), None) \
                or nt.nodes.new('ShaderNodeSeparateColor')
            nt.links.new(rough.outputs['Color'], sep.inputs['Color'])
            nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        else:
            bsdf.inputs['Roughness'].default_value = roughness
        mat['cleaned'] = True


def decimate(ob, ratio):
    mod = ob.modifiers.new('dec', 'DECIMATE')
    mod.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)


def drop_islands(ob, keep):
    """Delete connected parts of a mesh whose centroid fails keep(centroid, mesh_centre)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    centre = sum((v.co for v in bm.verts), Vector()) / max(1, len(bm.verts))
    seen, kill = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        stack, comp = [v], []
        seen.add(v)
        while stack:
            a = stack.pop()
            comp.append(a)
            for e in a.link_edges:
                o = e.other_vert(a)
                if o not in seen:
                    seen.add(o)
                    stack.append(o)
        c = sum((x.co for x in comp), Vector()) / len(comp)
        if not keep(c, centre):
            kill.extend(comp)
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


def plant(ctx, name, x, z, y0, size, ratio):
    ob = import_model('potted_plant_02', ctx.col, name)
    decimate(ob, ratio)
    fit_to(ob, x - size / 2, z - size / 2, size, size, y0=y0)
    clean_model_materials(ob, .55, alpha=True)
    return ob


# ---------- materials ----------

def materials():
    M = {}
    M['desk'] = pbr('liv_desk_wood', 'dark_wood', tint=hex_rgb('#3b2a21'), res='1k', normal_strength=.5)
    M['oak'] = pbr('liv_oak_light', 'oak_veneer_01', tint=hex_rgb('#c4a27a'), normal_strength=.4)
    M['oak_edge'] = pbr('liv_oak_edge', 'oak_veneer_01', tint=hex_rgb('#b8956c'), normal_strength=.3)
    M['truffle'] = pbr('liv_truffle', 'mocha_oak_veneer', tint=hex_rgb('#7d6250'), res='1k', normal_strength=.4)
    M['truffle_dark'] = pbr('liv_truffle_dark', 'mocha_oak_veneer', tint=hex_rgb('#3a2c24'), res='1k', normal_strength=.3)
    M['sofa'] = pbr('liv_sofa_fabric', 'rough_linen', tint=hex_rgb('#2a2b2e'), contrast=.55, res='1k', normal_strength=1.0)
    M['sofa_dark'] = pbr('liv_sofa_base', 'rough_linen', tint=hex_rgb('#1c1c1e'), contrast=.4, res='1k', normal_strength=.6)
    M['rug'] = pbr('liv_rug_shag', 'curly_teddy_natural', tint=hex_rgb('#5c8a2c'), contrast=1.6, res='1k', normal_strength=2.0)
    M['rug_tuft'] = pbr('liv_rug_tuft', 'curly_teddy_natural', tint=hex_rgb('#6a9a32'), contrast=1.2, res='1k', normal_strength=1.2)
    M['leather'] = pbr('liv_chair_leather', 'fabric_leather_02', tint=hex_rgb('#1c1c1e'), contrast=.5, res='1k', normal_strength=.8)
    M['mesh'] = pbr('liv_chair_mesh', 'rough_linen', tint=hex_rgb('#1c1c1d'), contrast=.6, res='1k', normal_strength=1.2)
    M['wicker'] = pbr('liv_storage_lid', 'hessian_380', tint=hex_rgb('#8a6a42'), contrast=.9, res='1k', normal_strength=1.2)
    M['tiger'] = image_material('liv_tiger_print', tiger_print(), 'fabric')
    M['painting'] = image_material('liv_leaf_painting', leaf_painting(), 'fabric', normal_strength=.6)
    M['spines'] = image_material('liv_book_spines', spine_atlas(), 'paper')
    M['prints'] = image_material('liv_shelf_prints', shelf_prints(), 'paper', normal_strength=.5)
    M['stone'] = pbr('liv_stone_beige', 'clay_plaster', tint=hex_rgb('#cfc4b1'), contrast=.8, res='1k', normal_strength=1.0)
    # Flat colours → lib detail kinds (M-021 step 2): colour kept, the kind adds roughness + normal maps.
    # Whites ≤ #e6e6e2, blacks ≥ #1c1c1c (the bake).
    K = lambda name, kind, c, **kw: pbr(name, colour=hex_rgb(c), kind=kind, **kw)
    M['canvas_edge'] = K('liv_canvas_edge', 'fabric', '#1d2a1e')
    M['black'] = K('liv_black_plastic', 'plastic_matte', '#1c1c1d')
    M['graphite'] = K('liv_graphite', 'plastic_matte', '#2b2c2e')
    M['keycap'] = K('liv_keycap', 'plastic_matte', '#1e1f21')
    M['screen'] = K('liv_screen', 'glass', '#1c1c1e')
    M['metal'] = K('liv_metal_dark', 'metal_brushed', '#3a3a3c', metallic=1.0)
    M['steel'] = K('liv_steel', 'metal_brushed', '#b9b9b6', metallic=1.0)
    M['chrome'] = K('liv_chrome', 'metal_brushed', '#d8d8d8', metallic=1.0, normal_strength=.4)
    M['mirror'] = pbr('liv_mirror', colour=hex_rgb('#eef0f0'), roughness=.02, metallic=1.0)    # step 4 (reflections)
    M['glass'] = K('liv_cabinet_glass', 'glass', '#e0e6e6', alpha=.15)
    M['ac'] = K('liv_ac_white', 'plastic_matte', '#e4e2da')
    M['ac_vent'] = K('liv_ac_vent', 'plastic_matte', '#a9a79e')
    M['ac_dark'] = K('liv_ac_dark', 'plastic_gloss', '#4a4a48')
    M['white'] = K('liv_white_ceramic', 'ceramic', '#e4e3de')
    M['pot'] = K('liv_plant_pot', 'ceramic', '#d9d4ca')
    M['frame'] = K('liv_frame_black', 'painted', '#1d1b1a')
    M['photo'] = K('liv_photo', 'paper', '#9fb3c0')
    M['pages'] = K('liv_book_pages', 'paper', '#e4dcc7')
    M['frame_back'] = K('liv_frame_back', 'cardboard', '#c9c4b8')
    M['frame_white'] = K('liv_frame_white', 'painted', '#e4e2dd')
    M['sign_wood'] = K('liv_sign_wood', 'painted', '#e4e1d9')
    M['smoke_glass'] = K('liv_smoke_glass', 'glass', '#2a2422')
    M['candle'] = K('liv_candle', 'plastic_matte', '#e2dac4')
    M['wick'] = K('liv_wick', 'fabric', '#1c1a18')
    M['red_glaze'] = K('liv_red_glaze', 'ceramic', '#b2341f')
    M['orange_glaze'] = K('liv_orange_glaze', 'ceramic', '#d0682a')
    M['lime'] = K('liv_lime_pot', 'ceramic', '#b9c44a')
    M['lamp_metal'] = K('liv_lamp_metal', 'metal_brushed', '#6a5a45', metallic=1.0)
    M['lamp_glass'] = K('liv_lamp_glass', 'plastic_gloss', '#e4e1dc', emission=(hex_rgb('#fff0dc'), .5))
    M['bulb'] = K('liv_bulb', 'glass', '#e6e2da', emission=(hex_rgb('#ffe4bc'), 6.0))
    books = ['#8e2b25', '#1f3552', '#e0d8c7', '#262626', '#3f6a3a', '#c7752a', '#e4e1d9', '#6b4a32', '#7d1f3f', '#2f5f7f']
    M['books'] = [K(f'liv_book_{i}', 'paper', c) for i, c in enumerate(books)]
    return M


# ---------- furniture ----------

def bar_handle(m, cx, cz_front, cy, length, mat, vertical=False, standoff=.025, r=.006):
    """U-shaped bar handle on a front facing north (-z): standoffs go from the front toward -z."""
    z0, z1 = cz_front, cz_front - standoff
    if vertical:
        pts = [(cx, z0, cy - length / 2), (cx, z1, cy - length / 2), (cx, z1, cy + length / 2), (cx, z0, cy + length / 2)]
    else:
        pts = [(cx - length / 2, z0, cy), (cx - length / 2, z1, cy), (cx + length / 2, z1, cy), (cx + length / 2, z0, cy)]
    m.tube(pts, r, mat, n=8)


def desk(ctx, M, b):
    """Dark-wood computer desk with a PC compartment, monitor, keyboard, mouse and small items; the black office
    chair tucked under it. The chair's backrest must stay in the footprint, so the top is 50 cm deep."""
    x0, x1, z0 = b['x'], b['x'] + b['w'], b['z']
    D0, D1 = z0 + .01, z0 + .51
    m = MB()
    W = M['desk']
    m.box(x0 + .01, x1 - .01, D0, D1, .722, .75, W, bev=.004)
    m.box(x0 + .02, x0 + .038, D0 + .02, D1 - .015, 0, .722, W, bev=.002)
    m.box(x1 - .038, x1 - .02, D0 + .02, D1 - .015, 0, .722, W, bev=.002)
    m.box(x0 + .038, x1 - .038, D0 + .02, D0 + .036, .30, .722, W, bev=.002)
    px = x1 - .46
    m.box(px, px + .018, D0 + .036, D1 - .015, 0, .722, W, bev=.002)
    m.box(px + .018, x1 - .038, D0 + .036, D1 - .015, .07, .088, W, bev=.002)
    m.box(px + .018, x1 - .038, D0 + .036, D1 - .015, .50, .518, W, bev=.002)
    m.box(px + .018, x1 - .038, D1 - .06, D1 - .015, 0, .07, W, bev=.002)               # kick plate
    # PC tower with front details
    tx0, tx1 = px + .07, px + .27
    m.soft(tx0, tx1, D0 + .06, D1 - .05, .088, .50, M['black'], r=.008, nr=2, nm=1)
    m.box(tx0 + .02, tx1 - .02, D1 - .0525, D1 - .0475, .14, .47, M['graphite'], bev=.002)
    m.lathe(tx1 - .05, D1 - .0475, [(0, 0), (.009, 0), (.009, .004), (0, .004)], M['steel'], n=14, y0=.44,
            rot=(math.radians(90), 0, 0), pivot=(tx1 - .05, -(D1 - .0475), .44))
    # Printer / multifunction box on the shelf
    m.soft(px + .04, px + .40, D0 + .08, D1 - .06, .518, .64, M['graphite'], r=.012, nr=2, nm=1)
    m.box(px + .06, px + .38, D1 - .062, D1 - .0565, .60, .625, M['black'], bev=.001)
    # Monitor 24": oval foot, neck, thin panel with a bezel and a housing behind
    mx = x0 + .72
    m.lathe(mx, D0 + .15, [(0, 0), (.11, 0), (.112, .006), (.10, .012), (0, .013)], M['black'], n=24, y0=.75,
            scale=(1, .6))
    m.soft(mx - .028, mx + .028, D0 + .11, D0 + .14, .755, 1.0, M['black'], r=.01, nr=2, nm=1, rot=(math.radians(-6), 0, 0))
    m.soft(mx - .12, mx + .12, D0 + .135, D0 + .17, .90, 1.14, M['black'], r=.02, nr=2, nm=1)      # housing
    m.soft(mx - .272, mx + .272, D0 + .165, D0 + .182, .84, 1.17, M['black'], r=.005, nr=2, nm=2)
    m.box(mx - .262, mx + .262, D0 + .1805, D0 + .1842, .855, 1.16, M['screen'], bev=0)
    m.box(mx + .23, mx + .245, D0 + .182, D0 + .1835, .845, .85, M['steel'], bev=0)             # power led
    # Keyboard with keycaps
    kz0, kz1 = D1 - .20, D1 - .055
    m.soft(mx - .225, mx + .225, kz0, kz1, .75, .772, M['graphite'], r=.006, nr=2, nm=1)
    rows = [(15, .0), (15, .0), (14, .009), (13, .014), (12, .02)]
    pitch = .0285
    for ri, (nk, off) in enumerate(rows):
        kz = kz0 + .02 + ri * pitch
        for k in range(nk):
            kx = mx - .2 + off + k * pitch
            if kx + pitch > mx + .215:
                break
            m.box(kx, kx + pitch - .004, kz, kz + pitch - .004, .772, .782, M['keycap'], bev=.0015, seg=1)
    m.box(mx - .07, mx + .09, kz0 + .02 + 5 * pitch, kz0 + .02 + 6 * pitch - .004, .772, .782, M['keycap'], bev=.0015, seg=1)
    # Mouse pad and mouse
    m.box(mx + .30, mx + .52, D1 - .24, D1 - .04, .75, .753, M['black'], bev=.0015, seg=1)
    m.soft(mx + .385, mx + .445, D1 - .19, D1 - .08, .753, .785, M['black'], r=.016, nr=3, nm=1, puff=.006)
    # Router with antennas (left), speaker, phone charger dock, mug (right)
    m.soft(x0 + .06, x0 + .28, D0 + .06, D0 + .20, .75, .785, M['black'], r=.01, nr=2, nm=1)
    for dx in (.08, .26):
        m.tube([(x0 + dx, D0 + .07, .78), (x0 + dx, D0 + .055, .95)], [.007, .005], M['black'], n=8)
    m.lathe(x1 - .30, D0 + .12, [(0, 0), (.045, 0), (.047, .01), (.047, .16), (.04, .18), (0, .182)], M['white'], n=20, y0=.75)
    m.lathe(x1 - .30, D0 + .166, [(0, 0), (.025, 0), (.025, .003), (0, .003)], M['ac_vent'], n=16, y0=.85,
            rot=(math.radians(90), 0, 0), pivot=(x1 - .30, -(D0 + .166), .85))
    m.soft(x1 - .175, x1 - .06, D0 + .20, D0 + .30, .75, .78, M['white'], r=.01, nr=2, nm=1)   # clear of the mouse pad
    m.lathe(x1 - .10, D1 - .12, [(0, 0), (.032, 0), (.037, .004), (.04, .095), (.036, .095), (.034, .006), (0, .006)],
            M['white'], n=20, y0=.75)
    m.tube([(x1 - .06, D1 - .12, .77), (x1 - .045, D1 - .12, .78), (x1 - .045, D1 - .12, .82), (x1 - .06, D1 - .12, .83)],
           .005, M['white'], n=6)
    ob = m.build(f'{ROOM}__livingDesk', ctx.col, uv=1.0)
    ctx.furniture(ob, 'livingDesk')
    office_chair(ctx, M, ob, x0 + .56, D1 - .23, D1)
    return ob


def office_chair(ctx, M, parent, cx, cz, desk_front):
    """Black office chair facing north, pushed in: padded seat and backrest, 5-star base with casters."""
    c = MB()
    for k in range(5):
        a = math.radians(k * 72 + 18)
        ex, ez = cx + .25 * math.cos(a), cz - .25 * math.sin(a)
        c.tube([(cx, cz, .10), (cx + .12 * math.cos(a), cz - .12 * math.sin(a), .095), (ex, ez, .075)],
               [.022, .018, .014], M['black'], n=8)
        c.lathe(ex, ez, [(0, 0), (.022, 0), (.026, .02), (.022, .045), (0, .045)], M['black'], n=12, y0=0,
                scale=(1, .55), rot=(0, 0, -a), pivot=(ex, -ez, 0))
        c.tube([(ex, ez, .045), (ex, ez, .075)], .006, M['metal'], n=6)
    c.lathe(cx, cz, [(0, .07), (.04, .07), (.045, .11), (.03, .16), (.026, .30), (0, .30)], M['black'], n=16)
    c.lathe(cx, cz, [(0, .30), (.018, .30), (.018, .40), (0, .40)], M['chrome'], n=12)
    c.soft(cx - .10, cx + .10, cz - .11, cz + .11, .38, .415, M['black'], r=.008, nr=2, nm=1)
    c.soft(cx - .25, cx + .25, cz - .23, cz + .22, .41, .50, M['leather'], r=.04, nr=3, nm=4, puff=.012, sag=.006,
           wrinkle=.0015, seed=3)
    bz = desk_front + .008                                          # backrest just in front of the desk edge
    c.tube([(cx, cz + .12, .42), (cx, bz + .03, .43), (cx, bz + .045, .56)], .016, M['black'], n=8)
    c.soft(cx - .23, cx + .23, bz, bz + .07, .52, 1.14, M['leather'], r=.035, nr=3, nm=4, puff=.012, wrinkle=.0015,
           seed=4, rot=(math.radians(3), 0, 0), pivot=(cx, -(bz + .04), .52))
    c.soft(cx - .16, cx + .16, bz + .002, bz + .07, 1.06, 1.20, M['leather'], r=.035, nr=3, nm=2, puff=.01, seed=5,
           rot=(math.radians(3), 0, 0), pivot=(cx, -(bz + .04), .52))
    for s in (-1, 1):
        ax = cx + s * .275
        c.tube([(cx + s * .18, cz + .05, .42), (ax, cz + .05, .44), (ax, cz + .02, .64)], .012, M['black'], n=8)
        c.soft(ax - .028, ax + .028, cz - .16, cz + .13, .635, .665, M['black'], r=.012, nr=2, nm=2)
    c.build(f'{ROOM}__livingDesk__chair', ctx.col, uv=2.0, parent=parent)


def sofa(ctx, M, b):
    """Black fabric sofa bed (folded) with padded track arms, two seat and two back cushions, chrome feet and
    two leopard-print cushions."""
    x0, x1 = b['x'] + .008, b['x'] + b['w'] - .008
    zb, zf = b['z'] + .012, b['z'] + b['d'] - .008
    m = MB()
    F, FD = M['sofa'], M['sofa_dark']
    for lx in (x0 + .08, x1 - .08):
        for lz in (zb + .09, zf - .09):
            m.lathe(lx, lz, [(0, 0), (.016, 0), (.02, .035), (.024, .045), (0, .045)], M['chrome'], n=12)
    m.box(x0 + .05, x1 - .05, zb + .05, zf - .06, .04, .14, FD, bev=.01)
    aw = .21
    for k, ax0 in enumerate((x0, x1 - aw)):
        m.soft(ax0, ax0 + aw, zb, zf, .12, .60, F, r=.07, nr=3, nm=5, puff=.008, wrinkle=.0015, seed=10 + k)
    ix0, ix1 = x0 + aw - .005, x1 - aw + .005
    m.soft(ix0, ix1, zb, zb + .24, .12, .56, F, r=.05, nr=3, nm=6, puff=.006, seed=12)                # back frame
    m.soft(ix0, ix1, zb + .20, zf - .01, .12, .355, FD, r=.035, nr=2, nm=6, seed=13)                 # bed box
    half = (ix1 - ix0) / 2
    for k in range(2):
        a, e = ix0 + k * half + .006, ix0 + (k + 1) * half - .006
        m.soft(a, e, zb + .24, zf, .345, .50, F, r=.06, nr=3, nm=6, puff=.012, sag=.02, wrinkle=.0025, seed=20 + k)
        m.soft(a, e, zb + .08, zb + .33, .43, .82, F, r=.08, nr=3, nm=6, puff=.022, wrinkle=.003, seed=30 + k,
               rot=(math.radians(-9), 0, 0))
    ob = m.build(f'{ROOM}__livingSofa', ctx.col, uv=1.5)
    ctx.furniture(ob, 'livingSofa')
    p = MB()
    for k in range(2):
        cx = ix0 + (k + .5) * half
        p.pillow(cx, zb + .43, .70, half - .10, .40, .16, M['tiger'], tilt=16 + 3 * k, seed=40 + k)
    p.build(f'{ROOM}__livingSofa__cushions', ctx.col, uv=2.6, parent=ob)
    return ob


def wardrobe(ctx, M, b):
    """Light oak wardrobe column, front to the south: two tall doors (mirror oval on the left one) and two top
    flaps, all hinged child objects. The collider is 56 cm wide (the real one is ~90 cm): modelled to it."""
    x0, x1, z0, z1 = b['x'] + .004, b['x'] + b['w'] - .004, b['z'] + .004, b['z'] + b['d'] - .004
    H = 2.0
    O = M['oak']
    zc = z1 - .02                                     # carcass front
    m = MB()
    m.box(x0, x0 + .018, z0, zc, .06, H - .02, O, bev=.002)
    m.box(x1 - .018, x1, z0, zc, .06, H - .02, O, bev=.002)
    m.box(x0 - .003, x1 + .003, z0, zc + .002, H - .02, H, O, bev=.003)          # top with a small overhang
    m.box(x0 + .018, x1 - .018, z0 + .006, zc, .06, .078, O, bev=.002)          # in front of the back panel
    m.box(x0 + .018, x1 - .018, z0 + .006, zc, 1.60, 1.618, O, bev=.002)
    m.box(x0 + .018, x1 - .018, z0, z0 + .006, .078, H - .02, M['oak_edge'], bev=0)
    m.box(x0 + .03, x1 - .03, z0 + .02, zc - .04, 0, .06, M['truffle_dark'], bev=.002)
    m.box(x0 + .018, x1 - .018, z0 + .03, zc - .03, 1.15, 1.168, O, bev=.002)    # inner shelf
    m.tube([(x0 + .02, z0 + .30, 1.55), (x1 - .02, z0 + .30, 1.55)], .01, M['steel'], n=8)  # hanging rail
    ob = m.build(f'{ROOM}__livingWardrobe', ctx.col, uv=1.0)
    ctx.furniture(ob, 'livingWardrobe')
    gap, t = .003, .019
    mid = (x0 + x1) / 2
    doors = [('door_left', x0 + gap, mid - gap / 2, .065, 1.60, x0 + gap, -100),
             ('door_right', mid + gap / 2, x1 - gap, .065, 1.60, x1 - gap, 100),
             ('flap_left', x0 + gap, mid - gap / 2, 1.603, H - .023, x0 + gap, -100),
             ('flap_right', mid + gap / 2, x1 - gap, 1.603, H - .023, x1 - gap, 100)]
    for name, a, e, y0, y1, hinge_x, ang in doors:
        d = MB()
        d.box(a, e, zc, zc + t, y0, y1, O, bev=.0025)
        inner = mid - .035 if a < mid else mid + .035
        if y1 < 1.61:
            d.tube([(inner, zc + t, .95), (inner, zc + t + .025, .95), (inner, zc + t + .025, 1.17), (inner, zc + t, 1.17)],
                   .006, M['steel'], n=8)
        else:
            d.lathe(inner, zc + t, [(0, 0), (.009, 0), (.011, .012), (.008, .022), (0, .024)], M['steel'], n=12, y0=1.75,
                    rot=(math.radians(90), 0, 0), pivot=(inner, -(zc + t), 1.75))    # out of the flap (south)
        if name == 'door_left':
            ccx = (a + e) / 2 - .012
            for rx, ry, b0, th, mat in ((.101, .426, 0, .0025, M['oak_edge']), (.095, .42, .0025, .005, M['mirror'])):
                d.lathe(ccx, zc + t, [(0, b0), (1, b0), (1, th), (0, th)], mat, n=40, y0=1.05, smooth=False,
                        scale=(rx, ry), rot=(math.radians(90), 0, 0), pivot=(ccx, -(zc + t), 1.05))
        for hy in (y0 + .1, y1 - .1):                  # hinge knuckles
            d.lathe(hinge_x + (.004 if ang < 0 else -.004), zc + t - .002, [(0, 0), (.004, 0), (.004, .045), (0, .045)],
                    M['steel'], n=8, y0=hy - .022)
        door = d.build(f'{ROOM}__livingWardrobe__open_{name}', ctx.col, uv=1.0, parent=ob,
                       origin=(hinge_x, zc + t / 2, y0))
        opening(door, 'hinge', 'z', ang)
    return ob


def rug(ctx, M, b):
    """Green shag rug: a soft pile surface with random clumps plus thousands of loose tufts (max 3 cm)."""
    import numpy as np
    x0, x1, z0, z1 = b['x'] + .01, b['x'] + b['w'] - .01, b['z'] + .01, b['z'] + b['d'] - .01
    step = .02
    nx, nz = int((x1 - x0) / step), int((z1 - z0) / step)
    rng = np.random.default_rng(3)
    hgt = rng.uniform(0, 1, (nz + 1, nx + 1))
    for _ in range(2):
        hgt = (hgt + np.roll(hgt, 1, 0) + np.roll(hgt, -1, 0) + np.roll(hgt, 1, 1) + np.roll(hgt, -1, 1)) / 5
    hgt = (hgt - hgt.min()) / (hgt.max() - hgt.min())
    bm = bmesh.new()
    grid = {}
    for j in range(nz + 1):
        for i in range(nx + 1):
            border = min(i, j, nx - i, nz - j)
            y = .0135 + .008 * hgt[j, i]
            if border == 0:
                y = .0055
            elif border == 1:
                y *= .8
            jx = 0 if border == 0 else rng.uniform(-.004, .004)
            jz = 0 if border == 0 else rng.uniform(-.004, .004)
            grid[i, j] = bm.verts.new((x0 + (x1 - x0) * i / nx + jx, -(z0 + (z1 - z0) * j / nz + jz), y))
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[i, j], grid[i, j + 1], grid[i + 1, j + 1], grid[i + 1, j]))
    ring = [grid[i, 0] for i in range(nx + 1)] + [grid[nx, j] for j in range(1, nz + 1)] + \
           [grid[i, nz] for i in range(nx - 1, -1, -1)] + [grid[0, j] for j in range(nz - 1, 0, -1)]
    low = [bm.verts.new((v.co.x, v.co.y, .0015)) for v in ring]            # 1.5 mm above the floor (M-021)
    for k in range(len(ring)):
        k2 = (k + 1) % len(ring)
        try:
            bm.faces.new((ring[k], low[k], low[k2], ring[k2]))
        except ValueError:
            pass
    for f in bm.faces:
        f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    # A nearly level pile face far from the origin can share the floor's plane key in tools/blender/audit.py
    # (n·p ≈ 0 although it is 15 mm up): triangulate (as the export does) and tip those few faces a little more.
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for _ in range(6):
        bad = [f for f in bm.faces if abs(f.normal.x) < .006 and abs(f.normal.y) < .006 and abs(f.normal.dot(f.calc_center_median())) < .003]
        if not bad:
            break
        for f in bad:
            f.verts[0].co.z += .0015
        bm.normal_update()
    # loose tufts: thin leaning blades sticking out of the pile; their own decor object whose lightmap UVs are
    # copied from the pile underneath (tools/blender/bake.py lightmap_from), so 9k slivers do not fill the atlas.
    pile = bm
    bm = bmesh.new()
    tuft_faces = []
    for _ in range(9000):
        x, z = rng.uniform(x0 + .02, x1 - .02), rng.uniform(z0 + .02, z1 - .02)
        a = rng.uniform(0, 2 * math.pi)
        lean = rng.uniform(.004, .012)
        w = rng.uniform(.004, .008)
        base = .0135
        top = rng.uniform(.0235, .03)
        ca, sa = math.cos(a), math.sin(a)
        v1 = bm.verts.new((x - w * sa, -z - w * ca, base))
        v2 = bm.verts.new((x + w * sa, -z + w * ca, base))
        v3 = bm.verts.new((x + lean * ca, -z + lean * sa, top))
        tuft_faces.append(bm.faces.new((v1, v2, v3)))
    tufts_me = bpy.data.meshes.new(f'{ROOM}__decor__rug_tufts')
    bm.to_mesh(tufts_me)
    bm.free()
    tufts_me.materials.append(M['rug_tuft'])
    for p in tufts_me.polygons:
        p.use_smooth = False
    me = bpy.data.meshes.new(f'{ROOM}__livingRug')
    pile.to_mesh(me)
    pile.free()
    me.materials.append(M['rug'])
    ob = bpy.data.objects.new(f'{ROOM}__livingRug', me)
    ctx.col.objects.link(ob)
    world_uv(ob, 3.0)                     # ~1 texture tile (0.33 m) per 0.33 m: real pile size
    ctx.furniture(ob, 'livingRug')
    tufts = bpy.data.objects.new(f'{ROOM}__decor__rug_tufts', tufts_me)
    ctx.col.objects.link(tufts)
    world_uv(tufts, 3.0)
    tufts['lightmap_from'] = ob.name
    return ob


def coffee_table(ctx, M, b):
    """Not in the renders: a simple modern low table, light oak top and shelf on black tapered steel legs."""
    x0, x1, z0, z1 = b['x'] + .01, b['x'] + b['w'] - .01, b['z'] + .01, b['z'] + b['d'] - .01
    m = MB()
    m.soft(x0, x1, z0, z1, .41, .45, M['oak'], r=.008, nr=2, nm=3)
    m.soft(x0 + .06, x1 - .06, z0 + .06, z1 - .06, .12, .14, M['oak'], r=.005, nr=2, nm=3)
    for lx in (x0 + .045, x1 - .045):
        for lz in (z0 + .045, z1 - .045):
            m.tube([(lx, lz, 0), (lx, lz, .41)], [.011, .016], M['metal'], n=10)
            m.lathe(lx, lz, [(0, 0), (.013, 0), (.013, .006), (0, .006)], M['black'], n=10)
    m.box(x0 + .25, x0 + .46, z0 + .2, z0 + .35, .45, .456, M['books'][5], bev=.001, seg=1, rot=(0, 0, .15))   # magazine
    m.lathe(x1 - .25, z0 + .3, [(0, 0), (.04, 0), (.06, .02), (.075, .055), (.07, .055), (.055, .022), (0, .006)],
            M['white'], n=24, y0=.45)
    ob = m.build(f'{ROOM}__coffeeTable', ctx.col, uv=1.0)
    ctx.furniture(ob, 'coffeeTable')
    return ob


def tv_unit(ctx, M, b):
    """Low walnut/truffle TV unit: four drawers (opening children) left and right, open middle niche, 43" TV on a
    pedestal stand. The collider is 2.85 m long (x 8.152..11.0); the unit is 1.8 m with the glass display cabinet
    beside it, both clear of the pilaster at x 11.03."""
    x0, x1 = TV_X
    zf, zb = b['z'] + .02, b['z'] + b['d'] - .016    # carcass front (north), back 4 mm clear of the skirting
    m = MB()
    T, TD = M['truffle'], M['truffle_dark']
    t = .018
    m.box(x0 + .04, x1 - .04, zf + .04, zb - .03, 0, .045, M['black'], bev=.002)
    m.box(x0 - .004, x1 + .004, zf - .022, zb, .435, .46, T, bev=.004)
    m.box(x0, x1, zf, zb, .045, .062, T, bev=.002)
    for sx in (x0, x1 - t):
        m.box(sx, sx + t, zf, zb, .062, .435, T, bev=.002)
    m.box(x0 + t, x1 - t, zb - .008, zb, .062, .435, TD, bev=0)
    c = (x1 - x0) / 3
    for dx in (x0 + c, x0 + 2 * c):
        m.box(dx - t / 2, dx + t / 2, zf, zb - .008, .062, .435, T, bev=.002)     # up to the back panel (M-021)
    m.box(x0 + c + t / 2, x0 + 2 * c - t / 2, zf + .01, zb - .008, .24, .256, T, bev=.002)
    m.box(x0 + t, x0 + c - t / 2, zf + .01, zb - .008, .245, .255, T, bev=.001)           # drawer runners shelf
    m.box(x0 + 2 * c + t / 2, x1 - t, zf + .01, zb - .008, .245, .255, T, bev=.001)
    nx = (x0 + x1) / 2
    m.soft(nx - .19, nx + .19, zf + .05, zf + .31, .062, .13, M['black'], r=.006, nr=2, nm=2)       # receiver
    m.box(nx - .16, nx + .16, zf + .047, zf + .052, .09, .115, M['graphite'], bev=.001, seg=1)    # 3 mm proud
    m.lathe(nx + .12, zf + .047, [(0, 0), (.015, 0), (.015, .006), (0, .006)], M['steel'], n=14, y0=.10,
            rot=(math.radians(-90), 0, 0), pivot=(nx + .12, -(zf + .047), .10))      # out of the front (north)
    m.soft(nx - .14, nx + .14, zf + .07, zf + .28, .256, .29, M['graphite'], r=.006, nr=2, nm=2)    # set-top box
    # TV 43": pedestal, slim panel with bezel, housing behind
    tz = zf + .18
    m.soft(nx - .17, nx + .17, tz - .07, tz + .10, .46, .475, M['graphite'], r=.006, nr=2, nm=2)
    m.soft(nx - .035, nx + .035, tz + .03, tz + .055, .47, .60, M['graphite'], r=.008, nr=2, nm=1)
    m.soft(nx - .487, nx + .487, tz + .01, tz + .03, .53, 1.10, M['black'], r=.004, nr=2, nm=3)
    m.soft(nx - .30, nx + .30, tz + .028, tz + .07, .62, .98, M['black'], r=.02, nr=2, nm=2)
    m.box(nx - .479, nx + .479, tz + .0075, tz + .0105, .542, 1.092, M['screen'], bev=0)     # 2.5 mm proud
    m.box(nx - .03, nx + .03, tz + .006, tz + .009, .532, .538, M['steel'], bev=0)               # logo
    ob = m.build(f'{ROOM}__livingTvUnit', ctx.col, uv=1.0)
    ctx.furniture(ob, 'livingTvUnit')
    # Drawers: front with bar handle + a real drawer box behind, sliding north (-z game = +Y Blender).
    g = .003
    k = 0
    for cx0, cx1 in ((x0 + g, x0 + c - t / 2 - g), (x0 + 2 * c + t / 2 + g, x1 - g)):
        for ry0, ry1 in ((.062 + g, .245 - g), (.255 + g, .435 - g)):
            d = MB()
            fz = zf - .002                                # 2 mm gap to the carcass front (M-021)
            d.box(cx0, cx1, fz - .018, fz, ry0, ry1, T, bev=.0025)
            bar_handle(d, (cx0 + cx1) / 2, fz - .018, (ry0 + ry1) / 2, .16, M['steel'], standoff=.022)   # in the footprint
            bx0, bx1, s = cx0 + .02, cx1 - .02, .012
            d.box(bx0, bx0 + s, fz, zb - .03, ry0 + .01, ry1 - .03, TD, bev=.001)
            d.box(bx1 - s, bx1, fz, zb - .03, ry0 + .01, ry1 - .03, TD, bev=.001)
            d.box(bx0 + s, bx1 - s, zb - .044, zb - .032, ry0 + .01, ry1 - .03, TD, bev=.001)
            d.box(bx0 + s, bx1 - s, fz, zb - .044, ry0 + .01, ry0 + .018, TD, bev=.001)
            dr = d.build(f'{ROOM}__livingTvUnit__open_drawer_{k}', ctx.col, uv=1.0, parent=ob,
                         origin=((cx0 + cx1) / 2, fz - .009, (ry0 + ry1) / 2))
            opening(dr, 'drawer', 'y', .28)
            k += 1
    return ob


# ---------- decor ----------

ZW = 4.682                      # inner face of the blue TV wall (south)
TV_X = (8.63, 10.43)            # TV unit, TV centred at 9.53 (photo: cabinet beside it, then a gap to the pilaster)
CAB_X = (10.46, 10.88)          # glass display cabinet; the white pilaster starts at x 11.03


def books_run(m, M, rng, x, x_end, zback, y0, cells, h=(.2, .235), d=(.125, .14), t=(.017, .042)):
    """Upright books from x toward +x (spines north, backs at plan z zback) until x_end; returns (x, last h)."""
    order = list(cells)
    rng.shuffle(order)
    k, last = 0, 0.0
    while True:
        tt = rng.uniform(*t)
        if x + tt > x_end:
            return x, last
        dd, hh = rng.uniform(*d), rng.uniform(*h)
        m.book(x, zback - dd, y0, tt, dd, hh, spine_cell(order[k % len(order)]), M)
        k += 1
        last = hh
        x += tt + rng.uniform(.0004, .0018)


def leaning_book(m, M, x_row, h_row, zback, y0, cell, side, t=.028, h=.215, d=.13, ang=.28):
    """A book tipped onto the end of a row: side=-1 stands west of a row starting at x_row (top leans east),
    side=+1 stands east of a row ending at x_row (top leans west). Returns its outer x."""
    reach = min(h * math.cos(ang), h_row) * math.tan(ang)
    if side < 0:
        x0 = x_row - reach - t
        m.book(x0, zback - .003 - d, y0, t, d, h, spine_cell(cell), M, lean=ang)   # 3 mm off the row's backs
        return x0
    x0 = x_row + reach
    m.book(x0, zback - .003 - d, y0, t, d, h, spine_cell(cell), M, lean=-ang)
    return x0 + t


def shelves(ctx, M):
    """Wall shelves on the blue TV wall, as in the bottom-right photo (TV = scale reference): a small floating
    shelf to the east (board with an offset back panel) and the long shelf to the west with the open box shelf
    hung under its west end. Truffle-oak veneer like the TV unit, all 15 cm deep (decor rule)."""
    zw, D, BP = ZW, .15, .018
    T = M['truffle']
    rng = random.Random(7)
    dark, mixed = list(range(12)), list(range(12, 32))

    # Small shelf (east): board 9.93..10.84 at 1.63..1.67, back panel 9.86..10.72 from 1.598 to 1.732.
    m = MB()
    sb0, sb1 = 1.63, 1.67
    m.box(9.93, 10.84, zw - D, zw, sb0, sb1, T, bev=.003)
    m.box(9.86, 10.72, zw - BP, zw, sb1, sb1 + .062, T, bev=.002)
    m.box(9.86, 10.72, zw - BP, zw, sb0 - .032, sb0, T, bev=.002)
    m.box(9.86, 9.93, zw - BP, zw, sb0, sb1, T, bev=.001)
    # smoked-glass bottle at the east end, a beige stone lantern, the flower print, a white figurine
    m.lathe(10.80, zw - .035, [(0, 0), (.019, 0), (.021, .006), (.021, .10), (.016, .125), (.008, .14), (.0075, .162),
                               (.0095, .165), (.009, .17), (0, .17)], M['smoke_glass'], n=20, y0=sb1)
    m.soft(10.655, 10.735, zw - BP - .068, zw - BP - .004, sb1, sb1 + .155, M['stone'], r=.008, nr=2, nm=2)
    m.lathe(10.695, zw - BP - .036, [(0, 0), (.026, 0), (.026, .006), (0, .006)], M['truffle_dark'], n=16, y0=sb1 + .155)
    a = math.radians(9)
    m.frame(M, 10.28, zw - BP - .014 - .24 * math.sin(a) - .003, sb1, .19, .24, prints_rect('flowers'), 9)
    m.lathe(10.01, zw - .06, [(0, 0), (.016, 0), (.018, .02), (.017, .05), (.012, .07), (.015, .082), (.014, .096),
                              (.008, .106), (0, .108)], M['white'], n=16, y0=sb1)
    m.build(f'{ROOM}__decor__shelf_east', ctx.col, uv=1.0)

    # Long shelf (west): board 7.98..9.32 at 1.50..1.54, back panel over its east part; open box under it.
    m = MB()
    L0, L1, ly0, ly1 = 8.04, 9.32, 1.50, 1.54           # west end 5 cm clear of the light switch
    m.box(L0, L1, zw - D, zw, ly0, ly1, T, bev=.003)
    m.box(8.40, 9.30, zw - BP, zw, ly1, ly1 + .062, T, bev=.002)
    B0, B1, by0, by1 = 8.05, 8.92, 1.225, 1.265
    m.box(B0, B1, zw - D, zw, by0, by1, T, bev=.003)
    m.box(B0, B0 + .03, zw - D, zw, by1, ly0, T, bev=.002)
    m.box(B1 - .03, B1, zw - D, zw, by1, ly0, T, bev=.002)
    m.box(8.49, B1 - .03, zw - BP, zw, by1, ly0, T, bev=.001)
    # on the board: the white word sign, a small white ball, the botanical print, the dark red/gold series
    m.soft(9.07, 9.23, zw - BP - .03, zw - BP - .006, ly1, ly1 + .055, M['sign_wood'], r=.004, nr=2, nm=2)
    m.image_quad(9.076, 9.224, zw - BP - .0322, ly1 + .006, ly1 + .049, prints_rect('sign'), M['prints'])
    m.lathe(8.96, zw - .07, [(.012 * math.sin(math.pi * k / 8), .012 - .012 * math.cos(math.pi * k / 8)) for k in range(9)],
            M['white'], n=14, y0=ly1)
    m.frame(M, 8.79, zw - BP - .014 - .18 * math.sin(a) - .003, ly1, .14, .18, prints_rect('botanical'), 9)
    xl = 8.06
    xs = xl + .028 + min(.215 * math.cos(.28), .2) * math.tan(.28)
    leaning_book(m, M, xs, .2, zw - .004, ly1, 0, -1)
    books_run(m, M, rng, xs, 8.37, zw - .004, ly1, dark[1:], h=(.2, .235))
    # in the box: mixed paperbacks with one tipped onto the row, a speaker, a photo cube, a candle, two votives
    xr, hr = books_run(m, M, rng, B0 + .033, 8.405, zw - .004, by1, mixed, h=(.19, .226), d=(.12, .135))
    leaning_book(m, M, xr, hr, zw - .004, by1, 13, +1, h=.205)
    m.soft(8.505, 8.59, zw - BP - .075, zw - BP - .004, by1, by1 + .072, M['black'], r=.008, nr=2, nm=2)
    m.box(8.512, 8.583, zw - BP - .0775, zw - BP - .073, by1 + .008, by1 + .064, M['graphite'], bev=0)
    m.soft(8.60, 8.635, zw - .085, zw - .05, by1, by1 + .045, M['truffle_dark'], r=.003, nr=2, nm=1)
    m.lathe(8.67, zw - .07, [(0, 0), (.029, 0), (.03, .003), (.03, .078), (.027, .081), (0, .08)], M['candle'], n=20, y0=by1)
    m.tube([(8.67, zw - .07, by1 + .079), (8.671, zw - .07, by1 + .092)], .0012, M['wick'], n=5)
    for vx, col, r0, hh in ((8.75, 'red_glaze', .02, .045), (8.80, 'orange_glaze', .018, .052)):
        m.lathe(vx, zw - .065, [(0, 0), (r0, 0), (r0 + .002, hh * .85), (r0 - .001, hh), (r0 - .004, hh),
                                (r0 - .005, .008), (0, .008)], M[col], n=16, y0=by1)
    m.build(f'{ROOM}__decor__shelf_books', ctx.col, uv=1.0)


def display_cabinet(ctx, M):
    """Small glass-front display cabinet east of the TV unit (photo), inside the TV unit's collider footprint and
    clear of the pilaster (x 11.03): lime pot with a seedling and a white photo frame on top."""
    x0, x1, z0, z1 = CAB_X[0], CAB_X[1], 4.33, 4.672
    T = M['truffle']
    t = .018
    m = MB()
    m.box(x0 + .02, x1 - .02, z0 + .02, z1 - .01, 0, .03, M['truffle_dark'], bev=.002)
    m.box(x0 - .003, x1 + .003, z0 - .003, z1, .93, .95, T, bev=.004)
    m.box(x0, x1, z0, z1, .03, .05, T, bev=.002)
    for sx in (x0, x1 - t):
        m.box(sx, sx + t, z0, z1, .05, .93, T, bev=.002)
    m.box(x0 + t, x1 - t, z1 - .008, z1, .05, .93, M['truffle_dark'], bev=0)
    for sy in (.33, .62):
        m.box(x0 + t, x1 - t, z0 + .02, z1 - .01, sy, sy + .008, M['glass'], bev=.001, seg=1)
    # door: wooden frame with a glass panel
    m.box(x0 + .002, x1 - .002, z0 - .018, z0, .052, .10, T, bev=.002)
    m.box(x0 + .002, x1 - .002, z0 - .018, z0, .88, .928, T, bev=.002)
    m.box(x0 + .002, x0 + .05, z0 - .018, z0, .10, .88, T, bev=.002)
    m.box(x1 - .05, x1 - .002, z0 - .018, z0, .10, .88, T, bev=.002)
    m.box(x0 + .05, x1 - .05, z0 - .011, z0 - .007, .10, .88, M['glass'], bev=0)
    m.lathe(x1 - .03, z0 - .018, [(0, 0), (.007, 0), (.009, .012), (.006, .02), (0, .022)], M['steel'], n=12, y0=.49,
            rot=(math.radians(-90), 0, 0), pivot=(x1 - .03, -(z0 - .018), .49))    # out of the door (north)
    m.lathe(x0 + .10, z0 + .15, [(0, 0), (.035, 0), (.04, .07), (.025, .13), (.028, .15), (0, .15)], M['books'][6], n=20, y0=.05)
    m.soft(x0 + .20, x0 + .34, z0 + .06, z0 + .26, .05, .16, M['books'][1], r=.006, nr=2, nm=1)
    m.lathe(x0 + .12, z0 + .16, [(0, 0), (.03, 0), (.03, .1), (.02, .12), (0, .12)], M['books'][5], n=16, y0=.338)
    m.box(x0 + .22, x0 + .33, z0 + .10, z0 + .115, .338, .48, M['frame'], bev=.003, rot=(math.radians(-8), 0, 0))
    m.lathe(x0 + .20, z0 + .17, [(0, 0), (.05, 0), (.075, .035), (.07, .035), (.045, .006), (0, .006)], M['white'], n=20, y0=.628)
    # on top (photo): lime-green pot with a small plant on the east side, a white photo frame beside it
    px, pz = x1 - .09, z0 + .16
    m.lathe(px, pz, [(0, 0), (.034, 0), (.041, .02), (.045, .078), (.041, .078), (.038, .026), (0, .022)], M['lime'],
            n=24, y0=.95)
    m.lathe(px, pz, [(0, 0), (.039, 0), (.039, .004), (0, .004)], M['truffle_dark'], n=16, y0=1.015)
    m.frame(M, x0 + .15, z0 + .20, .95, .13, .105, prints_rect('photo_a'), 8, mat=M['frame_white'], border=.014)
    m.build(f'{ROOM}__decor__display_cabinet', ctx.col, uv=1.0)
    plant(ctx, f'{ROOM}__decor__cabinet_plant', px, pz, .985, .13, .08)


def tv_unit_frame(ctx, M):
    """Small photo frame on the west end of the TV unit top (photo)."""
    m = MB()
    m.frame(M, TV_X[0] + .17, ZW - .12, .46, .11, .13, prints_rect('photo_b'), 10, mat=M['frame_white'], border=.012)
    m.build(f'{ROOM}__decor__tv_unit_frame', ctx.col, uv=1.0)


def wardrobe_top(ctx, M, b):
    ob = import_model('wicker_basket_02', ctx.col, f'{ROOM}__decor__storage_box')
    drop_islands(ob, keep=lambda c, centre: c.x <= centre.x + .02)     # the model's lid lies beside the basket
    decimate(ob, .35)
    fit_to(ob, b['x'] + .03, b['z'] + .07, .50, .44, y0=2.0, h=.26, uniform=False)
    clean_model_materials(ob, .7)
    m = MB()                                                                    # our own woven lid on top
    m.soft(b['x'] + .025, b['x'] + .535, b['z'] + .065, b['z'] + .515, 2.255, 2.29, M['wicker'], r=.01, nr=2, nm=3)
    m.build(f'{ROOM}__decor__storage_box_lid', ctx.col, uv=2.0)


def tv_remote(ctx, M, table):
    """TV remote lying on the coffee table."""
    x, z = table['x'] + .70, table['z'] + .40
    m = MB()
    m.soft(x - .022, x + .022, z - .09, z + .09, .45, .468, M['black'], r=.008, nr=2, nm=2, rot=(0, 0, .35),
           pivot=(x, -z, .459))
    rnd = random.Random(2)
    for i in range(4):
        for j in range(3):
            bx, bz = x - .012 + j * .012, z - .02 + i * .016
            m.box(bx - .004, bx + .004, bz - .004, bz + .004, .467, .471, M['graphite'], bev=.0015, seg=1, rot=(0, 0, .35),
                  pivot=(x, -z, .459))
    m.lathe(x, z - .065, [(0, 0), (.006, 0), (.006, .004), (0, .004)], M['books'][0], n=10, y0=.467,
            rot=(0, 0, .35), pivot=(x, -z, .459))
    m.build(f'{ROOM}__decor__tv_remote', ctx.col, uv=2.0)


def air_conditioner(ctx, M):
    """Split AC indoor unit on the north wall above the desk (curved front, louver, intake grille, display),
    with its trunking up to the ceiling line and along to the east corner."""
    zw = .0758
    x0, x1 = 7.30, 8.15
    prof = [(zw, 2.02), (zw + .14, 2.02), (zw + .19, 2.035), (zw + .215, 2.07), (zw + .225, 2.15), (zw + .22, 2.24),
            (zw + .2, 2.285), (zw + .16, 2.305), (zw, 2.31)]
    # the AC body as a hard prism with a rounded silhouette, ends rounded by small caps
    m = MB()
    m.extrude_x(x0 + .012, x1 - .012, prof, M['ac'], smooth=True)
    for ex, sgn in ((x0, 1), (x1, -1)):
        inner = [(zw + (z - zw) * .96, 2.02 + (y - 2.02) * .96 + .006) for z, y in prof]
        m.extrude_x(min(ex, ex + sgn * .012), max(ex, ex + sgn * .012), inner, M['ac'], smooth=False)
    m.extrude_x(x0 + .03, x1 - .03, [(zw + .145, 2.024), (zw + .2, 2.04), (zw + .205, 2.05), (zw + .15, 2.034)],
                M['ac_vent'])                                                            # louver flap
    m.box(x0 + .03, x1 - .03, zw + .06, zw + .14, 2.012, 2.022, M['ac_dark'], bev=.001, seg=1)    # outlet
    for k in range(18):
        gx = x0 + .05 + k * (x1 - x0 - .1) / 17
        m.box(gx - .002, gx + .002, zw + .03, zw + .15, 2.307, 2.312, M['ac_vent'], bev=0)   # intake grille
    m.box(x1 - .17, x1 - .07, zw + .222, zw + .226, 2.17, 2.19, M['ac_dark'], bev=.001, seg=1)  # display
    m.lathe(x1 - .155, zw + .226, [(0, 0), (.003, 0), (.003, .001), (0, .001)], M['books'][4], n=8, y0=2.18,
            rot=(math.radians(90), 0, 0), pivot=(x1 - .155, -(zw + .226), 2.18))
    m.soft(x1 + .01, x1 + .07, zw, zw + .05, 2.17, 2.47, M['ac'], r=.006, nr=2, nm=2)
    m.soft(x1 + .04, 11.405, zw + .003, zw + .046, 2.424, 2.466, M['ac'], r=.006, nr=2, nm=8)   # inside the elbow
    m.build(f'{ROOM}__decor__air_conditioner', ctx.col, uv=1.0)


def picture(ctx, M):
    """Leaf painting on a 3 cm stretched canvas on the west wall (inner face x 6.773), facing east."""
    xw = 6.773
    z0, z1, y0, y1 = 2.30, 2.70, 1.30, 1.80
    m = MB()
    m.soft(xw + .002, xw + .029, z0, z1, y0, y1, M['canvas_edge'], r=.004, nr=2, nm=2)   # 2 mm off the wall
    m.build(f'{ROOM}__decor__picture_frame', ctx.col, uv=1.0)
    me = bpy.data.meshes.new('canvas')
    X = xw + .0312
    me.from_pydata([(X, -z1, y0), (X, -z0, y0), (X, -z0, y1), (X, -z1, y1)], [], [(0, 1, 2, 3)])
    me.update()
    ob = bpy.data.objects.new(f'{ROOM}__decor__picture', me)
    ctx.col.objects.link(ob)
    me.materials.append(M['painting'])
    uv = me.uv_layers.new(name='UVMap').data
    for li, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv[li].uv = (u, v)


def ceiling_lamp(ctx, M):
    """The three-arm ceiling fixture of the photos (4 views top panels, video-liv2): round ceiling canopy, short
    down rod and turned hub in dark antique-bronze metal, three curved arms each with a scroll loop, cup holders
    and elongated frosted-glass tulip shades hanging down and outward. One warm bulb + point light per shade."""
    a = next(r for r in ctx.layout['rooms'] if r['id'] == ROOM)['areas'][0]
    cx, cz = a['x'] + a['w'] / 2, a['z'] + a['d'] / 2
    H = ctx.layout['WALL_HEIGHT']
    Mt = M['lamp_metal']
    m = MB()
    m.lathe(cx, cz, [(0, 0), (.012, 0), (.03, .003), (.048, .01), (.057, .02), (.06, .028), (.06, .032), (0, .032)], Mt,
            n=32, y0=H - .032)
    m.lathe(cx, cz, [(0, 0), (.009, 0), (.011, .006), (.008, .012), (0, .012)], Mt, n=16, y0=H - .044)
    m.tube([(cx, cz, H - .04), (cx, cz, H - .125)], .0055, Mt, n=10)
    m.lathe(cx, cz, [(0, 0), (.01, 0), (.024, .012), (.03, .028), (.026, .042), (.014, .054), (.009, .062), (.0075, .066),
                     (0, .066)], Mt, n=24, y0=H - .19)
    m.lathe(cx, cz, [(0, 0), (.004, .002), (.009, .012), (.011, .022), (.008, .03), (0, .032)], Mt, n=16, y0=H - .222)
    lights = []
    for k in range(3):
        ph = math.radians(90 + 120 * k)
        dx, dz = math.cos(ph), math.sin(ph)
        P = lambda r, y: (cx + r * dx, cz + r * dz, y)
        # arm: out of the hub, dipping slightly, then sweeping up to the holder
        path = [(.02, H - .165), (.05, H - .178), (.09, H - .182), (.13, H - .174), (.17, H - .155), (.20, H - .13),
                (.218, H - .112), (.225, H - .1)]
        m.tube([P(r, y) for r, y in path], .0055, Mt, n=10)
        loop = [P(.10 + .032 * math.sin(2 * math.pi * j / 18), H - .145 + .032 * math.cos(2 * math.pi * j / 18))
                for j in range(19)]
        m.tube(loop, .0035, Mt, n=8, cap=False)
        hx, hz, hy = P(.225, H - .1)
        holder = Vector((hx, -hz, hy))
        R = Matrix.Rotation(-math.radians(36), 4, Vector((dz, dx, 0)))    # tip the mouth down and outward
        # local frame: shade mouth at y=0, its neck at .19, the cup above it; top of the cup at the holder
        y0 = hy - .228
        m.lathe(hx, hz, [(0, .186), (.017, .186), (.021, .198), (.022, .216), (.014, .228), (0, .228)], Mt, n=16, y0=y0,
                rot=R, pivot=holder)
        outer = [(.0515, 0), (.0505, .008), (.0475, .03), (.0445, .06), (.0405, .09), (.0345, .12), (.0275, .15),
                 (.0215, .175), (.019, .19)]
        inner = [(r - .003, min(y, .182)) for r, y in reversed(outer[1:])]
        m.lathe(hx, hz, [(0, .18)] + inner + [(.0485, 0)] + outer + [(0, .19)], M['lamp_glass'], n=28, y0=y0,
                rot=R, pivot=holder)
        m.lathe(hx, hz, [(0, .08), (.012, .082), (.02, .095), (.02, .112), (.012, .14), (.008, .16), (0, .16)], M['bulb'],
                n=14, y0=y0, rot=R, pivot=holder)
        bulb = R @ (Vector((hx, -hz, y0 + .015)) - holder) + holder     # just inside the mouth
        lights.append(bulb)
    m.build(f'{ROOM}__decor__ceiling_lamp', ctx.col, uv=1.0)
    for i, p in enumerate(lights):
        data = bpy.data.lights.new(f'{ROOM}__light__{i}', 'POINT')
        data.energy = 35.0                               # ~ a 40 W-equivalent warm LED per shade
        data.color = (1.0, .86, .70)                     # ~2700 K
        data.shadow_soft_size = .03
        ob = bpy.data.objects.new(data.name, data)
        ob.location = p
        ob['room'] = ROOM
        ctx.col.objects.link(ob)
    ctx.ceiling_light = False


def build(ctx):
    M = materials()
    P = {f['id']: f['box'] for f in ctx.pieces}
    desk(ctx, M, P['livingDesk'])
    sofa(ctx, M, P['livingSofa'])
    wardrobe(ctx, M, P['livingWardrobe'])
    rug(ctx, M, P['livingRug'])
    coffee_table(ctx, M, P['coffeeTable'])
    tv_unit(ctx, M, P['livingTvUnit'])
    shelves(ctx, M)
    display_cabinet(ctx, M)
    tv_unit_frame(ctx, M)
    wardrobe_top(ctx, M, P['livingWardrobe'])
    tv_remote(ctx, M, P['coffeeTable'])
    air_conditioner(ctx, M)
    picture(ctx, M)
    ceiling_lamp(ctx, M)
