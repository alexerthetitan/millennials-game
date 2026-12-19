"""Sebi's bedroom (Camera lui Sebi) with the closed balcony strip at the west.

Layout (game plan metres): the bed's headboard is on the north wall (z 0.485) under three ink-painting scrolls,
the tall black shelf stands in the corner by the balcony doorway (partition wall x 1.0), the purple TV wall is the
south wall (z 4.894) with the oak dresser, TV and the black wall cubes, the room door and the thermostat are on the
east wall (x 4.788) with the two floating shelves north of them, the palm sits in the south-west corner.
"""
import math, os, random
import bpy, bmesh
from mathutils import Matrix, Vector
import lib
from lib import hex_rgb, pbr, world_uv

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures')
R = random.Random(19)

# Wall faces of the room.
WALL_N, WALL_S, WALL_E, WALL_W = 0.485, 4.894, 4.788, 1.0   # W = partition to the balcony (east face)


# ---------------------------------------------------------------- textures (numpy, generated once)

def _save_png(path, rgb):
    """rgb: float array (h, w, 3) top row first, sRGB 0-1."""
    import numpy as np
    h, w, _ = rgb.shape
    px = np.ones((h, w, 4), dtype=np.float32)
    px[:, :, :3] = np.clip(rgb[::-1], 0, 1)
    img = bpy.data.images.new(os.path.basename(path), w, h)
    img.pixels[:] = px.ravel()
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def _noise(rng, h, w, scale):
    """Smooth value noise 0-1 (bilinear upsample of a coarse random grid)."""
    import numpy as np
    gh, gw = max(2, h // scale + 2), max(2, w // scale + 2)
    g = rng.random((gh, gw))
    ys = np.linspace(0, gh - 1.001, h)
    xs = np.linspace(0, gw - 1.001, w)
    y0, x0 = ys.astype(int), xs.astype(int)
    fy, fx = (ys - y0)[:, None], (xs - x0)[None, :]
    a = g[y0][:, x0]; b = g[y0][:, x0 + 1]; c = g[y0 + 1][:, x0]; d = g[y0 + 1][:, x0 + 1]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy


def _scrolls():
    import numpy as np
    W, H = 256, 512
    rng = np.random.default_rng(7)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    x, y = X / W, Y / W                       # both in widths; y runs 0..2
    paper = np.array([.93, .89, .80], np.float32)
    ink = np.array([.07, .06, .06], np.float32)
    red = np.array([.80, .13, .10], np.float32)

    def base():
        img = np.empty((H, W, 3), np.float32)
        n = _noise(rng, H, W, 6) * .05 + _noise(rng, H, W, 40) * .05
        edge = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 2 - y))
        img[:] = paper * (1 - n[..., None] * .8) * (1 - .12 * np.clip(.06 - edge, 0, .06)[..., None] / .06)
        return img

    def put(img, alpha, colour):
        a = np.clip(alpha, 0, 1)[..., None]
        img[:] = img * (1 - a) + colour * a

    def brush(alpha, rough=.25):
        """Break up an ink mask with dry-brush noise."""
        return alpha * (1 - rough * _noise(rng, H, W, 3))

    def ridge(peaks, base_y, wobble=.02):
        f = np.full(W, base_y, np.float32)
        xs = np.arange(W) / W
        for px, py, k in peaks:
            f = np.minimum(f, py + k * np.abs(xs - px) ** 1.15)
        f += wobble * np.sin(xs * 37) * np.sin(xs * 11 + 1)
        return f

    def mountains(img, peaks, base_y, tone, fade=.35):
        top = ridge(peaks, base_y)[None, :]
        below = y - top
        a = np.where(below > 0, np.clip(1 - below / fade, .15, 1), 0) * np.clip(below * 120, 0, 1)
        put(img, brush(a * tone, .35), ink)

    def seal(img, cx, cy, s=.07):
        a = ((np.abs(x - cx) < s / 2) & (np.abs(y - cy) < s / 2)).astype(np.float32)
        inner = ((np.abs(x - cx) < s / 3) & (np.abs(y - cy) < s / 3) & (np.sin(X * 1.3) > .2)).astype(np.float32)
        put(img, brush(a - inner * .6, .3), red)

    def calligraphy(img, cx, y0, n, s=.055):
        for i in range(n):
            cy = y0 + i * s * 1.35
            k = rng.integers(0, 3)
            if k == 0:   # horizontal stroke
                a = (np.abs(y - cy) < s * .12) & (np.abs(x - cx) < s * .5)
            elif k == 1:  # vertical stroke
                a = (np.abs(x - cx - s * .1) < s * .1) & (np.abs(y - cy) < s * .55)
            else:         # dot + slanted stroke
                a = (((x - cx) ** 2 + (y - cy + s * .3) ** 2) < (s * .16) ** 2) | \
                    ((np.abs((x - cx) - (y - cy) * .7) < s * .09) & (np.abs(y - cy) < s * .4))
            put(img, brush(a.astype(np.float32), .4), ink)

    def sun(img, cx, cy, r):
        d = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
        put(img, np.clip((r - d) * 300, 0, 1) * (.9 - .15 * _noise(rng, H, W, 8)), red)

    def pagoda(img, cx, y_base, tiers=5, w0=.34, tone=1.0):
        yb = y_base
        for i in range(tiers):
            w = w0 * (1 - i * .13)
            body_h, roof_h = .09 * (1 - i * .06), .045
            # body with windows
            body = (np.abs(x - cx) < w * .32) & (y < yb) & (y > yb - body_h)
            win = (np.abs(np.abs(x - cx) - w * .15) < w * .05) & (y < yb - body_h * .25) & (y > yb - body_h * .75)
            put(img, brush((body & ~win).astype(np.float32) * tone, .3), ink)
            # roof: trapezoid with upturned eaves
            ry1 = yb - body_h
            t = np.clip((ry1 - y) / roof_h, 0, 1)
            hw = w * (.5 - .32 * t) + .025 * (1 - t) ** 4 * 0
            dx = np.abs(x - cx)
            tip = (dx > w * .38) & (dx < w * .5 + .02) & (y < ry1 + .005) & (y > ry1 - .025 - (dx - w * .38) * .35)
            roof = ((dx < hw) & (y <= ry1) & (y > ry1 - roof_h)) | tip
            put(img, brush(roof.astype(np.float32) * tone, .2), ink)
            yb = ry1 - roof_h
        spire = (np.abs(x - cx) < .008) & (y < yb) & (y > yb - .14)
        put(img, spire.astype(np.float32) * tone, ink)
        for k in range(3):
            disc = ((x - cx) ** 2 / .0006 + (y - yb + .03 + k * .035) ** 2 / .00008) < 1
            put(img, disc.astype(np.float32) * tone, ink)

    def pine(img, cx, cy, s):
        trunk = (np.abs(x - cx - np.sin(y * 30) * .01) < s * .04) & (y > cy) & (y < cy + s)
        put(img, brush(trunk.astype(np.float32), .3), ink)
        for k in range(4):
            py = cy + k * s * .22
            cl = ((x - cx - (k % 2 - .5) * s * .3) ** 2 / (s * .32) ** 2 + (y - py) ** 2 / (s * .07) ** 2) < 1
            put(img, brush(cl.astype(np.float32) * .9, .5), ink)

    out = []
    # 1: red sun over ink mountains, calligraphy at the right edge
    img = base()
    sun(img, .5, .55, .2)
    mountains(img, [(.25, 1.05, 1.6), (.7, 1.15, 1.4)], 1.6, .55)
    mountains(img, [(.15, 1.35, 1.2), (.55, 1.3, 1.6), (.95, 1.4, 1.1)], 1.8, .95)
    calligraphy(img, .86, .2, 6)
    seal(img, .86, 1.12)
    out.append(img)
    # 2: pagoda in the mist with far mountains and a small sun
    img = base()
    mountains(img, [(.2, .95, 1.5), (.8, .9, 1.3)], 1.4, .3, .25)
    sun(img, .78, .42, .07)
    pagoda(img, .48, 1.72)
    mountains(img, [(.1, 1.7, .9), (.9, 1.68, .8)], 1.95, .9, .2)
    calligraphy(img, .14, .22, 5)
    seal(img, .14, .98)
    out.append(img)
    # 3: tall peaks, pine and a small pagoda
    img = base()
    sun(img, .3, .38, .1)
    mountains(img, [(.6, .55, 2.4), (.25, .9, 1.8)], 1.5, .5, .5)
    mountains(img, [(.8, 1.1, 1.6), (.35, 1.3, 1.5)], 1.9, 1.0, .35)
    pagoda(img, .68, 1.62, tiers=3, w0=.2)
    pine(img, .2, 1.45, .3)
    calligraphy(img, .9, .18, 5)
    seal(img, .9, .9)
    out.append(img)
    return out


def _lcd():
    """Thermostat display: 7-segment '21.5' and '°C' on a pale grey LCD, a small flame icon."""
    import numpy as np
    W, H = 192, 96
    img = np.empty((H, W, 3), np.float32)
    img[:] = (.70, .74, .72)
    Y, X = np.mgrid[0:H, 0:W]
    seg_col = np.array([.08, .09, .09], np.float32)
    SEG = {'0': 'abcdef', '1': 'bc', '2': 'abdeg', '5': 'acdfg', '8': 'abcdefg'}

    def rect(x0, y0, x1, y1, c=seg_col):
        img[(X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)] = c

    def digit(ch, ox, oy, w=26, h=52, t=6):
        s = SEG[ch]
        hh = h // 2
        if 'a' in s: rect(ox + t, oy, ox + w - t, oy + t)
        if 'b' in s: rect(ox + w - t, oy + t, ox + w, oy + hh)
        if 'c' in s: rect(ox + w - t, oy + hh, ox + w, oy + h - t)
        if 'd' in s: rect(ox + t, oy + h - t, ox + w - t, oy + h)
        if 'e' in s: rect(ox, oy + hh, ox + t, oy + h - t)
        if 'f' in s: rect(ox, oy + t, ox + t, oy + hh)
        if 'g' in s: rect(ox + t, oy + hh - t // 2, ox + w - t, oy + hh + t // 2 + 1)

    digit('2', 22, 22); digit('1', 54, 22); rect(86, 68, 92, 74); digit('5', 96, 22)
    ring = (np.hypot(X - 135, Y - 27) < 6) & (np.hypot(X - 135, Y - 27) > 3)
    img[ring] = seg_col
    rect(146, 24, 150, 50); rect(146, 22, 162, 26); rect(146, 46, 162, 50)   # C
    flame = ((X - 160) ** 2 / 36 + (Y - 72) ** 2 / 100) < 1
    img[flame] = (.75, .25, .08)
    img *= 1 - .03 * _noise(np.random.default_rng(3), H, W, 12)[..., None]
    return img


def _print():
    """A small framed ink print: bamboo stalks."""
    import numpy as np
    W, H = 128, 160
    rng = np.random.default_rng(11)
    img = np.empty((H, W, 3), np.float32)
    img[:] = (.94, .91, .85)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    for cx, lean in ((40, .08), (70, -.05), (95, .12)):
        xs = cx + (H - Y) * lean
        stalk = (np.abs(X - xs) < 3.5) & (np.sin(Y * .15 + cx) > -.93)
        img[stalk] = (.15, .22, .12)
        for k in range(5):
            ly = rng.uniform(15, 120)
            d = 1 if rng.random() > .5 else -1
            lx = cx + (H - ly) * lean
            leaf = (np.abs((X - lx) * d - (Y - ly) * -1.8 - 14) < 14) & (np.abs((Y - ly) + (X - lx) * d * .25) < 3)
            img[leaf & (d * (X - lx) > 0)] = (.12, .2, .1)
    img[(np.abs(X - 105) < 6) & (np.abs(Y - 140) < 6)] = (.75, .15, .1)
    return img


def ensure_textures():
    os.makedirs(TEX, exist_ok=True)
    want = {f'scroll_{i + 1}.png' for i in range(3)} | {'thermostat_lcd.png', 'print_bamboo.png', 'cardboard.png'}
    if all(os.path.exists(os.path.join(TEX, f)) for f in want):
        return
    if all(os.path.exists(os.path.join(TEX, f)) for f in want - {'cardboard.png'}):
        _save_png(os.path.join(TEX, 'cardboard.png'), _cardboard())
        return
    for i, img in enumerate(_scrolls()):
        _save_png(os.path.join(TEX, f'scroll_{i + 1}.png'), img)
    _save_png(os.path.join(TEX, 'thermostat_lcd.png'), _lcd())
    _save_png(os.path.join(TEX, 'print_bamboo.png'), _print())
    _save_png(os.path.join(TEX, 'cardboard.png'), _cardboard())


def img_mat(name, file, kind, emission=None):
    """Own image as base colour + the shared detail set of `kind` (lib.DETAIL_KINDS) for roughness and normal,
    tiled like lib.pbr's kinds (M-021 step 2: the own textures had no roughness/normal maps)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(os.path.join(TEX, file), check_existing=True)
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    files = lib.detail_files(kind)
    uv = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (1 / lib.DETAIL_TILE, 1 / lib.DETAIL_TILE, 1)
    links.new(uv.outputs['UV'], mapping.inputs['Vector'])
    r = nodes.new('ShaderNodeTexImage'); r.image = lib._image(files['rough'], False)
    links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
    n = nodes.new('ShaderNodeTexImage'); n.image = lib._image(files['nor_gl'], False)
    nm = nodes.new('ShaderNodeNormalMap')
    links.new(n.outputs['Color'], nm.inputs['Color'])
    links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    for t in (r, n):
        links.new(mapping.outputs['Vector'], t.inputs['Vector'])
    mat['pbr_kind'] = kind
    if emission:
        links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = emission
    return mat


# ---------------------------------------------------------------- mesh builder (game coordinates x, z, y)

def G(x, z, y):
    return Vector((x, -z, y))


class Part:
    """One mesh object assembled from pieces. Coordinates are game (x, z, y)."""

    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []
        self.uvs = []          # (face, [uv per loop])

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def box(self, x0, x1, z0, z1, y0, y1, mat, bev=.003, smooth=False, seg=1):
        bm = self.bm
        X0, X1, Y0, Y1 = x0, x1, -z1, -z0
        v = [bm.verts.new(p) for p in ((X0, Y0, y0), (X1, Y0, y0), (X1, Y1, y0), (X0, Y1, y0),
                                       (X0, Y0, y1), (X1, Y0, y1), (X1, Y1, y1), (X0, Y1, y1))]
        idx = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        faces = [bm.faces.new([v[i] for i in f]) for f in idx]
        m = self.mi(mat)
        for f in faces:
            f.material_index = m
        if bev > 0:
            bev = min(bev, (x1 - x0) * .45, (z1 - z0) * .45, (y1 - y0) * .45)
            edges = list({e for f in faces for e in f.edges})
            res = bmesh.ops.bevel(bm, geom=v + edges, offset=bev, segments=seg, profile=.5, affect='EDGES',
                                  clamp_overlap=True)
            for f in res['faces']:
                f.material_index = m
                f.smooth = smooth
        return faces

    def poly(self, pts, mat, uvs=None, smooth=False, double=False, flip=False):
        if flip:   # reverse the winding (normal), each vertex keeps its uv
            pts = list(reversed(pts))
            uvs = list(reversed(uvs)) if uvs else uvs
        vs = [self.bm.verts.new(G(*p)) for p in pts]
        f = self.bm.faces.new(vs)
        f.material_index = self.mi(mat)
        f.smooth = smooth
        if uvs:
            self.uvs.append((f, uvs))
        if double:
            vs2 = [self.bm.verts.new(G(*p)) for p in reversed(pts)]
            f2 = self.bm.faces.new(vs2)
            f2.material_index = f.material_index
            f2.smooth = smooth
            if uvs:
                self.uvs.append((f2, list(reversed(uvs))))
        return f

    def grid(self, fn, nu, nv, mat, inside=None, smooth=True, double=False, closed_u=False):
        """Surface from fn(u, v) -> (x, z, y), u, v in 0..1. inside: a game point the normals face away from."""
        bm = self.bm
        cols = nu if closed_u else nu + 1
        vs = [[bm.verts.new(G(*fn(i / nu, j / nv))) for j in range(nv + 1)] for i in range(cols)]
        m = self.mi(mat)
        out = []
        for i in range(nu):
            i1 = (i + 1) % cols
            for j in range(nv):
                quad = [vs[i][j], vs[i1][j], vs[i1][j + 1], vs[i][j + 1]]
                try:
                    f = bm.faces.new(quad)
                except ValueError:
                    continue
                f.material_index = m
                f.smooth = smooth
                out.append(f)
        if inside is not None:
            c = G(*inside)
            for f in out:
                f.normal_update()
                if f.normal.dot(f.calc_center_median() - c) < 0:
                    f.normal_flip()
        if double:
            for f in list(out):
                g = bm.faces.new([bm.verts.new(v.co) for v in reversed(f.verts)])
                g.material_index = m
                g.smooth = smooth
        return out

    def lathe(self, profile, centre, mat, seg=16, axis='y', smooth=True):
        """Surface of revolution: profile [(r, t)] along axis from centre (game x, z, y)."""
        bm = self.bm
        cx, cz, cy = centre
        m = self.mi(mat)

        def P(r, t, a):
            c, s = math.cos(a) * r, math.sin(a) * r
            if axis == 'y': return G(cx + c, cz + s, cy + t)
            if axis == 'x': return G(cx + t, cz + c, cy + s)
            return G(cx + c, cz + t, cy + s)

        rings = []
        for r, t in profile:
            if r < 1e-6:
                rings.append([bm.verts.new(P(0, t, 0))])
            else:
                rings.append([bm.verts.new(P(r, t, 2 * math.pi * k / seg)) for k in range(seg)])
        faces = []
        for a, b in zip(rings, rings[1:]):
            for k in range(seg):
                if len(a) == 1 and len(b) == 1: break
                if len(a) == 1: q = [a[0], b[(k + 1) % seg], b[k]]
                elif len(b) == 1: q = [a[k], a[(k + 1) % seg], b[0]]
                else: q = [a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]]
                f = bm.faces.new(q)
                f.material_index = m
                f.smooth = smooth
                faces.append(f)
        # orient: the faces on the widest ring must point away from the axis. M-021: probe the face whose normal is
        # most radial (the old probe often hit a flat end cap, whose normal is perpendicular to the radius, so the
        # whole lathe came out inside-out at random: pagoda, figurines, speaker, legs, vacuum caster, lamp disc).
        i = max(range(len(profile)), key=lambda k: profile[k][0])
        a = G(cx, cz, cy)
        ax = {'y': Vector((0, 0, 1)), 'x': Vector((1, 0, 0)), 'z': Vector((0, -1, 0))}[axis]
        best, score = None, 0.0
        for f in faces:
            if not any(v in rings[i] for v in f.verts):
                continue
            f.normal_update()
            radial = f.calc_center_median() - a
            radial -= ax * radial.dot(ax)
            if radial.length < 1e-9:
                continue
            s = f.normal.dot(radial.normalized())
            if abs(s) > abs(score):
                best, score = f, s
        if best is not None and score < 0:
            for f in faces:
                f.normal_flip()
        return faces

    def leaf(self, base, direction, side, length, width, mat, fold=.2, droop=0.0):
        """Double-sided leaf: base point, unit direction, unit side vector (game xyz tuples)."""
        b, d, s = Vector(base), Vector(direction).normalized(), Vector(side).normalized()
        n = d.cross(s).normalized()
        down = Vector((0, 0, -1))
        tip = b + d * length + down * droop
        mid = b + d * length * .5 + n * width * fold + down * droop * .3
        l = b + d * length * .35 + s * width * .5 + down * droop * .1
        r = b + d * length * .35 - s * width * .5 + down * droop * .1
        pts = [tuple(p) for p in (b, r, mid, tip, l)]
        for tri in ((0, 1, 2), (1, 3, 2), (3, 4, 2), (4, 0, 2)):
            self.poly([pts[i] for i in tri], mat, smooth=True, double=True)

    def finish(self, name, col, uv_scale=1.0):
        bm = self.bm
        bm.faces.index_update()
        custom = [(f.index, uvs) for f, uvs in self.uvs if f.is_valid]
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(name, me)
        col.objects.link(ob)
        for m in self.mats:
            me.materials.append(m)
        world_uv(ob, uv_scale)
        uv = me.uv_layers[0].data
        for fi, uvs in custom:
            poly = me.polygons[fi]
            for li, t in zip(poly.loop_indices, uvs):
                uv[li].uv = t
        return ob


# ---------------------------------------------------------------- materials

def materials():
    """M-021 step 2: every material has base colour + roughness + normal maps. Fabrics and woods are Poly Haven
    sets; flat colours carry a lib detail kind. Whites ≤ #e6e6e2, blacks ≥ #1c1c1c (bake range)."""
    M = {}
    M['black'] = pbr('sebi_black_oak', 'black_oak_veneer', tint=hex_rgb('#231e1b'), contrast=.5, res='1k', normal_strength=.4)
    M['oak'] = pbr('sebi_oak_light', 'oak_veneer_01', tint=hex_rgb('#c4ae8e'), contrast=.45, normal_strength=.3)
    # A52: the duvet and pillows read flat with the fine poplin; rough linen shows a real woven cotton/linen texture
    M['linen'] = pbr('sebi_duvet', 'rough_linen', tint=(.89, .88, .85), contrast=1.2, res='1k', normal_strength=1.6)
    M['mattress'] = pbr('sebi_mattress', 'stretch_poplin', tint=(.86, .86, .84), contrast=.2, res='1k')
    M['curtain'] = pbr('sebi_curtain', 'velour_velvet', tint=hex_rgb('#3b2834'), contrast=.3, res='1k', normal_strength=.6)
    M['metal'] = pbr('sebi_metal_black', colour=(.12, .12, .12), metallic=1.0, kind='metal_brushed')
    M['tv_body'] = pbr('sebi_tv_body', colour=(.115, .115, .12), kind='plastic_matte')
    M['screen'] = pbr('sebi_tv_screen', colour=(.11, .115, .12), kind='glass')
    M['white'] = pbr('sebi_plastic_white', colour=(.88, .87, .85), kind='plastic_gloss')
    M['grey'] = pbr('sebi_plastic_grey', colour=(.55, .56, .56), kind='plastic_matte')
    M['leaf'] = pbr('sebi_leaf_dark', colour=(.12, .24, .09), kind='plastic_matte')
    M['leaf2'] = pbr('sebi_leaf_mid', colour=(.17, .33, .09), kind='plastic_matte')
    M['pothos'] = pbr('sebi_leaf_pothos', colour=(.24, .42, .11), kind='plastic_gloss')
    M['stem'] = pbr('sebi_stem', colour=(.25, .22, .12), kind='paper')
    M['pot'] = pbr('sebi_pot_dark', colour=(.12, .12, .125), kind='painted')
    M['pot_white'] = pbr('sebi_pot_white', colour=(.86, .85, .82), kind='ceramic')
    M['soil'] = pbr('sebi_soil', colour=(.13, .10, .08), kind='cardboard')
    M['bronze'] = pbr('sebi_bronze', colour=(.55, .38, .17), metallic=1.0, kind='metal_brushed')
    M['red'] = pbr('sebi_red', colour=(.65, .08, .06), kind='ceramic')
    M['glass'] = pbr('sebi_vase', colour=(.80, .80, .78), kind='ceramic')
    M['books'] = [pbr(f'sebi_book_{i}', colour=c, kind='paper') for i, c in
                  enumerate([(.55, .12, .10), (.12, .18, .30), (.82, .78, .68), (.20, .30, .22), (.15, .14, .13)])]
    M['oak_plain'] = pbr('sebi_oak_drawer_box', 'oak_veneer_01', tint=hex_rgb('#d8c6a8'), contrast=.3, normal_strength=.2)
    M['metal_brushed'] = pbr('sebi_metal_brushed', colour=(.62, .62, .6), metallic=1.0, kind='metal_brushed')
    M['glass_clear'] = pbr('sebi_glass_clear', colour=(.9, .95, .95), alpha=.25, kind='glass')
    M['water'] = pbr('sebi_water', colour=(.75, .82, .85), alpha=.35, kind='glass')
    M['cardboard'] = img_mat('sebi_cardboard', 'cardboard.png', 'cardboard')
    M['tape'] = pbr('sebi_packing_tape', colour=(.72, .56, .34), kind='plastic_gloss')
    M['yellow'] = pbr('sebi_vacuum_yellow', colour=(.90, .72, .08), kind='plastic_gloss')
    M['rubber'] = pbr('sebi_rubber_black', colour=(.11, .11, .11), kind='rubber')
    M['hose'] = pbr('sebi_hose_grey', colour=(.22, .22, .23), kind='rubber')
    M['smoke'] = pbr('sebi_smoked_plastic', colour=(.12, .11, .10), kind='plastic_gloss')
    M['pvc'] = pbr('sebi_pvc_white', colour=(.88, .88, .86), kind='plastic_matte')
    M['glass_pane'] = pbr('sebi_door_glass', colour=(.85, .92, .95), alpha=.12, kind='glass')
    # Hunt-1 A16/A17: a less red-saturated glow (was (1, .93, .82) × 2.5) so it does not band into a coloured ring
    M['lamp'] = pbr('sebi_lamp_diffuser', colour=(.88, .88, .86), emission=((1, .95, .88), 2.0), kind='plastic_gloss')
    M['scrolls'] = [img_mat(f'sebi_scroll_{i + 1}', f'scroll_{i + 1}.png', 'paper') for i in range(3)]
    M['lcd'] = img_mat('sebi_thermostat_lcd', 'thermostat_lcd.png', 'glass', emission=.4)
    M['print'] = img_mat('sebi_print_bamboo', 'print_bamboo.png', 'paper')
    return M


# ---------------------------------------------------------------- furniture

def bed(ctx, M, b):
    x0, x1, z0, z1 = b['x'], b['x'] + b['w'], b['z'], b['z'] + b['d']
    p = Part()
    blk = M['black']
    headboard(p, M, x0 + .004, x1 - .004, z0 + .004, z0 + .07)
    # frame: side rails and foot rail raised on legs (open underneath: hiding spot)
    xa, xb = x0 + .03, x1 - .03
    p.box(xa, xa + .045, z0 + .07, z1 - .03, .14, .36, blk, .01, True, 2)
    p.box(xb - .045, xb, z0 + .07, z1 - .03, .14, .36, blk, .01, True, 2)
    p.box(xa + .045, xb - .045, z1 - .075, z1 - .03, .14, .36, blk, .01, True, 2)   # foot rail between the side rails
    for lx in (xa + .005, xb - .055):
        for lz in (z0 + .07, z1 - .085, (z0 + z1) / 2):
            p.lathe([(0, 0), (.019, 0), (.022, .14), (0, .14)], (lx + .025, lz + .025, 0), blk, seg=12)
    # centre beam with a leg, slats
    cx = (x0 + x1) / 2
    p.box(cx - .03, cx + .03, z0 + .06, z1 - .075, .20, .24, blk, .002)
    p.box(cx - .025, cx + .025, (z0 + z1) / 2 - .025, (z0 + z1) / 2 + .025, 0, .20, blk, .002)
    n = 15
    for i in range(n):
        sz = z0 + .12 + i * (z1 - z0 - .24) / (n - 1)
        p.box(xa + .045, xb - .045, sz - .035, sz + .035, .24, .255, M['oak'], .002)
    # mattress
    mx0, mx1, mz0, mz1 = xa + .05, xb - .05, z0 + .07, z1 - .085
    p.box(mx0, mx1, mz0, mz1, .255, .49, M['mattress'], bev=.035, smooth=True)

    # duvet: a sheet draped over the mattress with folds on the sides and foot
    top = .545
    ax0, ax1, az0, az1 = mx0 + .02, mx1 - .02, z0 + .62, mz1 - .02
    r = .075
    drop_max = top - .30
    E = r * math.pi / 2 + (drop_max - r)
    Eh = .05

    def drape(u, v):
        X = ax0 - E + u * (ax1 - ax0 + 2 * E)
        Z = az0 - Eh + v * (az1 - az0 + Eh + E)
        qx, qz = min(max(X, ax0), ax1), min(max(Z, az0), az1)
        dx, dz = X - qx, Z - qz
        d = math.hypot(dx, dz)
        wr = .006 * math.sin(X * 9.1 + Z * 3.3) * math.sin(Z * 6.7 - X * 2.1) + .005 * math.sin(X * 23 + Z * 17)
        if d < 1e-6:
            return (X, Z, top + wr + .012 * math.sin((X - ax0) / (ax1 - ax0) * math.pi))
        nx, nz = dx / d, dz / d
        if Z < az0:                       # head end: a short rolled edge onto the mattress
            a = min(d / .03, math.pi / 2)
            return (qx + nx * .03 * math.sin(a), qz + nz * .03 * math.sin(a), top + wr - .03 * (1 - math.cos(a)))
        if d < r * math.pi / 2:
            a = d / r
            off, drop = r * math.sin(a), r * (1 - math.cos(a))
        else:
            rest = d - r * math.pi / 2
            off, drop = r + rest * .1, r + rest
        along = qz * (1 - abs(nz)) + qx * abs(nz)
        fold = (.02 * (.5 + .5 * math.sin(along * 21 + 1.3)) + .006 * (.5 + .5 * math.sin(along * 47))) * min(1, drop / .12)
        return (qx + nx * (off + fold), qz + nz * (off + fold), top + wr * .5 - drop)

    p.grid(drape, 46, 44, M['linen'], inside=((ax0 + ax1) / 2, (az0 + az1) / 2, .3))

    # two pillows leaning towards the headboard
    for pc in (cx - .38, cx + .38):
        hw, hd, hh = .34, .24, .075
        pz = z0 + .33

        def pillow(u, v, sign, pc=pc):
            a, c = (u * 2 - 1), (v * 2 - 1)
            puff = max(0.0, (1 - abs(a) ** 4) * (1 - abs(c) ** 4)) ** .5
            pinch = 1 - .06 * (1 - a * a) * (abs(c) ** 3) - .05 * (1 - c * c) * (abs(a) ** 3)
            lift = .06 * (1 - c) / 2
            return (pc + a * hw * pinch, pz + c * hd * pinch, .50 + hh + lift + sign * hh * puff)

        p.grid(lambda u, v, pc=pc: pillow(u, v, 1), 14, 10, M['linen'], inside=(pc, pz, .58))
        p.grid(lambda u, v, pc=pc: pillow(u, v, -1), 14, 10, M['linen'], inside=(pc, pz, .62))
    ob = p.finish('sebi__sebiBed', ctx.col)
    return ctx.furniture(ob, 'sebiBed')


def shelf(ctx, M, b):
    """Tall narrow black bookcase against the partition wall, open towards the room (+x)."""
    SK = .014                     # M-021 r2: clear of the skirting (12 mm proud of the wall) by 2 mm
    x0, z0 = b['x'] + SK, b['z'] + SK
    x1, z1 = x0 + .34, b['z'] + b['d'] - .01
    H = b['height']
    p = Part()
    blk = M['black']
    t = .018
    p.box(x0, x0 + .008, z0 + t, z1 - t, .003, H - t, blk, 0)        # back (between the sides, under the top)
    p.box(x0, x1, z0, z0 + t, 0, H, blk, .002)                       # sides
    p.box(x0, x1, z1 - t, z1, 0, H, blk, .002)
    p.box(x0, x1, z0 + t, z1 - t, H - t, H, blk, .002)               # top
    p.box(x0 + .01, x1 - .01, z0 + t, z1 - t, 0, .07, blk, .002)     # plinth
    levels = [.07, .40, .72, 1.04, 1.36]
    for y in levels[1:]:
        p.box(x0 + .008, x1 - .005, z0 + t, z1 - t, y - t, y, blk, .002)
    zi0, zi1 = z0 + t, z1 - t
    # books on the lowest shelf
    z = zi0 + .01
    while z < zi1 - .06:
        w = R.uniform(.025, .045)
        h = R.uniform(.20, .28)
        p.box(x0 + .03, x0 + R.uniform(.20, .25), z, z + w, .071, .071 + h, R.choice(M['books']), .002)
        z += w + .002
    # a vase, a small bronze figure, a box and a candle holder
    p.lathe([(0, 0), (.04, 0), (.05, .06), (.035, .16), (.022, .2), (.026, .22), (.02, .22), (0, .19)],
            (x0 + .17, zi0 + .12, .401), M['glass'], seg=14)
    p.lathe([(0, 0), (.03, 0), (.03, .012), (.012, .03), (.02, .07), (.01, .1), (.016, .12), (0, .135)],
            (x0 + .16, zi1 - .08, .721), M['bronze'], seg=10)
    p.box(x0 + .06, x0 + .24, zi0 + .02, zi0 + .17, .721, .80, M['books'][2], .004)
    for k in range(3):
        p.box(x0 + .06, x0 + .23, zi0 + .02 + k * .035, zi0 + .05 + k * .035, 1.041, 1.041 + R.uniform(.18, .24),
              M['books'][k % 5], .002)
    p.lathe([(0, 0), (.035, 0), (.035, .01), (.012, .02), (.012, .09), (.025, .1), (.025, .14), (.02, .14), (0, .11)],
            (x0 + .17, zi1 - .1, 1.041), M['white'], seg=10)
    # framed print on the top shelf
    p.box(x0 + .015, x0 + .03, zi0 + .05, zi0 + .25, 1.361, 1.62, blk, .002)   # stands on the board (was 2 cm above it)
    p.poly([(x0 + .033, zi0 + .07, 1.40), (x0 + .033, zi0 + .23, 1.40), (x0 + .033, zi0 + .23, 1.60),
            (x0 + .033, zi0 + .07, 1.60)], M['print'], uvs=[(0, 0), (1, 0), (1, 1), (0, 1)], flip=True)
    ob = p.finish('sebi__sebiShelf', ctx.col)
    ctx.furniture(ob, 'sebiShelf')
    # bonsai on top of the shelf (decor on the furniture footprint)
    bonsai(ctx, M, ((x0 + x1) / 2, (z0 + z1) / 2, H), 'shelf_bonsai', 1.0)
    return ob


def bonsai(ctx, M, at, name, s=1.0, wall_x=None):
    x, z, y = at
    p = Part()
    p.box(x - .09 * s, x + .09 * s, z - .06 * s, z + .06 * s, y, y + .05 * s, M['pot'], .006)
    p.box(x - .08 * s, x + .08 * s, z - .05 * s, z + .05 * s, y + .05 * s, y + .05 * s + .004, M['soil'], 0)   # 4 mm above the pot top
    # trunk: a few tapering bent segments
    pts = [(x, z, y + .05 * s), (x + .03 * s, z, y + .1 * s), (x - .01 * s, z + .01 * s, y + .16 * s),
           (x + .02 * s, z, y + .21 * s)]
    for i in range(len(pts) - 1):
        a, c = pts[i], pts[i + 1]
        r0, r1 = (.014 - i * .003) * s, (.011 - i * .003) * s
        k = 6
        bm = p.bm
        va = [bm.verts.new(G(a[0] + r0 * math.cos(2 * math.pi * j / k), a[1] + r0 * math.sin(2 * math.pi * j / k), a[2])) for j in range(k)]
        vc = [bm.verts.new(G(c[0] + r1 * math.cos(2 * math.pi * j / k), c[1] + r1 * math.sin(2 * math.pi * j / k), c[2])) for j in range(k)]
        mi = p.mi(M['stem'])
        for j in range(k):
            f = bm.faces.new([va[j], va[(j + 1) % k], vc[(j + 1) % k], vc[j]])
            f.material_index = mi
            f.smooth = True
    # canopy: flattened noisy blobs
    for cx, cz, cy, rr in ((.03, 0, .23, .07), (-.05, .01, .18, .055), (.07, .01, .16, .045)):
        res = bmesh.ops.create_icosphere(p.bm, subdivisions=1, radius=1.0)
        mi = p.mi(M['leaf'])
        for v in res['verts']:
            co = v.co.copy()
            j = 1 + .25 * (R.random() - .5)
            v.co = G(x + (cx + co.x * rr * j) * s, z + (cz + co.y * rr * .8 * j) * s, y + (cy + co.z * rr * .5 * j) * s)
        blob = list({f for v in res['verts'] for f in v.link_faces})
        for f in blob:
            f.material_index = mi
            f.smooth = True
        for f in blob:
            f.normal_update()
        bmesh.ops.recalc_face_normals(p.bm, faces=blob)   # M-021: G() mirrors y, the blobs came out inside-out
    return p.finish(f'sebi__decor__{name}', ctx.col)


def tube(p, pts, radius, mat, seg=8, rib=0.0):
    """Swept tube through game points (Vector x, z, y); rib > 0 adds hose ribs."""
    bm = p.bm
    m = p.mi(mat)
    rings = []
    n = len(pts)
    for i, c in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
        a = t.cross(ref).normalized()
        b = t.cross(a).normalized()
        r = radius * (1 + rib * (i % 2))
        rings.append([bm.verts.new(G(*(c + (a * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * r)))
                      for k in range(seg)])
    faces = []
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(seg):
            f = bm.faces.new([r0[k], r0[(k + 1) % seg], r1[(k + 1) % seg], r1[k]])
            f.material_index = m
            f.smooth = True
            faces.append(f)
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        f = bm.faces.new(list(reversed(ring)) if flip else ring)
        f.material_index = m
        faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def bezier(p0, p1, p2, p3, n):
    return [p0 * (1 - t) ** 3 + p1 * 3 * t * (1 - t) ** 2 + p2 * 3 * t * t * (1 - t) + p3 * t ** 3
            for t in (i / n for i in range(n + 1))]


def attach(child, parent, origin, **props):
    """Parent child to parent with its origin at the game point origin (hinge line or closed drawer position)."""
    o = G(*origin)
    child.data.transform(Matrix.Translation(-o))
    child.location = o
    child.parent = parent
    for k, v in props.items():
        child[k] = v
    return child


ALLOWED = {'ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeTexImage', 'ShaderNodeNormalMap',
           'ShaderNodeSeparateColor', 'ShaderNodeUVMap'}   # M-021: the ORM roughness path (glTF round-trips it)


def sanitize(ob, roughness=.6):
    """Keep only nodes the glTF export understands: base colour (+alpha), normal map and the ORM roughness/metal
    path (Separate Color); constant roughness only where the model has no map."""
    for m in ob.data.materials:
        if not m or not m.use_nodes or m.get('sebi_clean'):
            continue
        nodes = m.node_tree.nodes
        for n in list(nodes):
            if n.bl_idname not in ALLOWED:
                nodes.remove(n)
        bsdf = next(n for n in nodes if n.bl_idname == 'ShaderNodeBsdfPrincipled')
        if not bsdf.inputs['Roughness'].is_linked:
            bsdf.inputs['Roughness'].default_value = roughness
        if not bsdf.inputs['Metallic'].is_linked:
            bsdf.inputs['Metallic'].default_value = 0.0
        for n in list(nodes):   # images left without a link (the old ORM map) go too
            if n.bl_idname == 'ShaderNodeTexImage' and not any(l.is_linked for l in n.outputs):
                nodes.remove(n)
        m['sebi_clean'] = True
    return ob


def decimate(ob, ratio):
    mod = ob.modifiers.new('decimate', 'DECIMATE')
    mod.ratio = ratio
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return ob


def drop_faces(ob, keep):
    """Delete the faces whose material name fails keep(name)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    names = [m.name if m else '' for m in ob.data.materials]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(names[f.material_index])], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def _cardboard():
    """Kraft cardboard, 1 m per tile: fibres, faint flute lines, a few scuffs."""
    import numpy as np
    S = 512
    rng = np.random.default_rng(23)
    Y, X = np.mgrid[0:S, 0:S].astype(np.float32)
    base = np.array([.66, .50, .32], np.float32)
    n = _noise(rng, S, S, 4) * .06 + _noise(rng, S, S, 32) * .08 + _noise(rng, S, S, 128) * .06
    flutes = .025 * np.sin(X / S * 2 * np.pi * 120)
    img = base * (1 - n[..., None] + flutes[..., None])
    scuff = _noise(rng, S, S, 20) > .82
    img[scuff] *= .9
    return img


def headboard(p, M, x0, x1, zb, zf):
    """Channel-tufted padded headboard with an arched top and rounded corners."""
    mat = pbr('sebi_headboard', 'velour_velvet', tint=hex_rgb('#2a2523'), contrast=.25, res='1k', normal_strength=.5)
    y0, top, mid, rc = .02, .90, 1.0, .09
    W = x1 - x0

    def ytop(x):
        t = (x - x0) / W
        y = top + (mid - top) * math.sin(math.pi * t)
        e = min(x - x0, x1 - x)
        if e < rc:
            y -= rc - math.sqrt(max(0.0, rc * rc - (rc - e) ** 2))
        return y

    def front(u, v):
        x = x0 + u * W
        y = y0 + v * (ytop(x) - y0)
        pad = (math.sin(math.pi * u) ** .15) * (math.sin(math.pi * v) ** .25)
        tuft = .7 + .3 * abs(math.sin(u * math.pi * 9))
        return (x, zf + .028 * pad * tuft, y)

    def back(u, v):
        x = x0 + u * W
        return (x, zb, y0 + v * (ytop(x) - y0))

    inside = ((x0 + x1) / 2, (zb + zf) / 2, .5)
    p.grid(front, 72, 18, mat, inside=inside)
    p.grid(back, 24, 6, mat, inside=inside)
    p.grid(lambda u, v: (x0 + u * W, zb + v * (zf - zb), ytop(x0 + u * W)), 72, 2, mat, inside=inside)
    p.grid(lambda u, v: (x0 + u * W, zb + v * (zf - zb), y0), 8, 2, mat, inside=inside)
    for xe in (x0, x1):
        p.grid(lambda u, v, xe=xe: (xe, zb + v * (zf - zb), y0 + u * (ytop(xe) - y0)), 8, 2, mat, inside=inside)


def drawer(ctx, M, parent, name, c0, c1, y0, y1, zf, depth, front_mat, box_mat, handle, sign=1):
    """A drawer as a child object: front, handle, box. zf = back face plane of the front; sign = +1 when the
    front faces -z (north), -1 when it faces +z. Origin at the closed front centre."""
    d = Part()
    t = .018
    if sign > 0:
        fz0, fz1 = zf - t, zf
        bz0, bz1 = zf, zf + depth
    else:
        fz0, fz1 = zf, zf + t
        bz0, bz1 = zf - depth, zf
    d.box(c0, c1, fz0, fz1, y0, y1, front_mat, .003, False, 2)
    s = .012
    yb0, yb1 = y0 + .02, y1 - .035
    d.box(c0 + .02, c0 + .02 + s, bz0, bz1, yb0, yb1, box_mat, .001)
    d.box(c1 - .02 - s, c1 - .02, bz0, bz1, yb0, yb1, box_mat, .001)
    bk = (bz1 - s, bz1) if sign > 0 else (bz0, bz0 + s)
    bb = (bz0, bk[0]) if sign > 0 else (bk[1], bz1)                  # bottom ends at the back panel
    d.box(c0 + .02 + s, c1 - .02 - s, bb[0], bb[1], yb0, yb0 + .008, box_mat, 0)
    d.box(c0 + .02 + s, c1 - .02 - s, bk[0], bk[1], yb0, yb1, box_mat, .001)
    cx, cy = (c0 + c1) / 2, (y0 + y1) / 2
    hz = fz0 if sign > 0 else fz1
    out = -sign
    if handle == 'bar':
        hy = y1 - .045
        for px in (cx - .064, cx + .064):
            d.lathe([(0, 0), (.005, 0), (.005, .03), (0, .03)], (px, hz, hy), M['metal_brushed'], seg=8, axis='z') \
                if out > 0 else \
                d.lathe([(0, -.03), (.005, -.03), (.005, 0), (0, 0)], (px, hz, hy), M['metal_brushed'], seg=8, axis='z')
        zb = hz + out * .028
        d.lathe([(0, -.005), (.006, -.005), (.006, .155), (0, .155)], (cx - .075, zb, hy), M['metal_brushed'], seg=8, axis='x')
    else:   # round knob
        prof = [(0, 0), (.012, 0), (.007, .012), (.016, .022), (.017, .03), (.01, .034), (0, .035)]
        if out < 0:
            prof = [(r, -t_) for r, t_ in prof]
        d.lathe(prof, (cx, hz, cy + .01), M['bronze'], seg=12, axis='z')
    ob = d.finish(name, ctx.col)
    return attach(ob, parent, (cx, hz, cy), open_kind='drawer', open_axis='y', open_max=.3 * sign)


def dresser(ctx, M, b):
    """Light oak 6-drawer chest (2 columns x 3 rows, slim bar handles) with a flat TV and small items on top.
    Fronts face north (-z); each drawer is a child object that slides out along local +Y."""
    x0, x1, z0, z1 = b['x'] + .005, b['x'] + b['w'] - .005, b['z'], min(b['z'] + b['d'] - .005, WALL_S - .014)   # clear of the skirting
    H = b['height']
    p = Part()
    oak = M['oak']
    t = .018
    zc = z0 + .025                       # carcass front edge (behind the drawer fronts)
    p.box(x0, x1, z0 + .004, z1, H - .025, H, oak, .006, True, 2)                     # top
    p.box(x0, x0 + t, zc, z1, .02, H - .025, oak, .003, False, 2)                     # sides
    p.box(x1 - t, x1, zc, z1, .02, H - .025, oak, .003, False, 2)
    p.box(x0 + t, x1 - t, z1 - .008, z1, .06, H - .025, oak, 0)                       # back
    p.box(x0 + .03, x1 - .03, zc + .015, z1 - .03, 0, .06, oak, .002)                 # recessed plinth
    p.box(x0 + t, x1 - t, zc, z1 - .008, .06, .078, oak, .002)                        # bottom
    xm = (x0 + x1) / 2
    p.box(xm - t / 2, xm + t / 2, zc, z1 - .008, .078, H - .025, oak, .002)          # middle divider
    gap = .003
    rows = 3
    hy0, hy1 = .07, H - .028
    for r in range(1, rows):                                                           # rails between rows
        yy = hy0 + (hy1 - hy0) * r / rows
        p.box(x0 + t, x1 - t, zc + .004, zc + .02, yy - .009, yy + .009, oak, .002)
    ob = p.finish('sebi__sebiDresser', ctx.col)
    ctx.furniture(ob, 'sebiDresser')
    cols = [(x0 + gap, xm - gap / 2), (xm + gap / 2, x1 - gap)]
    k = 0
    for c0, c1 in cols:
        for r in range(rows):
            y0 = hy0 + (hy1 - hy0) * r / rows + gap / 2
            y1 = hy0 + (hy1 - hy0) * (r + 1) / rows - gap / 2
            k += 1
            drawer(ctx, M, ob, f'sebi__sebiDresser__open_drawer_{k}', c0, c1, y0, y1, zc - .002, z1 - zc - .04,
                   oak, M['oak_plain'], 'bar', sign=1)

    # TV (55") on its feet, small items: a white smart speaker, a set-top box with remote, a red figurine
    tv = Part()
    tx = xm + .05
    tz = z1 - .17
    w, h = 1.23, .715
    yb = H + .07
    tv.box(tx - w / 2, tx + w / 2, tz - .012, tz + .012, yb, yb + h, M['tv_body'], .004, True, 2)
    tv.box(tx - w / 2 + .1, tx + w / 2 - .1, tz + .012, tz + .05, yb + .08, yb + h - .12, M['tv_body'], .015, True, 2)
    tv.poly([(tx - w / 2 + .008, tz - .0145, yb + .012), (tx + w / 2 - .008, tz - .0145, yb + .012),
             (tx + w / 2 - .008, tz - .0145, yb + h - .008), (tx - w / 2 + .008, tz - .0145, yb + h - .008)], M['screen'], flip=True)
    tv.box(tx - .03, tx + .03, tz - .016, tz - .012, yb + .003, yb + .01, M['metal_brushed'], 0)     # logo
    for fx in (tx - w / 2 + .12, tx + w / 2 - .12):
        # V-shaped feet
        for dz in (-.1, .05):
            tv.poly([(fx - .006, tz, yb + .03), (fx + .006, tz, yb + .03), (fx + .006, tz + dz, H + .004),
                     (fx - .006, tz + dz, H + .004)], M['tv_body'], double=True)
        tv.box(fx - .012, fx + .012, tz - .105, tz - .085, H, H + .006, M['tv_body'], .002)
        tv.box(fx - .012, fx + .012, tz + .045, tz + .065, H, H + .006, M['tv_body'], .002)
    tv.finish('sebi__decor__tv', ctx.col)
    items = Part()
    sx = tx - w / 2 - .09
    items.lathe([(0, 0), (.035, 0), (.037, .005), (.037, .17), (.033, .19), (0, .19)], (sx, z0 + .15, H), M['white'], seg=16)
    items.box(tx - w / 2 - .45, tx - w / 2 - .25, z0 + .12, z0 + .27, H, H + .035, M['tv_body'], .006, True, 2)
    items.box(tx - w / 2 - .22, tx - w / 2 - .18, z0 + .08, z0 + .25, H, H + .016, M['tv_body'], .006, True, 2)
    items.lathe([(0, 0), (.025, 0), (.025, .015), (.012, .03), (.018, .07), (.008, .1), (.014, .11), (0, .125)],
                (tx + w / 2 + .1, z0 + .15, H), M['red'], seg=10)
    items.finish('sebi__decor__dresser_items', ctx.col)
    return ob


def nightstand(ctx, M, b):
    """Dark wood nightstand right of the bed: top, one drawer [open], open shelf, tapered legs; clutter on top."""
    x0, x1, z0, z1 = b['x'] + .01, b['x'] + b['w'] - .01, b['z'] + .01, b['z'] + b['d'] - .01
    H = b['height']
    p = Part()
    blk = M['black']
    t = .018
    leg = .13
    p.box(x0, x1, z0, z1, H - .024, H, blk, .006, True, 2)
    p.box(x0 + .01, x0 + .01 + t, z0 + .01, z1 - .01, leg, H - .024, blk, .003, False, 2)
    p.box(x1 - .01 - t, x1 - .01, z0 + .01, z1 - .01, leg, H - .024, blk, .003, False, 2)
    p.box(x0 + .01 + t, x1 - .01 - t, z0 + .01, z0 + .018, leg, H - .024, blk, 0)
    p.box(x0 + .01 + t, x1 - .01 - t, z0 + .018, z1 - .01, leg, leg + t, blk, .002)
    ys = H - .17
    p.box(x0 + .01 + t, x1 - .01 - t, z0 + .018, z1 - .01, ys - t, ys, blk, .002)
    for lx in (x0 + .04, x1 - .04):
        for lz in (z0 + .04, z1 - .04):
            p.lathe([(0, 0), (.011, 0), (.017, leg), (0, leg)], (lx, lz, 0), blk, seg=12)
    ob = p.finish('sebi__sebiNightstand', ctx.col)
    ctx.furniture(ob, 'sebiNightstand')
    # M-021: inset drawer between the side panels with a 2.5 mm gap, front 2 mm behind the carcass front
    # (it used to overlap the side panels in their front plane).
    g = .0025
    drawer(ctx, M, ob, 'sebi__sebiNightstand__open_drawer', x0 + .01 + t + g, x1 - .01 - t - g, ys + g, H - .024 - g,
           z1 - .01 - .002 - .018, z1 - z0 - .06, blk, M['oak_plain'], 'knob', sign=-1)
    # clutter: alarm clock, phone, two books, a glass of water
    clock = lib.import_model('alarm_clock_01', ctx.col, 'sebi__decor__alarm_clock')
    decimate(clock, .4)
    sanitize(clock, .35)
    lib.fit_to(clock, x0 + .03, z0 + .06, .13, .09, y0=H, h=.12, yaw_deg=0)
    c = Part()
    c.box(x0 + .2, x0 + .36, z0 + .08, z0 + .3, H, H + .03, M['books'][1], .003, False, 2)
    c.box(x0 + .21, x0 + .35, z0 + .1, z0 + .29, H + .03, H + .052, M['books'][0], .003, False, 2)
    c.box(x0 + .23, x0 + .305, z0 + .14, z0 + .295, H + .052, H + .06, M['tv_body'], .003, False, 2)   # phone
    c.lathe([(0, 0), (.03, 0), (.034, .11), (.031, .11), (.027, .004), (0, .004)], (x0 + .1, z1 - .1, H), M['glass_clear'], seg=16)
    c.lathe([(0, .004), (.0272, .004), (.03, .07), (0, .07)], (x0 + .1, z1 - .1, H), M['water'], seg=16)
    c.finish('sebi__decor__nightstand_items', ctx.col)
    return ob


def plant(ctx, M, b):
    """Large broad-leaved plant (Poly Haven potted_plant_02 foliage) in a dark matte ceramic pot."""
    cx, cz = b['x'] + b['w'] / 2, b['z'] + b['d'] / 2
    H = b['height']
    p = Part()
    ph = .38
    p.lathe([(0, 0), (.14, 0), (.15, .01), (.19, ph - .03), (.2, ph - .01), (.198, ph), (.185, ph), (.18, ph - .04),
             (0, ph - .04)], (cx, cz, 0), M['pot'], seg=32)
    p.lathe([(.179, ph - .05), (0, ph - .05)], (cx, cz, 0), M['soil'], seg=32)
    ob = p.finish('sebi__sebiPlant', ctx.col)
    ctx.furniture(ob, 'sebiPlant')
    leaves = lib.import_model('potted_plant_02', ctx.col, 'sebi__sebiPlant__foliage')
    drop_faces(leaves, lambda n: not n.split('.')[0].endswith('_pot'))
    sanitize(leaves, .45)
    vs = [v.co for v in leaves.data.vertices]
    lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    k = min(.53 / (hi.x - lo.x), .53 / (hi.y - lo.y))
    base = ph - .08
    kz = min((H - base) / (hi.z - lo.z), k * 1.5)
    leaves.data.transform(Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
    leaves.data.transform(Matrix.Diagonal(Vector((k, k, kz, 1))))
    leaves.location = G(cx, cz, base)
    leaves.parent = ob
    return ob


TAPE = .0025     # packing tape thickness; stacked boxes start this far above the box below (tape on its lid)


def carton(p, M, x0, x1, z0, z1, y0, y1, tape_along='z'):
    """Closed cardboard box with one strip of packing tape over the flap seam and down both ends.
    M-021: the tape lies on the faces (2.5 mm, no box inside the cardboard) and the hidden seam strip is gone."""
    p.box(x0, x1, z0, z1, y0, y1, M['cardboard'], .006, True, 2)
    e, hw, down = TAPE, .025, .07
    if tape_along == 'z':
        cx = (x0 + x1) / 2
        p.box(cx - hw, cx + hw, z0, z1, y1, y1 + e, M['tape'], 0)
        p.box(cx - hw, cx + hw, z0 - e, z0, y1 - down, y1 + e, M['tape'], 0)
        p.box(cx - hw, cx + hw, z1, z1 + e, y1 - down, y1 + e, M['tape'], 0)
    else:
        cz = (z0 + z1) / 2
        p.box(x0, x1, cz - hw, cz + hw, y1, y1 + e, M['tape'], 0)
        p.box(x0 - e, x0, cz - hw, cz + hw, y1 - down, y1 + e, M['tape'], 0)
        p.box(x1, x1 + e, cz - hw, cz + hw, y1 - down, y1 + e, M['tape'], 0)


def balcony_boxes(ctx, M, b):
    """Stacked moving boxes on the closed balcony (clear of the radiator and window sill), a bin bag on top."""
    x0, z0 = b['x'], b['z']
    xr = .205                      # radiator front face on the balcony is at x 0.196 (sill to 0.296 above 0.875 m)
    s = TAPE + .0005               # a box rests on the tape of the one below
    p = Part()
    carton(p, M, xr + .01, x0 + .68, z0 + .03, z0 + .58, 0, .46, 'z')
    carton(p, M, xr + .02, x0 + .66, z0 + .6, z0 + 1.1, 0, .40, 'x')
    carton(p, M, xr + .05, x0 + .62, z0 + .07, z0 + .52, .46 + s, .80, 'x')
    carton(p, M, xr + .03, x0 + .6, z0 + .64, z0 + 1.04, .40 + s, .68, 'z')
    ob = p.finish('sebi__balconyBoxes', ctx.col)
    ctx.furniture(ob, 'balconyBoxes')
    top = lib.import_model('cardboard_box_01', ctx.col, 'sebi__balconyBoxes__battered_box')
    decimate(top, .45)
    sanitize(top, .85)
    lib.fit_to(top, .31, z0 + .05, .36, .48, y0=.80 + s, h=.33, yaw_deg=0)
    top.parent = ob
    bag = lib.import_model('trashbag', ctx.col, 'sebi__decor__balcony_bag')
    sanitize(bag, .3)
    lib.fit_to(bag, .32, z0 + .63, .36, .42, y0=.68 + s, h=.4, yaw_deg=30)
    return ob


def vacuum(ctx, M, b):
    """Yellow canister vacuum cleaner lying on the balcony: rounded body, wheels, handle, ribbed hose."""
    x0, z0, w, d = b['x'], b['z'], b['w'], b['d']
    cx = x0 + w / 2 - .03
    za, zb = z0 + .03, z0 + d - .07
    yel = M['yellow']
    p = Part()
    A, B, yc = .15, .12, .155

    def body(u, v):
        th = 2 * math.pi * u
        c, s_ = math.cos(th), math.sin(th)
        e = 2 / 2.6
        sc = (1 - abs(2 * v - 1) ** 3) ** (1 / 3) * .88 + .12
        taper = 1 - .12 * v                       # slimmer towards the front
        x = A * sc * taper * math.copysign(abs(c) ** e, c)
        y = B * sc * math.copysign(abs(s_) ** e, s_) * (1 - .1 * v)
        return (cx + x, za + v * (zb - za), yc + y)

    p.grid(body, 28, 20, yel, closed_u=True, inside=(cx, (za + zb) / 2, yc))
    for v in (0.0, 1.0):
        ring = [body(i / 28, v) for i in range(28)]
        p.poly(ring if v > 0 else list(reversed(ring)), yel, smooth=True)
    # smoked dust-bin lid on top
    def lid(u, v):
        q = body(.17 + u * .16, .12 + v * .42)
        return (cx + (q[0] - cx) * 1.012, q[1], yc + (q[2] - yc) * 1.012)
    p.grid(lid, 8, 8, M['smoke'], inside=(cx, za + .2, yc))
    # rear wheels and front caster
    for sx in (-1, 1):
        wx = cx + sx * (A + .012)
        p.lathe([(0, -.016), (.07, -.016), (.075, -.008), (.075, .008), (.07, .016), (0, .016)],
                (wx, za + .09, .075), M['rubber'], seg=20, axis='x')
        p.lathe([(0, -.018), (.03, -.018), (.03, .018), (0, .018)], (wx, za + .09, .075), M['grey'], seg=12, axis='x')
    p.lathe([(0, 0), (.022, 0), (.022, .03), (0, .03)], (cx, zb - .06, .0), M['rubber'], seg=12)
    # carry handle on top
    hp = [Vector((cx, za + .1, yc + B - .01)), Vector((cx, za + .12, yc + B + .05)), Vector((cx, za + .27, yc + B + .05)),
          Vector((cx, za + .29, yc + B - .02))]
    tube(p, bezier(hp[0], hp[1], hp[2], hp[3], 10), .012, M['rubber'], seg=8)
    # hose socket at the front, ribbed grey hose looping over to the wand grip resting on top
    p.lathe([(0, 0), (.03, 0), (.03, .04), (0, .04)], (cx, zb - .01, yc + .02), M['rubber'], seg=14, axis='z')
    s0 = Vector((cx, zb + .03, yc + .02))
    path = bezier(s0, s0 + Vector((.02, .03, .14)), Vector((cx + .16, zb - .02, .36)), Vector((cx + .17, za + .2, .3)), 26)
    tube(p, path, .019, M['hose'], seg=10, rib=.08)
    g0 = path[-1]
    grip = [g0, g0 + Vector((-.02, -.05, -.005)), g0 + Vector((-.06, -.12, -.03)), g0 + Vector((-.1, -.15, -.045))]
    tube(p, bezier(grip[0], grip[1], grip[2], grip[3], 6), .02, M['rubber'], seg=10)
    ob = p.finish('sebi__balconyVacuum', ctx.col)
    return ctx.furniture(ob, 'balconyVacuum')


def balcony_door(ctx, M):
    """White PVC balcony door in the doorway of the partition wall: frame (decor) + glazed leaf (child, hinged on
    the north jamb, opening into the room). Lower half is an opaque panel as in the photos."""
    door = ctx.layout['balconyDoorway']
    z0, z1 = door['z'], door['z'] + door['d']
    xa, xb = .895, .965
    top = 2.08
    pvc = M['pvc']
    f = Part()
    jw = .06
    f.box(xa, xb, z0, z0 + jw, .001, top, pvc, .004, False, 2)
    f.box(xa, xb, z1 - jw, z1, .001, top, pvc, .004, False, 2)
    f.box(xa, xb, z0 + jw, z1 - jw, top - jw, top, pvc, .004, False, 2)
    f.box(xa - .01, xb + .01, z0 + jw, z1 - jw, .001, .02, M['grey'], .002)         # threshold
    frame_ob = f.finish('sebi__decor__balcony_door', ctx.col)
    # leaf
    g = .003
    lz0, lz1 = z0 + jw + g, z1 - jw - g
    ly0, ly1 = .02 + g, top - jw - g
    lx0, lx1 = xa + .005, xb + .012
    sw = .1
    L = Part()
    L.box(lx0, lx1, lz0, lz0 + sw, ly0, ly1, pvc, .004, False, 2)
    L.box(lx0, lx1, lz1 - sw, lz1, ly0, ly1, pvc, .004, False, 2)
    L.box(lx0, lx1, lz0 + sw, lz1 - sw, ly1 - .1, ly1, pvc, .004, False, 2)
    L.box(lx0, lx1, lz0 + sw, lz1 - sw, ly0, 1.0, pvc, .004, False, 2)              # lower panel
    L.box(lx0 + .012, lx1 - .012, lz0 + sw + .04, lz1 - sw - .04, .2, .9, pvc, .006, False, 2)   # raised panel
    L.box(lx0, lx1, lz0 + sw, lz1 - sw, 1.0, 1.11, pvc, .004, False, 2)             # mid rail
    gx = (lx0 + lx1) / 2
    L.box(gx - .006, gx + .006, lz0 + sw, lz1 - sw, 1.11, ly1 - .1, M['glass_pane'], 0)
    for (bx0, bx1) in ((lx0 + .004, gx - .006), (gx + .006, lx1 - .004)):          # glazing beads
        L.box(bx0, bx1, lz0 + sw, lz0 + sw + .015, 1.11, ly1 - .1, pvc, .002)
        L.box(bx0, bx1, lz1 - sw - .015, lz1 - sw, 1.11, ly1 - .1, pvc, .002)
        # horizontal beads run between the vertical ones (M-021: they overlapped them in the corners)
        L.box(bx0, bx1, lz0 + sw + .015, lz1 - sw - .015, 1.11, 1.125, pvc, .002)
        L.box(bx0, bx1, lz0 + sw + .015, lz1 - sw - .015, ly1 - .115, ly1 - .1, pvc, .002)
    # lever handles both sides near the latch (south) side, hinges on the north side
    hz, hy = lz1 - .05, 1.06
    for side, xs in ((1, lx1), (-1, lx0)):
        L.box(min(xs, xs + side * .008), max(xs, xs + side * .008), hz - .018, hz + .018, hy - .09, hy + .03, M['white'], .004)
        tube(L, [Vector((xs + side * .008, hz, hy)), Vector((xs + side * .018, hz, hy)),
                 Vector((xs + side * .022, hz - .02, hy)), Vector((xs + side * .022, hz - .12, hy))], .007, M['white'])
    for hy_ in (.25, 1.0, 1.8):
        L.lathe([(0, 0), (.012, 0), (.012, .1), (0, .1)], (lx1 - .003, lz0 - .002, hy_), M['white'], seg=10)   # hinge barrels
    leaf = L.finish('sebi__decor__balcony_door__open_leaf', ctx.col)
    attach(leaf, frame_ob, (lx1, lz0, ly0), open_kind='hinge', open_axis='z', open_max=90.0)
    # Stands open: the balcony doorway has no game door and players walk through it (main session, M-019).
    leaf.rotation_euler[2] += math.radians(90.0)
    leaf['open_default'] = 1.0
    return frame_ob


def thermostat(ctx, M, b):
    """Wall-mounted digital room thermostat on the east wall, centred at 1.39 m: one object."""
    xw = b['x'] + b['w']                     # wall face
    zc = b['z'] + b['d'] / 2
    yc = 1.39
    w, h, d = .225, .135, .032
    p = Part()
    body = M['white']
    p.box(xw - .006, xw, zc - w / 2 + .005, zc + w / 2 - .005, yc - h / 2 + .005, yc + h / 2 - .005, M['grey'], .001)
    p.box(xw - d, xw - .005, zc - w / 2, zc + w / 2, yc - h / 2, yc + h / 2, body, .008, smooth=True)
    # display window (front face is at x = xw - d, facing -x)
    fx = xw - d - .0015
    dz0, dz1, dy0, dy1 = zc - .085, zc + .035, yc - .02, yc + .04
    p.box(fx - .001, xw - d + .002, dz0 - .006, dz1 + .006, dy0 - .006, dy1 + .006, M['tv_body'], .001)
    p.poly([(fx - .0035, dz1, dy0), (fx - .0035, dz0, dy0), (fx - .0035, dz0, dy1), (fx - .0035, dz1, dy1)],   # 2.5 mm in front of the surround
           M['lcd'], uvs=[(1, 0), (0, 0), (0, 1), (1, 1)], flip=True)
    # buttons: up/down at the right, mode and a power button under the display
    for (bz, by, bw, bh) in ((zc + .07, yc + .025, .03, .022), (zc + .07, yc - .01, .03, .022),
                            (zc - .06, yc - .045, .028, .012), (zc - .02, yc - .045, .028, .012),
                            (zc + .02, yc - .045, .028, .012)):
        p.box(fx - .004, fx + .002, bz - bw / 2, bz + bw / 2, by - bh / 2, by + bh / 2, M['grey'], .0015)
    p.box(fx - .0015, fx + .001, zc + .065, zc + .075, yc - .05, yc - .042, M['red'], 0)   # status LED
    ob = p.finish('sebi__thermostat', ctx.col)
    return ctx.furniture(ob, 'thermostat')


# ---------------------------------------------------------------- decor

def scrolls(ctx, M, bed_box):
    """Three hanging ink-painting scrolls above the bed on the north wall."""
    cx = bed_box['x'] + bed_box['w'] / 2
    zw = WALL_N
    w, h = .30, .62
    y0 = 1.30
    for i, off in enumerate((-.42, 0, .42)):
        p = Part()
        x0, x1 = cx + off - w / 2, cx + off + w / 2
        zp = zw + .012
        p.poly([(x0, zp, y0), (x1, zp, y0), (x1, zp, y0 + h), (x0, zp, y0 + h)], M['scrolls'][i],
               uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        for ry in (y0 - .008, y0 + h + .008):
            p.lathe([(0, -.02), (.007, -.02), (.007, 0), (.011, 0), (.011, w + .0), (.007, w), (.007, w + .02), (0, w + .02)],
                    (x0, zp + .002, ry), M['black'], seg=8, axis='x')
        # hanging string: thin strips from the rod ends to a nail
        ny = y0 + h + .13
        for ex, nx in ((x0 + .01, cx + off - .002), (x1 - .01, cx + off + .002)):
            p.poly([(ex - .0015, zp, y0 + h + .01), (ex + .0015, zp, y0 + h + .01), (nx + .0015, zp - .006, ny),
                    (nx - .0015, zp - .006, ny)], M['tv_body'], double=True)
        p.finish(f'sebi__decor__scroll_{i + 1}', ctx.col)


def wall_shelves(ctx, M):
    """Two floating black shelves on the east wall next to the bed with frames, plants and a pagoda figure."""
    xw = WALL_E
    D = .14
    specs = [('wallshelf_upper', 1.05, 1.62, 1.66), ('wallshelf_lower', 1.55, 2.45, 1.40)]
    for name, z0, z1, y in specs:
        p = Part()
        p.box(xw - D, xw - .001, z0, z1, y - .038, y, M['black'], .003)
        p.finish(f'sebi__decor__{name}', ctx.col)
    # items, each one object hugging the wall
    up_y, lo_y = specs[0][3], specs[1][3]
    # upper: pagoda figure, framed print, bonsai
    p = Part()
    zc = 1.17
    for k, (r, hh) in enumerate(((.045, .03), (.036, .03), (.027, .028), (.018, .025), (.01, .03))):
        y = up_y + sum(v[1] for v in ((.045, .03), (.036, .03), (.027, .028), (.018, .025))[:k])
        p.lathe([(0, 0), (r, 0), (r * .55, hh), (0, hh)], (xw - .07, zc, y), M['bronze'], seg=10)
    p.finish('sebi__decor__pagoda_figure', ctx.col)
    frame(ctx, M, xw, 1.36, up_y, .15, .2, 'frame_upper')
    bonsai(ctx, M, (xw - .07, 1.52, up_y), 'wall_bonsai', .75)
    # lower: small plant in a white pot, framed print, bonsai
    small_plant(ctx, M, (xw - .065, 1.72, lo_y), 'wall_plant')
    frame(ctx, M, xw, 1.98, lo_y, .2, .26, 'frame_lower')
    bonsai(ctx, M, (xw - .07, 2.28, lo_y), 'wall_bonsai_2', .7)


def frame(ctx, M, xw, zc, y, w, h, name):
    """Black picture frame leaning on the wall (east wall, facing -x), standing on a shelf top at y.
    M-021: one closed slab with outward normals (the old open slab had a bottom face pointing up into the shelf
    top), 1 mm above the shelf; the print sits 3 mm in front of the frame face."""
    p = Part()
    lean = .035
    y += .001
    xb, xt = xw - .045, xw - .045 + lean
    def X(yy): return xb + (xt - xb) * (yy - y) / h
    z0, z1 = zc - w / 2, zc + w / 2
    bm = p.bm
    corners = [(X(yy) + dx, zz, yy) for dx in (0, .015) for yy in (y, y + h) for zz in (z0, z1)]
    vs = [bm.verts.new(G(*c)) for c in corners]       # index = dx*4 + yy*2 + zz
    m = p.mi(M['black'])
    quads = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    faces = [bm.faces.new([vs[k] for k in q]) for q in quads]
    for f in faces:
        f.material_index = m
    for f in faces:
        f.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    mm = .022
    yy0, yy1 = y + mm, y + h - mm
    p.poly([(X(yy0) - .003, z1 - mm, yy0), (X(yy0) - .003, z0 + mm, yy0),
            (X(yy1) - .003, z0 + mm, yy1), (X(yy1) - .003, z1 - mm, yy1)],
           M['print'], uvs=[(0, 0), (1, 0), (1, 1), (0, 1)], flip=True)
    p.finish(f'sebi__decor__{name}', ctx.col)


def small_plant(ctx, M, at, name):
    x, z, y = at
    p = Part()
    p.lathe([(0, 0), (.035, 0), (.045, .09), (.04, .09), (.04, .08), (0, .08)], (x, z, y), M['pot_white'], seg=12)
    rng = random.Random(len(name))
    for k in range(9):
        a = k * 2.4
        d = Vector((math.cos(a) * .55, math.sin(a) * .55, .8)).normalized()
        base = Vector((x, z, y + .08))
        # keep within the shelf depth: squash x towards the wall side
        d.x *= .5
        p.leaf(tuple(base + Vector((0, 0, .02))), tuple(d), (-d.y, d.x, 0) if abs(d.y) + abs(d.x) > 1e-3 else (1, 0, 0),
               rng.uniform(.09, .14), .03, M['leaf2'], fold=.2, droop=.02)
    p.finish(f'sebi__decor__{name}', ctx.col)


def wall_cubes(ctx, M, tv_x):
    """Three black open wall cubes on the purple wall above the TV, with trailing pothos."""
    zw = WALL_S
    D = .15
    rng = random.Random(3)
    for i, (dx, y0, trail) in enumerate(((-.5, 1.78, 1), (0.0, 1.72, 0), (.5, 1.80, 1))):
        p = Part()
        cx = tv_x + dx
        s, t = .33, .016
        x0, x1 = cx - s / 2, cx + s / 2
        z1 = zw - .001
        z0 = zw - D + .01
        p.box(x0, x1, z0, z1, y0, y0 + t, M['black'], .002)
        p.box(x0, x1, z0, z1, y0 + s - t, y0 + s, M['black'], .002)
        p.box(x0, x0 + t, z0, z1, y0 + t, y0 + s - t, M['black'], .002)
        p.box(x1 - t, x1, z0, z1, y0 + t, y0 + s - t, M['black'], .002)
        p.box(x0 + t, x1 - t, z1 - .006, z1, y0 + t, y0 + s - t, M['black'], 0)
        # pot
        px = cx - .03 if trail else cx
        p.lathe([(0, 0), (.045, 0), (.055, .1), (.05, .1), (.05, .09), (0, .09)], (px, zw - .07, y0 + t), M['pot_white'], seg=12)
        base = Vector((px, zw - .07, y0 + t + .1))
        if trail:
            # vines: over the front edge of the cube and down the wall
            for v in range(9):
                sx = px + rng.uniform(-.1, .12)
                length = rng.uniform(.2, .55)
                zf = zw - rng.uniform(.03, .13)
                pts = [base + Vector((rng.uniform(-.03, .03), rng.uniform(-.02, .02), .02))]
                pts.append(Vector((sx, zw - D + .005, y0 + t + .02 + v * .003)))   # M-021: each vine its own slope (two stems were coplanar)
                nseg = 8
                for k in range(1, nseg + 1):
                    yy = y0 - length * k / nseg
                    pts.append(Vector((sx + math.sin(k * .9 + v) * .03, zf + math.sin(k * 1.3 + v * 2) * .015, yy)))
                for a, c in zip(pts, pts[1:]):
                    side = Vector((.002, 0, 0))
                    p.poly([tuple(a - side), tuple(a + side), tuple(c + side), tuple(c - side)], M['stem'], double=True)
                for k, pt in enumerate(pts[1:]):
                    sgn = 1 if k % 2 else -1
                    d = Vector((sgn * .7, -.15, rng.uniform(-.6, .1))).normalized()
                    side = Vector((0, 1, 0)).cross(d)
                    p.leaf(tuple(pt), tuple(d), tuple(side), rng.uniform(.06, .08), .05, M['pothos'], fold=.12, droop=.01)
            # a bushy crown over the pot
            for k in range(12):
                a = k * 2.4
                d = Vector((math.cos(a) * .8, -abs(math.sin(a)) * .3 - .1, rng.uniform(-.3, .4))).normalized()
                side = Vector((0, 1, 0)).cross(d)
                p.leaf(tuple(base), tuple(d), tuple(side), rng.uniform(.07, .09), .055, M['pothos'], fold=.15, droop=.02)
        else:
            for k in range(10):
                a = k * 2.4
                d = Vector((math.cos(a) * .6, math.sin(a) * .25, .75)).normalized()
                p.leaf(tuple(base), tuple(d), (-d.y, d.x, 0), rng.uniform(.07, .1), .035, M['pothos'], fold=.2, droop=.02)
        p.finish(f'sebi__decor__wall_cube_{i + 1}', ctx.col)


def curtains(ctx, M):
    """Dark plum curtains on a black rod in front of the balcony doorway (east face of the partition wall)."""
    xw = WALL_W
    rod_y = 2.32
    za, zb = 0.955, 2.90
    p = Part()
    p.lathe([(0, -.03), (.016, -.03), (.016, 0), (.0095, 0), (.0095, zb - za), (.016, zb - za), (.016, zb - za + .03), (0, zb - za + .03)],
            (xw + .09, za, rod_y), M['metal'], seg=10, axis='z')
    for bz in (za + .06, zb - .06):
        p.box(xw, xw + .09, bz - .008, bz + .008, rod_y - .03, rod_y + .006, M['metal'], .002)
    p.finish('sebi__decor__curtain_rod', ctx.col)
    for name, z0, z1, n_folds in (('curtain_north', za + .02, 1.45, 5), ('curtain_south', 2.38, zb - .02, 6)):
        c = Part()
        top, bot = rod_y - .02, .015

        def drape(u, v, z0=z0, z1=z1, n=n_folds):
            z = z0 + u * (z1 - z0)
            y = bot + v * (top - bot)
            amp = .022 + .012 * (1 - v)
            x = xw + .085 + amp * math.sin(u * n * 2 * math.pi) - .03 * (1 - v) ** 2
            return (x, z, y)

        c.grid(drape, n_folds * 6, 8, M['curtain'], double=True)
        # rings
        for k in range(n_folds * 2 + 1):
            rz = z0 + (z1 - z0) * k / (n_folds * 2)
            c.box(xw + .075, xw + .105, rz - .003, rz + .003, rod_y - .025, rod_y + .02, M['metal'], 0)
        c.finish(f'sebi__decor__{name}', ctx.col)


def ceiling_lamp(ctx, M, x, z, H):
    p = Part()
    p.lathe([(0, 0), (.21, 0), (.21, -.025)], (x, z, H), M['white'], seg=24)
    # M-021: the diffuser starts on the rim edge (r 0.21); it started at r 0.205 and left a 5 mm open ring
    # around the glow through which the dark ceiling showed
    p.lathe([(.21, -.025), (.2, -.05), (.17, -.08), (.1, -.1), (0, -.105)], (x, z, H), M['lamp'], seg=24)
    p.finish('sebi__decor__ceiling_lamp', ctx.col)
    data = bpy.data.lights.new('sebi__light__0', 'POINT')
    data.energy = 75
    data.color = (1.0, .88, .74)
    data.shadow_soft_size = .15
    ob = bpy.data.objects.new('sebi__light__0', data)
    ob.location = G(x, z, H - .16)
    ctx.col.objects.link(ob)


# ---------------------------------------------------------------- entry point

def build(ctx):
    ensure_textures()
    M = materials()
    pieces = {f['id']: f for f in ctx.pieces}
    bed(ctx, M, pieces['sebiBed']['box'])
    shelf(ctx, M, {**pieces['sebiShelf']['box'], 'height': pieces['sebiShelf']['height']})
    plant(ctx, M, {**pieces['sebiPlant']['box'], 'height': pieces['sebiPlant']['height']})
    nightstand(ctx, M, {**pieces['sebiNightstand']['box'], 'height': pieces['sebiNightstand']['height']})
    balcony_boxes(ctx, M, {**pieces['balconyBoxes']['box'], 'height': pieces['balconyBoxes']['height']})
    vacuum(ctx, M, {**pieces['balconyVacuum']['box'], 'height': pieces['balconyVacuum']['height']})
    balcony_door(ctx, M)
    dresser(ctx, M, {**pieces['sebiDresser']['box'], 'height': pieces['sebiDresser']['height']})
    thermostat(ctx, M, pieces['thermostat']['box'])
    scrolls(ctx, M, pieces['sebiBed']['box'])
    wall_shelves(ctx, M)
    db = pieces['sebiDresser']['box']
    wall_cubes(ctx, M, db['x'] + db['w'] / 2 + .05)
    curtains(ctx, M)
    ceiling_lamp(ctx, M, (WALL_W + WALL_E) / 2, 2.6, ctx.layout['WALL_HEIGHT'])
    ctx.ceiling_light = False
    rest_on_surfaces()


LIFT = .001   # M-021: floor pieces stand 1 mm above the floor, items 1 mm above what they stand on (no coplanar faces)
ON_FLOOR = ['sebi__sebiBed', 'sebi__sebiShelf', 'sebi__sebiPlant', 'sebi__sebiNightstand', 'sebi__balconyBoxes',
            'sebi__balconyVacuum', 'sebi__sebiDresser']
ON_FURNITURE = ['sebi__decor__shelf_bonsai', 'sebi__decor__tv', 'sebi__decor__dresser_items', 'sebi__decor__alarm_clock',
                'sebi__decor__nightstand_items', 'sebi__decor__balcony_bag']
ON_WALL_SHELF = ['sebi__decor__pagoda_figure', 'sebi__decor__wall_bonsai', 'sebi__decor__wall_plant',
                 'sebi__decor__wall_bonsai_2']


def rest_on_surfaces():
    """Children (drawers, foliage, the battered box) move with their parent."""
    for names, dz in ((ON_FLOOR, LIFT), (ON_FURNITURE, 2 * LIFT), (ON_WALL_SHELF, LIFT)):
        for n in names:
            bpy.data.objects[n].location.z += dz
