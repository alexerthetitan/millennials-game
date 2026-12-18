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
from lib import fit_to, hex_rgb, import_model, pbr, world_uv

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


def image_material(name, path, roughness=.6):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path, check_existing=True)
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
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


class MB:
    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []

    def _mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _finish(self, new, mat, smooth, rot, pivot, centre):
        verts = {v for f in new for v in f.verts}
        m = Matrix.Translation(Vector(centre))
        if rot:
            r = Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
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

    def build(self, name, col, uv=1.0, parent=None, origin=None):
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(name, me)
        col.objects.link(ob)
        for m in self.mats:
            me.materials.append(m)
        world_uv(ob, uv)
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
        diff = nor = None
        for n in list(nt.nodes):
            if n.bl_idname == 'ShaderNodeTexImage' and n.image:
                nm = n.image.name.lower()
                if 'diff' in nm or 'col' in nm:
                    diff = n
                elif 'nor' in nm:
                    nor = n
        for n in list(nt.nodes):
            if n.bl_idname not in ('ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeNormalMap') \
                    and n not in (diff, nor):
                nt.nodes.remove(n)
        if diff:
            nt.links.new(diff.outputs['Color'], bsdf.inputs['Base Color'])
            if alpha:
                nt.links.new(diff.outputs['Alpha'], bsdf.inputs['Alpha'])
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
    M['sofa_dark'] = pbr('liv_sofa_base', 'rough_linen', tint=hex_rgb('#1b1c1e'), contrast=.4, res='1k', normal_strength=.6)
    M['rug'] = pbr('liv_rug_shag', 'curly_teddy_natural', tint=hex_rgb('#5f9426'), contrast=1.0, res='1k', normal_strength=1.5)
    M['rug_tuft'] = pbr('liv_rug_tuft', 'curly_teddy_natural', tint=hex_rgb('#6ea52e'), contrast=.8, res='1k', normal_strength=1.0)
    M['leather'] = pbr('liv_chair_leather', 'fabric_leather_02', tint=hex_rgb('#1c1c1e'), contrast=.5, res='1k', normal_strength=.8)
    M['mesh'] = pbr('liv_chair_mesh', 'rough_linen', tint=hex_rgb('#141415'), contrast=.6, res='1k', normal_strength=1.2)
    M['wicker'] = pbr('liv_storage_lid', 'hessian_380', tint=hex_rgb('#8a6a42'), contrast=.9, res='1k', normal_strength=1.2)
    M['tiger'] = image_material('liv_tiger_print', tiger_print(), roughness=.85)
    M['painting'] = image_material('liv_leaf_painting', leaf_painting(), roughness=.7)
    M['canvas_edge'] = pbr('liv_canvas_edge', colour=hex_rgb('#1d2a1e'), roughness=.8)
    M['black'] = pbr('liv_black_plastic', colour=hex_rgb('#151516'), roughness=.45)
    M['graphite'] = pbr('liv_graphite', colour=hex_rgb('#2b2c2e'), roughness=.5)
    M['keycap'] = pbr('liv_keycap', colour=hex_rgb('#1e1f21'), roughness=.6)
    M['screen'] = pbr('liv_screen', colour=hex_rgb('#060708'), roughness=.06)
    M['metal'] = pbr('liv_metal_dark', colour=hex_rgb('#3a3a3c'), roughness=.35, metallic=1.0)
    M['steel'] = pbr('liv_steel', colour=hex_rgb('#b9b9b6'), roughness=.3, metallic=1.0)
    M['chrome'] = pbr('liv_chrome', colour=hex_rgb('#d8d8d8'), roughness=.12, metallic=1.0)
    M['mirror'] = pbr('liv_mirror', colour=hex_rgb('#eef0f0'), roughness=.02, metallic=1.0)
    M['glass'] = pbr('liv_cabinet_glass', colour=(.88, .93, .94), roughness=.03, alpha=.15)
    M['ac'] = pbr('liv_ac_white', colour=hex_rgb('#ebe9e1'), roughness=.35)
    M['ac_vent'] = pbr('liv_ac_vent', colour=hex_rgb('#a9a79e'), roughness=.5)
    M['ac_dark'] = pbr('liv_ac_dark', colour=hex_rgb('#4a4a48'), roughness=.5)
    M['white'] = pbr('liv_white_ceramic', colour=hex_rgb('#f1f0ec'), roughness=.25)
    M['shade'] = pbr('liv_lamp_shade', colour=hex_rgb('#f4f1ea'), roughness=.3, emission=(hex_rgb('#fff1d8'), 3.0))
    M['pot'] = pbr('liv_plant_pot', colour=hex_rgb('#d9d4ca'), roughness=.35)
    M['frame'] = pbr('liv_frame_black', colour=hex_rgb('#1d1b1a'), roughness=.4)
    M['photo'] = pbr('liv_photo', colour=hex_rgb('#9fb3c0'), roughness=.3)
    M['pages'] = pbr('liv_book_pages', colour=hex_rgb('#ece4cf'), roughness=.8)
    books = ['#8e2b25', '#1f3552', '#e4dccb', '#262626', '#3f6a3a', '#c7752a', '#f2efe6', '#6b4a32', '#7d1f3f', '#2f5f7f']
    M['books'] = [pbr(f'liv_book_{i}', colour=hex_rgb(c), roughness=.55) for i, c in enumerate(books)]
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
    m.box(tx0 + .02, tx1 - .02, D1 - .052, D1 - .049, .14, .47, M['graphite'], bev=.002)
    m.lathe(tx1 - .05, D1 - .049, [(0, 0), (.009, 0), (.009, .004), (0, .004)], M['steel'], n=14, y0=.44,
            rot=(math.radians(90), 0, 0), pivot=(tx1 - .05, -(D1 - .049), .44))
    # Printer / multifunction box on the shelf
    m.soft(px + .04, px + .40, D0 + .08, D1 - .06, .518, .64, M['graphite'], r=.012, nr=2, nm=1)
    m.box(px + .06, px + .38, D1 - .062, D1 - .058, .60, .625, M['black'], bev=.001)
    # Monitor 24": oval foot, neck, thin panel with a bezel and a housing behind
    mx = x0 + .72
    m.lathe(mx, D0 + .15, [(0, 0), (.11, 0), (.112, .006), (.10, .012), (0, .013)], M['black'], n=24, y0=.75,
            scale=(1, .6))
    m.soft(mx - .028, mx + .028, D0 + .11, D0 + .14, .755, 1.0, M['black'], r=.01, nr=2, nm=1, rot=(math.radians(-6), 0, 0))
    m.soft(mx - .12, mx + .12, D0 + .135, D0 + .17, .90, 1.14, M['black'], r=.02, nr=2, nm=1)      # housing
    m.soft(mx - .272, mx + .272, D0 + .165, D0 + .182, .84, 1.17, M['black'], r=.005, nr=2, nm=2)
    m.box(mx - .262, mx + .262, D0 + .1815, D0 + .183, .855, 1.16, M['screen'], bev=0)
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
    m.soft(x1 - .22, x1 - .10, D0 + .20, D0 + .30, .75, .78, M['white'], r=.01, nr=2, nm=1)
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
    m.box(x0 + .018, x1 - .018, z0, zc, .06, .078, O, bev=.002)
    m.box(x0 + .018, x1 - .018, z0, zc, 1.60, 1.618, O, bev=.002)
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
                    rot=(math.radians(-90), 0, 0), pivot=(inner, -(zc + t), 1.75))
        if name == 'door_left':
            ccx = (a + e) / 2 - .012
            d.ellipse_z(ccx, 1.05, zc + t + .0015, .095, .42, M['mirror'])
            d.ellipse_z(ccx, 1.05, zc + t + .0008, .101, .426, M['oak_edge'])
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
            y = .012 + .008 * hgt[j, i]
            if border == 0:
                y = .004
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
    low = [bm.verts.new((v.co.x, v.co.y, 0)) for v in ring]
    for k in range(len(ring)):
        k2 = (k + 1) % len(ring)
        try:
            bm.faces.new((ring[k], low[k], low[k2], ring[k2]))
        except ValueError:
            pass
    for f in bm.faces:
        f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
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
        base = .012
        top = rng.uniform(.022, .03)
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
    world_uv(ob, 1.6)
    ctx.furniture(ob, 'livingRug')
    tufts = bpy.data.objects.new(f'{ROOM}__decor__rug_tufts', tufts_me)
    ctx.col.objects.link(tufts)
    world_uv(tufts, 1.6)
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
    pedestal stand. The collider is 3.18 m long; the unit is 1.8 m with the glass display cabinet beside it."""
    x0, x1 = 8.55, 10.35
    zf, zb = b['z'] + .02, b['z'] + b['d'] - .005    # carcass front (north) and back (at the wall)
    m = MB()
    T, TD = M['truffle'], M['truffle_dark']
    t = .018
    m.box(x0 + .04, x1 - .04, zf + .04, zb - .03, 0, .045, M['black'], bev=.002)
    m.box(x0 - .004, x1 + .004, zf - .018, zb, .435, .46, T, bev=.004)
    m.box(x0, x1, zf, zb, .045, .062, T, bev=.002)
    for sx in (x0, x1 - t):
        m.box(sx, sx + t, zf, zb, .062, .435, T, bev=.002)
    m.box(x0 + t, x1 - t, zb - .008, zb, .062, .435, TD, bev=0)
    c = (x1 - x0) / 3
    for dx in (x0 + c, x0 + 2 * c):
        m.box(dx - t / 2, dx + t / 2, zf, zb, .062, .435, T, bev=.002)
    m.box(x0 + c + t / 2, x0 + 2 * c - t / 2, zf + .01, zb, .24, .256, T, bev=.002)
    m.box(x0 + t, x0 + c - t / 2, zf + .01, zb, .245, .255, T, bev=.001)           # drawer runners shelf
    m.box(x0 + 2 * c + t / 2, x1 - t, zf + .01, zb, .245, .255, T, bev=.001)
    nx = (x0 + x1) / 2
    m.soft(nx - .19, nx + .19, zf + .05, zf + .31, .062, .13, M['black'], r=.006, nr=2, nm=2)       # receiver
    m.box(nx - .16, nx + .16, zf + .049, zf + .052, .09, .115, M['graphite'], bev=.001, seg=1)
    m.lathe(nx + .12, zf + .049, [(0, 0), (.015, 0), (.015, .006), (0, .006)], M['steel'], n=14, y0=.10,
            rot=(math.radians(90), 0, 0), pivot=(nx + .12, -(zf + .049), .10))
    m.soft(nx - .14, nx + .14, zf + .07, zf + .28, .256, .29, M['graphite'], r=.006, nr=2, nm=2)    # set-top box
    # TV 43": pedestal, slim panel with bezel, housing behind
    tz = zf + .18
    m.soft(nx - .17, nx + .17, tz - .07, tz + .10, .46, .475, M['graphite'], r=.006, nr=2, nm=2)
    m.soft(nx - .035, nx + .035, tz + .03, tz + .055, .47, .60, M['graphite'], r=.008, nr=2, nm=1)
    m.soft(nx - .487, nx + .487, tz + .01, tz + .03, .53, 1.10, M['black'], r=.004, nr=2, nm=3)
    m.soft(nx - .30, nx + .30, tz + .028, tz + .07, .62, .98, M['black'], r=.02, nr=2, nm=2)
    m.box(nx - .479, nx + .479, tz + .0085, tz + .0105, .542, 1.092, M['screen'], bev=0)
    m.box(nx - .03, nx + .03, tz + .006, tz + .009, .532, .538, M['steel'], bev=0)               # logo
    ob = m.build(f'{ROOM}__livingTvUnit', ctx.col, uv=1.0)
    ctx.furniture(ob, 'livingTvUnit')
    # Drawers: front with bar handle + a real drawer box behind, sliding north (-z game = +Y Blender).
    g = .003
    k = 0
    for cx0, cx1 in ((x0 + g, x0 + c - t / 2 - g), (x0 + 2 * c + t / 2 + g, x1 - g)):
        for ry0, ry1 in ((.062 + g, .245 - g), (.255 + g, .435 - g)):
            d = MB()
            d.box(cx0, cx1, zf - .018, zf, ry0, ry1, T, bev=.0025)
            bar_handle(d, (cx0 + cx1) / 2, zf - .018, (ry0 + ry1) / 2, .16, M['steel'])
            bx0, bx1 = cx0 + .02, cx1 - .02
            d.box(bx0, bx0 + .012, zf, zb - .03, ry0 + .01, ry1 - .03, TD, bev=.001)
            d.box(bx1 - .012, bx1, zf, zb - .03, ry0 + .01, ry1 - .03, TD, bev=.001)
            d.box(bx0, bx1, zb - .042, zb - .03, ry0 + .01, ry1 - .03, TD, bev=.001)
            d.box(bx0, bx1, zf, zb - .03, ry0 + .01, ry0 + .018, TD, bev=.001)
            dr = d.build(f'{ROOM}__livingTvUnit__open_drawer_{k}', ctx.col, uv=1.0, parent=ob,
                         origin=((cx0 + cx1) / 2, zf - .009, (ry0 + ry1) / 2))
            opening(dr, 'drawer', 'y', .28)
            k += 1
    return ob


# ---------- decor ----------

def book(m, M, rng, x, t, zw, y, h, d, mat):
    """A hardcover book standing with its spine facing the room (north of zw)."""
    zf = zw - .005 - d
    m.box(x, x + t, zf, zf + .006, y, y + h, mat, bev=.002, seg=2)                      # spine
    m.box(x, x + .003, zf, zf + d, y, y + h, mat, bev=.001, seg=1)                     # covers
    m.box(x + t - .003, x + t, zf, zf + d, y, y + h, mat, bev=.001, seg=1)
    m.box(x + .003, x + t - .003, zf + .006, zf + d - .003, y + .003, y + h - .004, M['pages'], bev=.001, seg=1)


def books_row(m, M, rng, x, x_end, zw, y, depth_max=.14):
    while x < x_end - .02:
        t = rng.uniform(.018, .045)
        if x + t > x_end:
            break
        book(m, M, rng, x, t, zw, y, rng.uniform(.17, .25), rng.uniform(.11, depth_max), rng.choice(M['books']))
        x += t + .001


def shelves(ctx, M):
    """Floating shelves on the blue TV wall (south wall, inner face z 4.682), 15 cm deep."""
    zw = 4.682
    rng = random.Random(7)
    T = M['truffle']
    d = .15
    m = MB()
    m.box(8.55, 9.60, zw - d, zw, 1.60, 1.628, T, bev=.003)
    books_row(m, M, rng, 9.02, 9.58, zw, 1.628)
    m.box(8.62, 8.71, zw - .125, zw - .01, 1.628, 1.648, M['books'][2], bev=.002)
    m.box(8.63, 8.70, zw - .118, zw - .015, 1.648, 1.668, M['books'][0], bev=.002)
    m.box(8.75, 8.84, zw - .10, zw - .085, 1.628, 1.74, M['frame'], bev=.003, rot=(math.radians(-10), 0, 0))
    m.box(8.757, 8.833, zw - .101, zw - .099, 1.64, 1.728, M['photo'], bev=0, rot=(math.radians(-10), 0, 0),
          pivot=(8.795, -(zw - .0925), 1.684))
    bx0, bx1, by0, by1 = 8.72, 9.42, 1.28, 1.50
    m.box(bx0, bx1, zw - d, zw, by0, by0 + .022, T, bev=.003)
    m.box(bx0, bx1, zw - d, zw, by1 - .022, by1, T, bev=.003)
    for sx in (bx0, bx1 - .022, 9.06):
        m.box(sx, sx + .022, zw - d, zw, by0 + .022, by1 - .022, T, bev=.002)
    books_row(m, M, rng, 9.085, 9.395, zw, by0 + .022, depth_max=.13)
    books_row(m, M, rng, bx0 + .03, 8.92, zw, by0 + .022, depth_max=.13)
    m.lathe(8.99, zw - .07, [(0, 0), (.03, 0), (.04, .05), (.03, .1), (.018, .13), (.02, .14), (.016, .14), (0, .02)],
            M['white'], n=20, y0=.0 + by0 + .022)
    m.lathe(9.25, zw - .07, [(0, 0), (.035, 0), (.042, .04), (.03, .09), (.022, .12), (.026, .125), (.02, .125), (0, .02)],
            M['white'], n=20, y0=by1)
    m.build(f'{ROOM}__decor__shelf_books', ctx.col, uv=1.0)
    m = MB()
    m.box(10.10, 10.70, zw - d, zw, 1.45, 1.478, T, bev=.003)
    m.box(10.18, 10.34, zw - .075, zw - .055, 1.478, 1.67, M['frame'], bev=.003, rot=(math.radians(-8), 0, 0))
    m.box(10.195, 10.325, zw - .076, zw - .074, 1.493, 1.655, M['photo'], bev=0, rot=(math.radians(-8), 0, 0),
          pivot=(10.26, -(zw - .065), 1.574))
    m.lathe(10.58, zw - .07, [(0, 0), (.035, 0), (.045, .09), (.04, .09), (0, .02)], M['pot'], n=20, y0=1.478)
    m.build(f'{ROOM}__decor__shelf_east', ctx.col, uv=1.0)
    plant(ctx, f'{ROOM}__decor__shelf_plant', 10.58, zw - .075, 1.53, .13, .06)


def display_cabinet(ctx, M):
    """Small glass-front display cabinet beside the TV unit, inside the TV unit's collider footprint."""
    x0, x1, z0, z1 = 10.50, 10.90, 4.33, 4.672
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
            rot=(math.radians(90), 0, 0), pivot=(x1 - .03, -(z0 - .018), .49))
    m.lathe(x0 + .10, z0 + .15, [(0, 0), (.035, 0), (.04, .07), (.025, .13), (.028, .15), (0, .15)], M['books'][6], n=20, y0=.05)
    m.soft(x0 + .20, x0 + .34, z0 + .06, z0 + .26, .05, .16, M['books'][1], r=.006, nr=2, nm=1)
    m.lathe(x0 + .12, z0 + .16, [(0, 0), (.03, 0), (.03, .1), (.02, .12), (0, .12)], M['books'][5], n=16, y0=.338)
    m.box(x0 + .22, x0 + .33, z0 + .10, z0 + .115, .338, .48, M['frame'], bev=.003, rot=(math.radians(-8), 0, 0))
    m.lathe(x0 + .20, z0 + .17, [(0, 0), (.05, 0), (.075, .035), (.07, .035), (.045, .006), (0, .006)], M['white'], n=20, y0=.628)
    m.lathe(x0 + .20, z0 + .17, [(0, 0), (.05, 0), (.065, .11), (.06, .11), (0, .02)], M['pot'], n=20, y0=.95)
    m.build(f'{ROOM}__decor__display_cabinet', ctx.col, uv=1.0)
    plant(ctx, f'{ROOM}__decor__cabinet_plant', x0 + .20, z0 + .17, 1.03, .26, .10)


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
    m.soft(x1 + .01, 11.409, zw, zw + .05, 2.42, 2.47, M['ac'], r=.006, nr=2, nm=8)
    m.build(f'{ROOM}__decor__air_conditioner', ctx.col, uv=1.0)


def picture(ctx, M):
    """Leaf painting on a 3 cm stretched canvas on the west wall (inner face x 6.773), facing east."""
    xw = 6.773
    z0, z1, y0, y1 = 2.30, 2.70, 1.30, 1.80
    m = MB()
    m.soft(xw, xw + .03, z0, z1, y0, y1, M['canvas_edge'], r=.004, nr=2, nm=2)
    m.build(f'{ROOM}__decor__picture_frame', ctx.col, uv=1.0)
    me = bpy.data.meshes.new('canvas')
    X = xw + .0302
    me.from_pydata([(X, -z1, y0), (X, -z0, y0), (X, -z0, y1), (X, -z1, y1)], [], [(0, 1, 2, 3)])
    me.update()
    ob = bpy.data.objects.new(f'{ROOM}__decor__picture', me)
    ctx.col.objects.link(ob)
    me.materials.append(M['painting'])
    uv = me.uv_layers.new(name='UVMap').data
    for li, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv[li].uv = (u, v)


def ceiling_lamp(ctx, M):
    """Three-arm chrome spot fixture with white tulip glass shades at the room centre, plus its three bulbs."""
    a = next(r for r in ctx.layout['rooms'] if r['id'] == ROOM)['areas'][0]
    cx, cz = a['x'] + a['w'] / 2, a['z'] + a['d'] / 2
    H = ctx.layout['WALL_HEIGHT']
    m = MB()
    m.lathe(cx, cz, [(0, 0), (.02, 0), (.06, .02), (.07, .03), (0, .03)], M['chrome'], n=28, y0=H - .03)
    m.lathe(cx, cz, [(0, 0), (.007, 0), (.007, .13), (0, .13)], M['chrome'], n=10, y0=H - .16)
    m.lathe(cx, cz, [(0, 0), (.02, .005), (.03, .03), (.02, .055), (0, .06)], M['chrome'], n=20, y0=H - .2)
    bulbs = []
    for k in range(3):
        ang = math.radians(90 + 120 * k)
        ca, sa = math.cos(ang), math.sin(ang)
        pts = [(cx + r * ca, cz + r * sa, H - .17 + .18 * (r / .26) ** 2 * 0.5) for r in (.02, .08, .14, .20, .24, .26)]
        m.tube(pts, .007, M['chrome'], n=8)
        ex, ez, ey = pts[-1]
        m.lathe(ex, ez, [(0, 0), (.015, 0), (.015, .03), (0, .03)], M['chrome'], n=12, y0=ey - .03)
        # tulip shade opening downward and slightly outward
        tilt = math.radians(20)
        m.lathe(ex, ez, [(.075, 0), (.07, .04), (.05, .09), (.022, .115), (.018, .12), (.0, .12)], M['shade'], n=24,
                y0=ey - .14, rot=(-tilt * sa, -tilt * ca, 0), pivot=(ex, -ez, ey - .02))
        bulbs.append((ex, ez, ey - .09))
    m.build(f'{ROOM}__decor__ceiling_lamp', ctx.col, uv=1.0)
    for i, (x, z, y) in enumerate(bulbs):
        data = bpy.data.lights.new(f'{ROOM}__light__{i}', 'POINT')
        data.energy = 30.0
        data.color = (1.0, .89, .76)
        data.shadow_soft_size = .04
        ob = bpy.data.objects.new(data.name, data)
        ob.location = (x, -z, y)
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
    wardrobe_top(ctx, M, P['livingWardrobe'])
    tv_remote(ctx, M, P['coffeeTable'])
    air_conditioner(ctx, M)
    picture(ctx, M)
    ceiling_lamp(ctx, M)
