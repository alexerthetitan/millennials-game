"""Andrei's bedroom ("Camera lui Andrei", the red door): furniture, decor and the ceiling track spots.

Plan (inside the walls): x 1.834..5.197, z 5.227..8.621, ceiling 2.6. Window on the west wall (z 5.561..7.985),
door on the east wall (z 5.773..6.606). References: Apartment/rooms/andrei-bedroom/*.jpg, video-andrei*.jpg.
Everything is modelled here from bevelled panels, lofts, lathes and superquadrics (soft things); a few CC0
Poly Haven models (models.json) are used for pots, succulents and the crates.
"""
import math, os, random
import bmesh, bpy
from mathutils import Matrix, Vector
from lib import WALL_HEIGHT, bl, fit_to, hex_rgb, import_model, pbr, texture_files, world_uv

H = WALL_HEIGHT
WALL_W = 1.834     # inner face of the west (window) wall
WALL_N = 5.227     # inner face of the north wall
WALL_S = 8.621     # inner face of the south wall
WALL_E = 5.197     # inner face of the east wall
SILL_Y = .85       # top of the shell's window sill
ALLOWED = {'ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeTexImage', 'ShaderNodeNormalMap',
           'ShaderNodeSeparateColor', 'ShaderNodeSeparateRGB', 'ShaderNodeUVMap'}  # keep the packed roughness route


def V(x, z, y):
    return Vector(bl(x, z, y))


def spow(v, e):
    return math.copysign(abs(v) ** e, v)


# ---------- textures ----------

def leaf_print(path):
    """Teal bedding with long tropical leaves (tileable, 512 px = 1 m)."""
    import numpy as np
    if os.path.exists(path):
        return path
    S = 512
    rng = np.random.default_rng(11)
    img = np.zeros((S, S, 3), np.float32)
    img[:] = np.array(hex_rgb('#1b4a55'))
    img += rng.normal(0, .012, (S, S, 1))
    Y, X = np.mgrid[0:S, 0:S].astype(np.float32)
    pal = [hex_rgb(h) for h in ('#2f8a8a', '#58ab9f', '#8fcab7', '#14333f', '#25697a', '#3d9c8e', '#cfe5d6')]
    weights = np.array([5, 4, 2, 3, 4, 4, .6]); weights /= weights.sum()
    for _ in range(120):
        cx, cy = rng.uniform(0, S, 2)
        L = rng.uniform(35, 95); W = L * rng.uniform(.12, .2)
        a = rng.uniform(0, math.pi)
        dx = (X - cx + S / 2) % S - S / 2
        dy = (Y - cy + S / 2) % S - S / 2
        u = (dx * math.cos(a) + dy * math.sin(a)) / L
        v = -dx * math.sin(a) + dy * math.cos(a)
        v = v - .25 * L * (u ** 2) * rng.choice((-1, 1)) * .3
        half = W * np.clip(1 - u ** 2, 0, 1) ** .7
        m = (np.abs(u) < 1) & (np.abs(v) < half)
        c = np.array(pal[rng.choice(len(pal), p=weights)], np.float32)
        col = c * (1 + .18 * (v / np.maximum(half, 1e-3)))[..., None]
        img[m] = col[m]
        vein = m & (np.abs(v) < .9) & (u > -.95)
        img[vein] = img[vein] * .7
        ribs = m & (np.abs(np.sin((u * 9 + np.abs(v) / max(W, 1) * 2.2) * math.pi)) < .12)
        img[ribs] = img[ribs] * .85
    img = np.clip(img, 0, 1)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    rgba = np.concatenate([img[::-1], np.ones((S, S, 1), np.float32)], axis=2)
    im = bpy.data.images.new('andrei_leaf_print_tmp', S, S)
    im.pixels[:] = rgba.ravel()
    tmp = f'{path}.{os.getpid()}.png'
    im.filepath_raw = tmp
    im.file_format = 'PNG'
    im.save()
    os.replace(tmp, path)
    bpy.data.images.remove(im)
    return path


def image_mat(name, path, weave='cotton_jersey', normal_strength=.6):
    """Own printed albedo + a Poly Haven fabric's roughness and normal maps (the weave)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path, check_existing=True)
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    files = texture_files(weave, '1k')
    r = nodes.new('ShaderNodeTexImage'); r.image = bpy.data.images.load(files['rough'], check_existing=True)
    r.image.colorspace_settings.name = 'Non-Color'
    links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
    n = nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(files['nor_gl'], check_existing=True)
    n.image.colorspace_settings.name = 'Non-Color'
    nm = nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength
    links.new(n.outputs['Color'], nm.inputs['Color'])
    links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


class M:
    """The room's materials."""

    def __init__(self, here):
        r = '1k'
        self.wood = pbr('andrei_beech', 'ash_veneer', tint=hex_rgb('#d7b689'), contrast=.5, res=r, normal_strength=.3)
        self.wood_dark = pbr('andrei_beech_edge', 'ash_veneer', tint=hex_rgb('#b8915f'), contrast=.4, res=r, normal_strength=.3)
        self.red = pbr('andrei_wardrobe_red', 'ash_veneer', tint=hex_rgb('#6a1917'), contrast=.6, res=r, normal_strength=.6)
        self.red_in = pbr('andrei_wardrobe_red_inside', 'ash_veneer', tint=hex_rgb('#7a1f1c'), contrast=.5, res=r, normal_strength=.5)
        self.bricks = [pbr(f'andrei_brick_{i}', 'clay_plaster', tint=hex_rgb(c), contrast=1.0, res=r, normal_strength=1.2)
                       for i, c in enumerate(('#4a2520', '#5a2d24', '#3d1f1b', '#633427'))]
        self.mortar = pbr('andrei_mortar', 'clay_plaster', tint=hex_rgb('#3b3531'), contrast=.8, res=r)
        self.rug = pbr('andrei_rug', 'curly_teddy_natural', tint=hex_rgb('#b9ae9c'), contrast=1.3, res=r, normal_strength=1.6)
        self.curtain = pbr('andrei_curtain', 'velour_velvet', tint=hex_rgb('#c08a24'), contrast=.5, res=r, normal_strength=.5)
        self.leather = pbr('andrei_chair_mesh', 'fabric_leather_02', tint=hex_rgb('#1b1b1c'), contrast=.3, res=r)
        self.sheet = pbr('andrei_sheet', 'cotton_jersey', tint=hex_rgb('#e2e0d9'), contrast=.3, res=r)
        self.blanket = pbr('andrei_blanket', 'polar_fleece', tint=hex_rgb('#cfd3cc'), contrast=.6, res=r, normal_strength=.8)
        self.bedding = image_mat('andrei_leaf_bedding', leaf_print(os.path.join(here, 'textures', 'leaf_print.png')))
        # Flat colours get a shared detail set (lib.pbr kind=): colour kept, roughness + normal maps added (M-021).
        k = lambda n, c, kind, **kw: pbr(n, colour=hex_rgb(c), kind=kind, **kw)
        self.plastic = k('andrei_black_plastic', '#1c1c1c', 'plastic_matte')
        self.chrome = k('andrei_chrome', '#b9bcc0', 'metal_brushed', metallic=1.0)
        self.steel = k('andrei_steel_white', '#d9dadb', 'painted')                  # white powder-coated dryer
        self.rod = k('andrei_rod_black', '#1e1d1c', 'metal_brushed', metallic=1.0)
        self.handle = k('andrei_handle', '#a7a9ab', 'metal_brushed', metallic=1.0)
        self.laptop = k('andrei_laptop', '#2a2b2e', 'metal_brushed', metallic=1.0)
        self.keys = k('andrei_keys', '#1c1c1e', 'plastic_matte')
        self.screen = k('andrei_screen', '#1c1f26', 'glass', emission=(hex_rgb('#3a5a86'), .6))
        self.lampshade = k('andrei_lamp_beige', '#e0d6c4', 'fabric')
        self.pot = k('andrei_pot', '#5c5048', 'ceramic')
        self.pot_white = k('andrei_pot_white', '#e2dfd8', 'ceramic')
        self.soil = pbr('andrei_soil', 'brown_mud_leaves_01', tint=hex_rgb('#3a2c20'), contrast=.8, res=r, normal_strength=.8)
        self.leaf = k('andrei_leaf', '#4d8a2f', 'plastic_gloss')                   # waxy leaves
        self.leaf2 = k('andrei_leaf_dark', '#2f6224', 'plastic_gloss')
        self.leaf3 = k('andrei_leaf_pale', '#8fb455', 'plastic_matte')
        self.flower = k('andrei_flower', '#9b3f8f', 'fabric')                      # velvety petals
        self.stick = pbr('andrei_moss_stick', 'hessian_380', tint=hex_rgb('#6b5236'), contrast=.8, res=r, normal_strength=.8)
        self.spot = k('andrei_spot_metal', '#8a8b8d', 'metal_brushed', metallic=1.0)
        self.bulb = k('andrei_spot_bulb', '#e6dcc4', 'glass', emission=(hex_rgb('#ffe2b0'), 8.0))
        self.cardboard = k('andrei_box', '#b08a5c', 'cardboard')
        self.white = k('andrei_white_plastic', '#e2e1dc', 'plastic_matte')
        self.white_gloss = k('andrei_white_plastic_gloss', '#e2e1dc', 'plastic_gloss')   # bottles
        self.rubber = k('andrei_rubber', '#2a2a2a', 'rubber')
        self.glass = k('andrei_glass', '#d9e5f2', 'glass', alpha=.35)
        self.cloth = {}

    def fabric(self, hexcol, denim=False, weave=None):
        """Clothes: a real weave per garment (denim, jersey, melange, linen, piqué, herringbone, fleece)."""
        asset = 'denim_fabric' if denim else (weave or 'cotton_jersey')
        key = (hexcol, asset)
        if key not in self.cloth:
            self.cloth[key] = pbr(f'andrei_cloth_{asset}_{hexcol.strip("#")}', asset, tint=hex_rgb(hexcol),
                                  contrast=.9, res='1k', normal_strength=1.0)
        return self.cloth[key]

    def flat(self, hexcol, kind, metal=0.0):
        """A plain colour with the detail set of its kind (lib.DETAIL_KINDS)."""
        return pbr(f'andrei_{kind}_{hexcol.strip("#")}', colour=hex_rgb(hexcol), kind=kind, metallic=metal)


# ---------- mesh builder ----------

class P:
    """Collects geometry for one object in game coordinates (x, z plan; y up)."""

    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _paint(self, faces, mat, smooth):
        for f in faces:
            f.material_index = self.mi(mat)
            f.smooth = smooth

    def box(self, x0, x1, z0, z1, y0, y1, mat, bev=.003, seg=1, smooth=False, xf=None):
        """Bevelled box in game coords; xf: Blender-space 4x4 applied before the bevel. Returns its verts."""
        x0, x1 = sorted((x0, x1)); z0, z1 = sorted((z0, z1)); y0, y1 = sorted((y0, y1))
        bev = min(bev, (x1 - x0) * .45, (z1 - z0) * .45, (y1 - y0) * .45)
        before = set(self.bm.verts)
        vs = bmesh.ops.create_cube(self.bm, size=1.0)['verts']
        for v in vs:
            v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), -z1 + (v.co.y + .5) * (z1 - z0), y0 + (v.co.z + .5) * (y1 - y0)))
        self._paint({f for v in vs for f in v.link_faces}, mat, smooth)
        if xf is not None:
            bmesh.ops.transform(self.bm, matrix=xf, verts=vs)
        if bev > 0:
            edges = list({e for v in vs for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=edges, offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
            self._paint(res['faces'], mat, smooth)
        return [v for v in self.bm.verts if v not in before]

    def cyl(self, p0, p1, r, mat, seg=12, caps=True, r2=None, smooth=True):
        a, b = V(*p0), V(*p1)
        d = b - a
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        m = Matrix.Translation((a + b) / 2) @ rot
        vs = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r,
                                   radius2=r if r2 is None else r2, depth=d.length, matrix=m)['verts']
        for f in {f for v in vs for f in v.link_faces}:
            f.material_index = self.mi(mat)
            f.smooth = smooth and len(f.verts) == 4
        return vs

    def tube(self, pts, r, mat, seg=8, caps=True):
        """Swept circle along a polyline of game points."""
        rings = []
        P_ = [V(*p) for p in pts]
        for i, p in enumerate(P_):
            d = (P_[min(i + 1, len(P_) - 1)] - P_[max(i - 1, 0)]).normalized()
            q = Vector((0, 0, 1)).rotation_difference(d)
            ring = []
            for k in range(seg):
                a = 2 * math.pi * k / seg
                ring.append(p + q @ Vector((r * math.cos(a), r * math.sin(a), 0)))
            rings.append(ring)
        return self.loft_bl(rings, mat, caps=caps)

    def loft_bl(self, rings, mat, caps=True, closed=True, smooth=True, recalc=True):
        """Rings of Blender-space points (same count) → quads; optional fan caps."""
        vr = [[self.bm.verts.new(p) for p in ring] for ring in rings]
        n = len(rings[0])
        faces = []
        for i in range(len(vr) - 1):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                faces.append(self.bm.faces.new((vr[i][j], vr[i][k], vr[i + 1][k], vr[i + 1][j])))
        if caps and closed:
            for ring, rev in ((vr[0], True), (vr[-1], False)):
                c = self.bm.verts.new(sum((v.co for v in ring), Vector()) / n)
                for j in range(n):
                    k = (j + 1) % n
                    faces.append(self.bm.faces.new((ring[j], ring[k], c) if not rev else (ring[k], ring[j], c)))
        self._paint(faces, mat, smooth)
        if recalc:
            bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        return faces

    def loft(self, rings, mat, **kw):
        return self.loft_bl([[V(*p) for p in ring] for ring in rings], mat, **kw)

    def lathe(self, cx, cz, prof, mat, seg=16, smooth=True):
        """Revolve [(radius, y), ...] (bottom → top) around a vertical axis; closed with caps."""
        rings = [[(cx + r * math.cos(2 * math.pi * k / seg), cz + r * math.sin(2 * math.pi * k / seg), y)
                  for k in range(seg)] for r, y in prof]
        return self.loft(rings, mat, caps=True, smooth=smooth)

    def sq(self, c, r, mat, e=(.3, .3), n=(10, 16), deform=None, smooth=True):
        """Superquadric blob: centre c=(x, z, y), radii r=(rx, rz, ry), exponents e (small = boxier).
        deform(x, z, y, xn, zn, yn) → (x, z, y) shapes it (n = normalised -1..1 coordinates)."""
        cx, cz, cy = c
        rx, rz, ry = r
        nu, nv = n
        def point(u, v):
            cu = 0.0 if abs(math.cos(u)) < 1e-9 else math.cos(u)
            xn = spow(cu, e[0]) * spow(math.cos(v), e[1])
            zn = spow(cu, e[0]) * spow(math.sin(v), e[1])
            yn = spow(math.sin(u), e[0])
            if abs(yn) > .96:                  # boxy blob: the ring next to the pole joins a flat cap (M-021:
                yn = math.copysign(1.0, yn)    # a nearly-flat fan of slivers read as coplanar overlaps)
            p = (cx + rx * xn, cz + rz * zn, cy + ry * yn)
            return deform(*p, xn, zn, yn) if deform else p
        rings = [[point(-math.pi / 2 + math.pi * i / nu, 2 * math.pi * j / nv) for j in range(nv)] for i in range(1, nu)]
        faces = self.loft(rings, mat, caps=False, smooth=smooth, recalc=False)
        bottom = self.bm.verts.new(V(*point(-math.pi / 2, 0)))
        top = self.bm.verts.new(V(*point(math.pi / 2, 0)))
        # fans to the poles (re-find the ring verts by building them again would duplicate; use loft output order)
        ring0 = [faces[j].verts[0] for j in range(nv)]
        ringN = [faces[(nu - 3) * nv + j].verts[3] for j in range(nv)] if nu > 2 else ring0
        new = []
        for j in range(nv):
            k = (j + 1) % nv
            new.append(self.bm.faces.new((ring0[k], ring0[j], bottom)))
            new.append(self.bm.faces.new((ringN[j], ringN[k], top)))
        self._paint(new, mat, smooth)
        bmesh.ops.recalc_face_normals(self.bm, faces=faces + new)
        return faces + new

    def sheet(self, grid, thick, mat, smooth=True):
        """Cloth panel: a grid of game points (rows × cols) thickened symmetrically along its normals."""
        G = [[V(*p) for p in row] for row in grid]
        R, C = len(G), len(G[0])
        def nrm(i, j):
            du = G[i][min(j + 1, C - 1)] - G[i][max(j - 1, 0)]
            dv = G[min(i + 1, R - 1)][j] - G[max(i - 1, 0)][j]
            n = du.cross(dv)
            return n.normalized() if n.length > 1e-9 else Vector((0, 0, 1))
        A = [[self.bm.verts.new(G[i][j] + nrm(i, j) * thick / 2) for j in range(C)] for i in range(R)]
        B = [[self.bm.verts.new(G[i][j] - nrm(i, j) * thick / 2) for j in range(C)] for i in range(R)]
        faces = []
        for L in (A, B):
            for i in range(R - 1):
                for j in range(C - 1):
                    faces.append(self.bm.faces.new((L[i][j], L[i][j + 1], L[i + 1][j + 1], L[i + 1][j])))
        edge = [(0, j) for j in range(C)] + [(i, C - 1) for i in range(1, R)] + \
               [(R - 1, j) for j in range(C - 2, -1, -1)] + [(i, 0) for i in range(R - 2, 0, -1)]
        for a, b in zip(edge, edge[1:] + edge[:1]):
            faces.append(self.bm.faces.new((A[a[0]][a[1]], A[b[0]][b[1]], B[b[0]][b[1]], B[a[0]][a[1]])))
        self._paint(faces, mat, smooth)
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        return faces

    def tri_fan(self, pts, mat, smooth=True, both=True):
        """A flat polygon (leaf etc.) from game points, optionally double-sided."""
        out = []
        for order in ((pts, list(reversed(pts))) if both else (pts,)):
            f = self.bm.faces.new([self.bm.verts.new(V(*q)) for q in order])
            f.material_index = self.mi(mat)
            f.smooth = smooth
            out.append(f)
        return out

    def outward(self):
        """Closed pieces whose faces point inward (thin bent sheets, sharp tube bends) are flipped (M-021)."""
        seen = set()
        for f0 in self.bm.faces:
            if f0 in seen:
                continue
            comp, stack = [], [f0]
            seen.add(f0)
            while stack:
                f = stack.pop(); comp.append(f)
                for e in f.edges:
                    for g in e.link_faces:
                        if g not in seen:
                            seen.add(g); stack.append(g)
            if any(len(e.link_faces) != 2 for f in comp for e in f.edges):
                continue
            pts = [tuple(v.co) for f in comp for v in f.verts]
            c = [sum(q[i] for q in pts) / len(pts) for i in range(3)]
            vol = 0.0
            for f in comp:
                vs = [[v.co[i] - c[i] for i in range(3)] for v in f.verts]
                for i in range(1, len(vs) - 1):
                    a, b, d = vs[0], vs[i], vs[i + 1]
                    vol += a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])
            if vol < 0:
                bmesh.ops.reverse_faces(self.bm, faces=comp)

    def object(self, name, col, uv_scale=1.0, parent=None, origin=None):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-6)
        self.outward()
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(name, me)
        col.objects.link(ob)
        for m in self.mats:
            me.materials.append(m)
        world_uv(ob, uv_scale)
        if origin is not None:
            o = V(*origin)
            me.transform(Matrix.Translation(-o))
            ob.location = o
        if parent is not None:
            attach(ob, parent)
        return ob


def attach(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def open_part(p, ctx, fid, part, parent, origin, kind, axis, maxv, uv=1.0):
    """A door/drawer/lid as a separate child: origin on the hinge line (or the closed drawer position)."""
    ob = p.object(f'andrei__{fid}__open_{part}', ctx.col, uv_scale=uv, parent=parent, origin=origin)
    ob['open_kind'] = kind
    ob['open_axis'] = axis
    ob['open_max'] = maxv
    return ob


def rot_about(axis, deg, pivot):
    p = V(*pivot)
    return Matrix.Translation(p) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-p)


def clean_materials(ob):
    """Imported glTF materials may contain helper nodes the export drops: keep Principled + images + normal."""
    for slot in ob.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        for nd in list(m.node_tree.nodes):
            if nd.bl_idname not in ALLOWED:
                m.node_tree.nodes.remove(nd)


def model(asset, ctx, name, x, z, w, d, y0=0.0, h=None, yaw=0.0, decimate=None):
    ob = import_model(asset, ctx.col, name)
    clean_materials(ob)
    if decimate:
        # Flat floors/rims stay flat: collapse decimation tilts them a little, and a tilted floor 4 mm above
        # another flat face reads as a coplanar overlap (M-021 audit). Snap vertices back onto those planes.
        flat = sorted({round(ob.data.vertices[i].co.z, 6) for poly in ob.data.polygons if abs(poly.normal.z) > .9999
                       for i in poly.vertices})
        span = max(v.co.z for v in ob.data.vertices) - min(v.co.z for v in ob.data.vertices)
        mod = ob.modifiers.new('decimate', 'DECIMATE')
        mod.ratio = decimate
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear()
        ob.data = me
        tol = span * .006
        for v in me.vertices:
            near = min(flat, key=lambda q: abs(q - v.co.z)) if flat else None
            if near is not None and abs(near - v.co.z) < tol:
                v.co.z = near
        bm = bmesh.new(); bm.from_mesh(me)                 # decimation leaves zero-area slivers
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
        bm.to_mesh(me); bm.free()
    fit_to(ob, x, z, w, d, y0=y0, h=h, yaw_deg=yaw)
    return ob


# ---------- soft goods ----------

WEAVES = ['cotton_jersey', 'jersey_melange', 'rough_linen', 'stretch_poplin', 'waffle_pique_cotton', 'poly_wool_herringbone',
          'polar_fleece']
GARMENTS = ['#1d2230', '#2a2a2a', '#5b6470', '#3d4a35', '#c9b79a', '#4a3529', '#7d8ea3', '#6b1f2a',
            '#e4e2dc', '#33363d', '#8a6f55', '#202020', '#9aa4ad', '#55606e', '#7a3b2e', '#a9a39a']


def garment(p, m, rnd, x, zr, top, ln, wd, th, mat, sleeves):
    """A hanging shirt/jacket seen from the side: lofted body with shoulders, folds and a wavy hem,
    optional sleeves, and a wire hanger hooked over the rail."""
    NR, NP = 9, 14
    ph = rnd.uniform(0, 6.3)
    nf = rnd.uniform(2.5, 4.5)
    rings = []
    for j in range(NR + 1):
        t = j / NR
        y = top - ln * (1 - t)
        wz = wd / 2 * (1.04 - .1 * t) if j < NR else wd / 2 * .93
        if j == NR:
            y = top - .05
        tx = th / 2 * (.75 + .35 * math.sin(math.pi * min(t, .95)))
        amp = .014 * (1 - t) ** 1.3
        ring = []
        for k in range(NP):
            a = 2 * math.pi * k / NP
            sx, sz = spow(math.cos(a), .6), spow(math.sin(a), .5)
            fx = amp * math.sin(sz * math.pi * nf + ph)
            yy = y + (.015 * math.sin(sz * 7 + ph) if j == 0 else 0)
            ring.append((x + tx * sx + fx, zr + wz * sz, yy))
        rings.append(ring)
    rings.append([(x + th * .12 * spow(math.cos(2 * math.pi * k / NP), .6), zr + wd * .14 * spow(math.sin(2 * math.pi * k / NP), .5),
                   top) for k in range(NP)])
    p.loft(rings, mat, caps=True)
    if sleeves:
        for s in (-1, 1):
            z0 = zr + s * wd / 2 * .9
            step = .12 + .008 * math.sin(x * 211 + s)       # sleeve lengths differ: neighbours' cuffs not coplanar (M-021)
            pts = [(x + rnd.uniform(-.01, .01), z0 - s * .012 * i * i, top - .06 - i * step) for i in range(5)]
            p.tube(pts, .032, mat, seg=7)
    # hanger: hook over the rail (r 11 mm at 1.49 m) and the shoulder bar
    hc = p.mi(m.handle)
    hook = [(x, zr + .018 * math.sin(a), 1.49 + .018 * math.cos(a)) for a in [i * math.pi / 4 for i in range(-1, 6)]]
    hook = [(x, zr, top + .02)] + hook[::-1]
    p.tube(hook, .0022, m.handle, seg=4, caps=False)
    p.tube([(x, zr - wd * .46, top - .03), (x, zr, top + .02), (x, zr + wd * .46, top - .03)], .0035, m.handle, seg=5)


def folded(p, m, rnd, x0, x1, z0, z1, y, th, mat):
    """A folded garment: soft slab with a rolled front edge."""
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    def d(x_, z_, y_, xn, zn, yn):
        return (x_, z_, y_ + .004 * math.sin(xn * 5 + zn * 3) * max(0.0, yn))   # flat underside rests on the shelf
    p.sq((cx, cz, y + th / 2), ((x1 - x0) / 2, (z1 - z0) / 2, th / 2), mat, e=(.25, .15), n=(6, 16), deform=d)


def sneaker(p, m, x, z0, z1, y, mat, sole):
    """Shoe pointing toward +z (toe at z1)."""
    L = z1 - z0
    cz = (z0 + z1) / 2
    p.sq((x, cz, y + .012), (.045, L / 2, .013), sole, e=(.2, .45), n=(6, 14))
    def d(x_, z_, y_, xn, zn, yn):
        k = (zn + 1) / 2                       # 0 heel … 1 toe
        drop = max(0, k - .45) * .09 * max(yn, 0)
        return (x_, z_, y_ - drop)
    p.sq((x, cz - .01, y + .055), (.042, L / 2 - .012, .045), mat, e=(.45, .5), n=(8, 14), deform=d)


# ---------- furniture ----------

def wardrobe(ctx, m):
    """Open wardrobe (no doors in the photos): dark-red carcass, two hanging bays, a shelf column, a top shelf."""
    x0, x1, z0, z1, h = 2.394, 2.394 + 1.8333, WALL_N, WALL_N + .5455, 1.9
    t = .025
    p = P()
    p.box(x0 + t, x1 - t, z0, z0 + .01, .08, h - t, m.red_in, bev=0)              # back: between sides, under top
    p.box(x0, x0 + t, z0, z1, 0, h - t, m.red, bev=.004)                         # sides end under the top
    p.box(x1 - t, x1, z0, z1, 0, h - t, m.red, bev=.004)
    p.box(x0, x1, z0, z1, h - t, h, m.red, bev=.004)
    p.box(x0 + t, x1 - t, z1 - .045, z1 - .025, 0, .08, m.red, bev=.003)
    p.box(x0 + t, x1 - t, z0 + .012, z1 - .003, .08, .1, m.red, bev=.003)
    p.box(x0 + t, x1 - t, z0 + .012, z1 - .003, 1.55, 1.568, m.red, bev=.003)
    p.box(x0 + t, x1 - t, z1 - .022, z1, h - .1, h - t, m.red, bev=.003)          # top front rail
    px = [3.12, 3.52]
    for x in px:
        p.box(x, x + .018, z0 + .012, z1 - .003, .1, 1.55, m.red, bev=.003)
    for k in range(1, 6):
        y = .1 + k * .24
        p.box(px[0] + .018, px[1], z0 + .012, z1 - .006, y, y + .018, m.red, bev=.003)
    rails = [(x0 + t, px[0]), (px[1] + .018, x1 - t)]
    zr = (z0 + z1) / 2
    for a, b in rails:
        p.cyl((a, zr, 1.49), (b, zr, 1.49), .011, m.chrome, seg=12, caps=False)
        for e in (a, b):                                                              # rail sockets
            s = 1 if e == a else -1
            p.cyl((e, zr, 1.49), (e + s * .012, zr, 1.49), .02, m.chrome, seg=12)
    ob = p.object('andrei__andreiOpenWardrobe', ctx.col, uv_scale=1.6)
    ctx.furniture(ob, 'andreiOpenWardrobe')

    rnd = random.Random(4)
    c = P()
    for bi, (a, b) in enumerate(rails):
        x = a + .06
        while x < b - .06:
            th = rnd.uniform(.06, .1)
            ln = rnd.uniform(.6, .98)
            wd = rnd.uniform(.40, .46)
            mat = m.fabric(rnd.choice(GARMENTS), denim=rnd.random() < .18, weave=WEAVES[int(x * 53) % len(WEAVES)])
            garment(c, m, rnd, x, zr + rnd.uniform(-.01, .01), 1.445, ln, wd, th, mat, sleeves=rnd.random() < .6)
            x += th * rnd.uniform(.6, .8)
    for k in range(6):                                                             # folded stacks
        y = .1 + k * .24 + (.018 if k else 0) + .001
        for i in range(rnd.randint(2, 4)):
            th = rnd.uniform(.035, .055)
            dx = rnd.uniform(-.012, .012)
            folded(c, m, rnd, px[0] + .04 + dx, px[1] - .025 + dx, z0 + .12, z1 - .06, y, th,
                   m.fabric(rnd.choice(GARMENTS), weave=WEAVES[(k * 3 + i) % len(WEAVES)]))
            y += th - .004
    for a, b in rails:                                                              # shoes
        x = a + .06
        while x + .2 < b:
            colr = rnd.choice(['#e4e3df', '#1c1c1c', '#2b2f3a', '#d9d4cb', '#6d4a32'])
            for s in (0, .1):
                sneaker(c, m, x + s, z1 - .33, z1 - .06, .1015, m.flat(colr, 'fabric'), m.white if colr != '#e4e3df' else m.rubber)
            x += .24
    c.box(2.45, 2.80, z0 + .05, z0 + .40, 1.568, 1.70, m.cardboard, bev=.004)
    def bag(x_, z_, y_, xn, zn, yn):
        return (x_, z_ + .02 * (1 - yn), y_)
    c.sq((2.95, z0 + .2, 1.568 + .1), (.1, .13, .1), m.fabric('#2a2a2a'), e=(.4, .35), n=(8, 14), deform=bag)
    c.box(3.6, 3.95, z0 + .06, z0 + .40, 1.568, 1.66, m.white, bev=.006)
    c.box(3.65, 3.92, z0 + .09, z0 + .37, 1.66, 1.74, m.cardboard, bev=.004)
    for i, xx in enumerate((3.2, 3.27, 3.36)):
        y0 = 1.568
        hh = .14 + .03 * i
        c.lathe(xx, z1 - .15, [(.026, y0), (.028, y0 + .01), (.028, y0 + hh - .04), (.014, y0 + hh - .015), (.012, y0 + hh)],
                m.white_gloss if i != 1 else m.plastic, seg=12)
    for i, colr in enumerate(['#c2263a', '#1d4fb8', '#e3b21b', '#2b8c46']):           # race medals
        zz = z1 - .045 - i * .075                                                 # discs apart (no overlap)
        c.box(px[0] - .004, px[0] + .003, zz - .02, zz, 1.10 + i * .03, 1.54, m.flat(colr, 'fabric'), bev=0)   # back hidden in the divider
        c.cyl((px[0] - .006, zz - .01, 1.10 + i * .03), (px[0] - .012, zz - .01, 1.10 + i * .03), .035,
              m.flat('#c9a23e', 'metal_brushed', 1.0), seg=16)
    c.object('andrei__andreiOpenWardrobe_contents', ctx.col, uv_scale=2.0, parent=ob)


def brick_column(ctx, m):
    """The dark brick column between the wardrobe and the door: brick by brick (running bond, bonded corners)
    around a mortar core; the face against the wardrobe only shows above it (1.9 m)."""
    x0, x1, z0, z1 = 4.227, 4.227 + .4242, WALL_N, WALL_N + .5455
    rnd = random.Random(21)
    p = P()
    inset = .012
    p.box(x0 + inset, x1 - inset, z0 + .008, z1 - inset, 0, H, m.mortar, bev=0)   # back 8 mm off the brick ends
    ch = H / 35
    blen, gap, deep = .24, .011, .1
    for c in range(35):
        y0, y1 = c * ch + gap / 2, (c + 1) * ch - gap / 2
        if c == 0:
            y1 = .064               # bottom course top clear of the skirting top (0.07 m), no shared plane
        corner_front = c % 2 == 0
        west = (c + 1) * ch > 1.9                    # this course has bricks on the face above the wardrobe
        faces = [  # (axis, fixed value, start, end, outward sign)
            ('z', z1, x0 if (corner_front or not west) else x0 + deep, x1 if corner_front else x1 - deep, 1),
            ('x', x1, z1 - deep if corner_front else z1, z0, 1),
        ]
        if west:
            faces.append(('x', x0, z1 - deep if corner_front else z1, z0, -1))
        for axis, fixed, a, b, sign in faces:
            L = abs(b - a)
            d = 1 if b > a else -1
            off = (blen / 2 if c % 2 else 0) + (.06 if axis == 'x' else 0)
            cuts = [0.0]
            s = blen - off if off else blen
            while s < L - .06:
                cuts.append(s); s += blen + gap
            cuts.append(L)
            for i in range(len(cuts) - 1):
                u0, u1 = cuts[i] + (gap / 2 if i else 0), cuts[i + 1] - (gap / 2 if i < len(cuts) - 2 else 0)
                if u1 - u0 < .03:
                    continue
                out = fixed + sign * rnd.uniform(-.002, .002)
                inner = fixed - sign * deep
                p0, p1 = a + d * u0, a + d * u1
                mat = m.bricks[rnd.randrange(len(m.bricks))]
                if axis == 'z':
                    p.box(p0, p1, inner, out, y0, y1, mat, bev=.005)
                else:
                    p.box(inner, out, p0, p1, y0, y1, mat, bev=.005)
    ob = p.object('andrei__andreiBrickColumn', ctx.col, uv_scale=2.5)
    ctx.furniture(ob, 'andreiBrickColumn')


def crate(ctx, m):
    """Two stacked plastic crates (CC0 plastic_crate_01) with clothes in the top one."""
    x, z, w, d = 4.909, WALL_N, .2879, .5455
    # Clear of the skirting (12 mm proud along the north and east walls) by >= 2 mm.
    x, z, w, d = x, z + .014, WALL_E - .014 - x - .003, d - .028
    lo = model('plastic_crate_01', ctx, 'andrei__andreiCrate', x + .005, z, w - .005, d, h=.25, yaw=0, decimate=.3)
    dims = lo.dimensions
    if dims.x > dims.y * 1.05:      # long side along the plan's z
        bpy.data.objects.remove(lo)
        lo = model('plastic_crate_01', ctx, 'andrei__andreiCrate', x + .005, z, w - .005, d, h=.25, yaw=90, decimate=.3)
    ctx.furniture(lo, 'andreiCrate')
    # The model's underside has a second down-facing layer 2 mm above its bottom, overlapping it (coplanar within
    # 2 mm, M-021 audit). It is hidden under the crate: drop it.
    bm = bmesh.new(); bm.from_mesh(lo.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.999 and .0008 < f.calc_center_median().z < .0035],
                     context='FACES')
    bm.to_mesh(lo.data); bm.free()
    top_h = lo.dimensions.z
    hi = lo.copy(); hi.data = lo.data.copy(); hi.name = 'andrei__andreiCrate_top'
    ctx.col.objects.link(hi)
    hi.location.z = lo.location.z + top_h + .001                  # rests 1 mm above the lower crate's rim
    attach(hi, lo)
    # The clothes lie on the top crate's inner floor (its biggest up-facing face near the bottom).
    floor_z = {}
    for poly in lo.data.polygons:
        if poly.normal.z > .999 and poly.center.z < .03:
            floor_z[round(poly.center.z, 4)] = floor_z.get(round(poly.center.z, 4), 0) + poly.area
    inner = max(floor_z, key=floor_z.get) if floor_z else .006
    p = P()
    rnd = random.Random(3)
    yb = top_h + .001 + inner + .001
    for i, colr in enumerate(('#4b5563', '#2a2a2a', '#7d8ea3')):
        folded(p, m, rnd, x + .03, x + w - .03, z + .05 + i * .02, z + d - .06 - i * .03, yb + i * .045, .05, m.fabric(colr, weave='jersey_melange'))
    p.object('andrei__andreiCrate_clothes', ctx.col, uv_scale=2.0, parent=lo)


def dryer(ctx, m):
    """Folding A-frame clothes rack in front of the radiator, wires along the room's z, a towel and a T-shirt."""
    za, zb = 6.545, 7.50
    h = .99
    frames = [(1.975, 2.125), (2.305, 2.165)]
    p = P()
    def side(f, y):
        xb, xt = frames[f]
        return xb + (xt - xb) * y / h
    for f, (xb, xt) in enumerate(frames):
        for z in (za, zb):
            p.tube([(xb, z, .02), (xt, z, h - .03), (xt + (.012 if f == 0 else -.012), z + (.02 if z == za else -.02), h)], .009, m.steel, seg=8)
            p.lathe(xb, z, [(.012, 0), (.013, .012), (.009, .03)], m.rubber, seg=8)       # feet caps
        p.cyl((xt, za + .02, h), (xt, zb - .02, h), .009, m.steel, seg=8)
        p.cyl((side(f, .05), za, .05), (side(f, .05), zb, .05), .007, m.steel, seg=8)
        for k in range(10):
            y = .2 + k * .08
            p.cyl((side(f, y), za, y), (side(f, y), zb, y), .0025, m.steel, seg=5, caps=False)
    for z in (za, zb):
        p.cyl((side(0, .3), z, .3), (side(1, .3), z, .3), .006, m.steel, seg=6)
        p.sq((frames[0][1] + .02, z, h), (.028, .02, .022), m.white, e=(.4, .4), n=(6, 10))   # hinge block
    rnd = random.Random(5)
    for (z0, z1, colr, drop_a, drop_b) in ((6.62, 6.98, '#2e6f8f', .45, .38), (7.08, 7.42, '#7d2030', .32, .26)):
        NZ, NS = 14, 9
        prof = []
        for s in range(NS):
            t = s / (NS - 1)
            if t < .4:
                y = h - drop_a * (1 - t / .4); x = side(0, y) - .014
            elif t > .6:
                y = h - drop_b * ((t - .6) / .4); x = side(1, y) + .014
            else:
                k = (t - .4) / .2
                x = side(0, h) - .014 + (side(1, h) - side(0, h) + .028) * k
                y = h + .012 + .006 * math.sin(k * math.pi)
            prof.append((x, y))
        grid = []
        for i in range(NZ + 1):
            z = z0 + (z1 - z0) * i / NZ
            row = []
            for s, (x, y) in enumerate(prof):
                hang = 1 - min(1, (y - (h - .5)) / .5)
                wob = .012 * hang * math.sin(i * 1.3 + s * .7 + rnd.uniform(0, .3))
                row.append((x + (wob if x < 2.14 else -wob), z + .01 * hang * math.sin(i * .9), y))
            grid.append(row)
        p.sheet(grid, .004, m.fabric(colr, weave='waffle_pique_cotton'))     # towels
    ob = p.object('andrei__clothesDryer', ctx.col, uv_scale=2.0)
    ctx.furniture(ob, 'clothesDryer')


def rug(ctx, m):
    """Beige shag rug: a soft base plus a few thousand leaning yarn tufts (5-sided cones)."""
    x0, z0, w, d = 2.803, 6.197, 1.4242, 1.2273
    p = P()
    p.box(x0 + .015, x0 + w - .015, z0 + .015, z0 + d - .015, .001, .012, m.rug, bev=.005, seg=2, smooth=True)
    ob = p.object('andrei__andreiRug', ctx.col, uv_scale=1.2)
    ctx.furniture(ob, 'andreiRug')
    # Tufts: own decor object that borrows the base's lightmap UVs (tools/blender/bake.py lightmap_from).
    p = P()
    rnd = random.Random(8)
    faces = []
    n = 5200
    for _ in range(n):
        x = rnd.uniform(x0 + .01, x0 + w - .01)
        z = rnd.uniform(z0 + .01, z0 + d - .01)
        r = rnd.uniform(.006, .01)
        lean = rnd.uniform(0, 2 * math.pi)
        lx, lz = math.cos(lean) * rnd.uniform(.004, .014), math.sin(lean) * rnd.uniform(.004, .014)
        apex = p.bm.verts.new(V(x + lx, z + lz, rnd.uniform(.022, .03)))
        a0 = rnd.uniform(0, 1.3)
        ring = [p.bm.verts.new(V(x + r * math.cos(a0 + k * 1.2566), z + r * math.sin(a0 + k * 1.2566), .009)) for k in range(5)]
        for k in range(5):
            faces.append(p.bm.faces.new((ring[k], ring[(k + 1) % 5], apex)))
    bmesh.ops.recalc_face_normals(p.bm, faces=faces)
    p._paint(faces, m.rug, True)
    tufts = p.object('andrei__decor__rug_tufts', ctx.col, uv_scale=1.2)
    tufts['lightmap_from'] = ob.name


def chair(ctx, m):
    """Black office chair: five-star base with twin-wheel casters, gas lift, contoured seat and backrest, arms."""
    cx, cz = 4.394 + .2273, 7.485 + .2273
    p = P()
    for k in range(5):
        a = math.radians(90 + k * 72)
        ca, sa = math.cos(a), math.sin(a)
        rings = []
        for i in range(5):
            t = i / 4
            rr = .03 + .17 * t
            y = .09 - .025 * t + .008 * math.sin(t * math.pi)
            hw, hh = .016 - .006 * t, .014 - .004 * t
            px, pz = cx + rr * ca, cz + rr * sa
            nx, nz = -sa, ca
            rings.append([(px + nx * hw * spow(math.cos(q), .4), pz + nz * hw * spow(math.cos(q), .4), y + hh * spow(math.sin(q), .4))
                          for q in [2 * math.pi * j / 8 for j in range(8)]])
        p.loft(rings, m.plastic, caps=True)
        tx, tz = cx + .2 * ca, cz + .2 * sa
        p.cyl((tx, tz, .065), (tx, tz, .05), .007, m.chrome, seg=8)
        p.sq((tx, tz, .045), (.016, .016, .012), m.plastic, e=(.5, .5), n=(6, 10))
        nx, nz = -sa, ca
        for s in (-1, 1):
            wx, wz = tx + nx * .012 * s + ca * .008, tz + nz * .012 * s + sa * .008
            p.cyl((wx - nx * .006, wz - nz * .006, .024), (wx + nx * .006, wz + nz * .006, .024), .024, m.plastic, seg=14)
    p.lathe(cx, cz, [(.0, .07), (.048, .07), (.05, .1), (.03, .11), (.028, .3), (.022, .31)], m.plastic, seg=16)
    p.lathe(cx, cz, [(.019, .3), (.019, .42)], m.chrome, seg=14)
    p.box(cx - .1, cx + .1, cz - .11, cz + .1, .40, .44, m.plastic, bev=.008, seg=2)
    p.cyl((cx + .1, cz + .05, .42), (cx + .2, cz + .1, .43), .006, m.plastic, seg=6)       # tilt lever
    def seat(x_, z_, y_, xn, zn, yn):
        dish = -.012 * (1 - xn * xn) * max(0, yn)
        fall = -.03 * max(0, zn - .6) ** 2 / .16 * (1 if yn > -.5 else .3)
        return (x_, z_, y_ + dish + fall)
    p.sq((cx, cz + .01, .485), (.228, .205, .042), m.leather, e=(.25, .3), n=(10, 18), deform=seat)
    zb = cz - .19
    tilt = rot_about('X', -6, (cx, zb, .5))
    bar = [(cx, cz - .05, .42), (cx, zb - .005, .45), (cx, zb - .01, .62)]
    p.tube(bar, .016, m.plastic, seg=8)
    def back(x_, z_, y_, xn, zn, yn):
        wrap = .045 * xn * xn
        lumb = -.012 * math.exp(-((yn + .35) / .3) ** 2)
        return (x_, z_ + wrap + lumb, y_)
    bf = p.sq((cx, zb, .735), (.205, .026, .165), m.leather, e=(.3, .35), n=(12, 18), deform=back)
    bmesh.ops.transform(p.bm, matrix=tilt, verts=list({v for f in bf for v in f.verts}))
    for s in (-1, 1):
        ax = cx + s * .21
        p.tube([(ax, cz - .02, .44), (ax, cz - .02, .58), (ax - s * .005, cz - .03, .655)], .011, m.plastic, seg=8)
        p.sq((ax - s * .005, cz - .01, .668), (.026, .12, .014), m.plastic, e=(.4, .3), n=(6, 14))
    ob = p.object('andrei__andreiChair', ctx.col, uv_scale=3.0)
    ctx.furniture(ob, 'andreiChair')


def bed(ctx, m):
    """Light-beech single bed: base with two storage drawers [open], curved headboard along the wall, end panel at
    the window; mattress, teal leaf-print duvet with folds, pillow and a folded blanket."""
    x0, x1, z0, z1 = 1.97, 1.97 + 2.0455, 7.742, 7.742 + .8636
    p = P()
    zf = z0 + .012
    zb = z1 - .03
    p.box(x0 + .028, x1, zf, zb, .0, .035, m.wood_dark, bev=.002)                      # plinth (recessed below)
    p.box(x1 - .02, x1, zf, zb, .035, .36, m.wood, bev=.004)                          # foot side
    p.box(x0 + .028, x1 - .02, zb - .018, zb, .035, .36, m.wood, bev=.003)            # back
    p.box(x0 + .028, x1 - .02, zf, zf + .02, .30, .36, m.wood, bev=.004)              # front top rail
    p.box(x0 + .028, x1 - .02, zf, zf + .02, .035, .055, m.wood, bev=.003)            # front bottom rail
    mids = [x0 + .028, x0 + .62, x0 + 1.52, x1 - .02]
    for xm in mids[1:3]:
        p.box(xm - .01, xm + .01, zf, zf + .02, .055, .30, m.wood, bev=.003)          # drawer dividers
    p.box(x0 + .06, x1 - .03, zf + .03, zb - .03, .345, .36, m.wood_dark, bev=0)      # slat deck
    p.box(x0 + .03, mids[1] - .01, zf + .019, zf + .02, .055, .30, m.wood, bev=0)     # fixed panel (window end)
    p.box(mids[2] + .01, x1 - .02, zf + .019, zf + .02, .055, .30, m.wood, bev=0)     # fixed panel (desk end)
    n = 30
    def head_y(t):
        return .58 + .26 * (1 - t) ** 1.6 + .03 * math.sin(t * math.pi)
    zt0, zt1 = z1 - .03, z1 - .004
    xs = [x0 + .028 + (x1 - x0 - .028) * i / n for i in range(n + 1)]
    rings = []
    for i, x in enumerate(xs):                     # headboard: lofted along x with a rounded top edge
        yt = head_y(i / n)
        rings.append([(x, zt0, .0), (x, zt1, .0), (x, zt1, yt - .006), (x, zt1 - .006, yt), (x, zt0 + .006, yt), (x, zt0, yt - .006)])
    p.loft(rings, m.wood, caps=True, smooth=False)
    ne = 16
    rings = []
    for i in range(ne + 1):                        # end panel at the window, its top falling to the front
        t = i / ne
        z = z1 - .004 - (z1 - .004 - zf + .006) * t
        y = .86 - .3 * (math.sin(t * math.pi / 2) ** 1.4)
        rings.append([(x0, z, .0), (x0 + .028, z, .0), (x0 + .028, z, y - .006), (x0 + .022, z, y), (x0 + .006, z, y), (x0, z, y - .006)])
    p.loft(rings, m.wood, caps=True, smooth=False)
    ob = p.object('andrei__andreiBed', ctx.col)
    ctx.furniture(ob, 'andreiBed')

    # Two storage drawers (open toward the room: Blender +Y = game -z).
    for name, a, b in (('drawer_left', mids[1] + .0125, (mids[1] + mids[2]) / 2 - .0015),
                       ('drawer_right', (mids[1] + mids[2]) / 2 + .0015, mids[2] - .0125)):
        d = P()
        fy0, fy1 = .058, .297
        d.box(a, b, zf - .004, zf + .016, fy0, fy1, m.wood, bev=.004, seg=2)          # front, 2-3 mm gaps
        gx0, gx1 = (a + b) / 2 - .12, (a + b) / 2 + .12
        d.box(gx0, gx1, zf - .0065, zf - .003, fy1 - .045, fy1 - .028, m.wood_dark, bev=.003)   # finger pull, 2.5 mm proud
        d.box(gx0, gx1, zf - .014, zf - .0065, fy1 - .03, fy1 - .022, m.wood, bev=.003)
        d.box(a + .02, a + .032, zf + .016, zf + .5, .07, .24, m.wood, bev=.002)       # drawer box
        d.box(b - .032, b - .02, zf + .016, zf + .5, .07, .24, m.wood, bev=.002)
        d.box(a + .032, b - .032, zf + .488, zf + .5, .07, .24, m.wood, bev=.002)
        d.box(a + .032, b - .032, zf + .016, zf + .488, .07, .08, m.wood_dark, bev=0)
        open_part(d, ctx, 'andreiBed', name, ob, ((a + b) / 2, zf - .004, (fy0 + fy1) / 2), 'drawer', 'y', .4)

    # Bedding.
    b = P()
    mx0, mx1, mz0, mz1 = x0 + .035, x1 - .025, zf + .025, zb - .012
    mcx, mcz = (mx0 + mx1) / 2, (mz0 + mz1) / 2
    b.sq((mcx, mcz, .425), ((mx1 - mx0) / 2, (mz1 - mz0) / 2, .065), m.sheet, e=(.18, .12), n=(8, 32))
    top = .49
    rnd = random.Random(12)
    folds = [(rnd.uniform(mx0, mx1 - .25), rnd.uniform(.4, 1.0), rnd.uniform(.03, .08), rnd.uniform(.008, .02)) for _ in range(9)]
    def fold_h(x, s):
        hgt = 0
        for fx, ang, wdt, amp in folds:
            dd = (x - fx) * math.cos(ang) + s * math.sin(ang) * .6
            hgt += amp * math.exp(-(dd / wdt) ** 2)
        return hgt
    dx0, dx1 = mx0 + .02, mx1 - .24
    NX, path = 44, []
    zfront = zf - .014                                    # the hem hangs in front of the bed's top rail
    for i in range(10):                                   # cross-section: from the wall over the top to the hem
        path.append((mz1 - .005 - (mz1 - zfront - .07) * i / 9, top + .03))
    for i in range(1, 6):
        a = i / 5 * math.pi / 2
        path.append((zfront + .07 - .07 * math.sin(a), top + .03 - .07 * (1 - math.cos(a))))
    for i in range(1, 5):
        path.append((zfront, top - .04 - .045 * i))
    grid = []
    for i in range(NX + 1):
        x = dx0 + (dx1 - dx0) * i / NX
        endfall = max(0, 1 - min(i, NX - i) / 2.5)
        row = []
        for s, (z, y) in enumerate(path):
            hang = max(0, (top - .04 - y) / .18)
            yy = y + fold_h(x, s * .05) * (1 - hang) - .03 * endfall * (1 - hang)
            zz = z - hang * .003 * (1 + math.sin(x * 23 + s))
            if s == len(path) - 1:
                yy += .012 * math.sin(x * 17)
            row.append((x, zz, yy))
        grid.append(row)
    b.sheet(grid, .03, m.bedding)
    def pillow(x_, z_, y_, xn, zn, yn):
        pinch = 1 - .55 * max(abs(xn), abs(zn)) ** 3
        return (x_, z_, .555 + (y_ - .555) * pinch + .006 * math.sin(xn * 4) * yn)
    b.sq((mx0 + .3, mcz + .03, .555), (.25, .32, .07), m.bedding, e=(.45, .2), n=(10, 24), deform=pillow)
    def blanket(x_, z_, y_, xn, zn, yn):
        return (x_ + .01 * math.sin(zn * 6), z_, y_ + .004 * math.sin(xn * 5 + zn * 4) * max(0.0, yn))
    # Folded blanket on the duvet near the foot: it rests on the highest duvet point under it, and each fold
    # rests on the one below (they used to sink into the duvet and into each other, M-021).
    bx, bz = dx1 - .25, mcz - .02
    under = [q[2] + .015 for row in grid for q in row if abs(q[0] - bx) < .19 and abs(q[1] - bz) < .31]
    y = (max(under) if under else top + .045) + .001
    for k, hh in enumerate((.03, .026, .024)):
        ry = hh / 2 + .006
        b.sq((bx + .006 * k, bz, y + ry), (.17 - .01 * k, .3 - .015 * k, ry), m.blanket, e=(.3, .15), n=(6, 18), deform=blanket)
        y += 2 * ry + .001
    b.object('andrei__andreiBed_bedding', ctx.col, uv_scale=1.8, parent=ob)


def desk(ctx, m):
    """Beech desk: top, side panel, modesty panel and an east pedestal with a drawer and a door [open]."""
    x0, x1, z0, z1, h = 4.091, 4.091 + 1.0606, 8.061, 8.061 + .5455, .75
    x1 -= .01; z1 -= .01
    p = P()
    p.box(x0, x1, z0, z1, h - .025, h, m.wood, bev=.004, seg=2)
    p.box(x0 + .015, x0 + .035, z0 + .02, z1 - .01, 0, h - .025, m.wood, bev=.003)
    px0 = x1 - .38
    p.box(px0, px0 + .02, z0 + .02, z1 - .01, 0, h - .025, m.wood, bev=.003)
    p.box(x1 - .02, x1, z0 + .02, z1 - .01, 0, h - .025, m.wood, bev=.003)
    p.box(px0 + .02, x1 - .02, z0 + .04, z1 - .01, 0, .05, m.wood_dark, bev=0)
    p.box(px0 + .02, x1 - .02, z0 + .04, z1 - .02, .535, .55, m.wood, bev=.002)          # shelf under the drawer
    p.box(px0 + .02, x1 - .02, z1 - .02, z1 - .01, .05, h - .025, m.wood, bev=0)          # pedestal back
    p.box(x0 + .035, px0, z1 - .03, z1 - .012, .32, h - .025, m.wood, bev=.003)
    ob = p.object('andrei__andreiDesk', ctx.col)
    ctx.furniture(ob, 'andreiDesk')

    fz = z0 + .02
    dr = P()
    a, b = px0 + .0225, x1 - .0225
    dr.box(a, b, fz, fz + .018, .5525, h - .0275, m.wood, bev=.004, seg=2)
    hx = (a + b) / 2
    for s in (-1, 1):
        dr.cyl((hx + s * .045, fz, .65), (hx + s * .045, fz - .022, .65), .004, m.handle, seg=8)
    dr.tube([(hx - .055, fz - .022, .65), (hx + .055, fz - .022, .65)], .005, m.handle, seg=10)
    dr.box(a + .015, a + .027, fz + .018, z1 - .04, .57, .68, m.wood, bev=.002)
    dr.box(b - .027, b - .015, fz + .018, z1 - .04, .57, .68, m.wood, bev=.002)
    dr.box(a + .027, b - .027, z1 - .052, z1 - .04, .57, .68, m.wood, bev=.002)
    dr.box(a + .027, b - .027, fz + .018, z1 - .052, .565, .575, m.wood_dark, bev=0)
    open_part(dr, ctx, 'andreiDesk', 'drawer', ob, (hx, fz, (.5525 + h - .0275) / 2), 'drawer', 'y', .35)

    do = P()
    do.box(a, b, fz, fz + .018, .0525, .5325, m.wood, bev=.004, seg=2)
    ky = .44
    for s in (-1, 1):
        do.cyl((a + .035, fz, ky + s * .045), (a + .035, fz - .022, ky + s * .045), .004, m.handle, seg=8)
    do.tube([(a + .035, fz - .022, ky - .055), (a + .035, fz - .022, ky + .055)], .005, m.handle, seg=10)
    # Hinge on the east edge (vertical, Blender Z); opens outward toward the room (negative about Z).
    open_part(do, ctx, 'andreiDesk', 'door', ob, (b, fz + .009, .0525), 'hinge', 'z', -100.0)

    # Laptop (open), desk lamp, notebooks as decor on the top.
    lp = P()
    lx0, lx1, lz0, lz1 = 4.30, 4.64, 8.16, 8.39
    lp.box(lx0, lx1, lz0, lz1, h, h + .017, m.laptop, bev=.005, seg=2)
    for r in range(5):                                                   # keys
        for k in range(14):
            kx = lx0 + .03 + k * .0198
            kz = lz1 - .04 - r * .019
            lp.box(kx, kx + .016, kz - .015, kz, h + .017, h + .0195, m.keys, bev=0)
    lp.box(lx0 + .12, lx1 - .12, lz0 + .015, lz0 + .07, h + .016, h + .0192, m.keys, bev=0)   # trackpad (2 mm proud)
    tilt = rot_about('X', -15, (lx0, lz1, h + .017))
    lp.box(lx0, lx1, lz1 - .006, lz1, h + .017, h + .017 + .225, m.laptop, bev=.004, seg=2, xf=tilt)
    lp.box(lx0 + .012, lx1 - .012, lz1 - .0085, lz1 - .0055, h + .03, h + .017 + .212, m.screen, bev=0, xf=tilt)
    lp.object('andrei__decor__laptop', ctx.col, uv_scale=4.0)
    la = P()
    lx, lz = 4.98, 8.46
    la.lathe(lx, lz, [(.0, h), (.065, h), (.066, h + .008), (.05, h + .02), (.012, h + .03), (.009, h + .04)], m.lampshade, seg=20)
    la.lathe(lx, lz, [(.008, h + .03), (.008, h + .29)], m.chrome, seg=10)
    la.lathe(lx, lz, [(.018, h + .26), (.02, h + .3)], m.white, seg=12)
    shade = [(.08, h + .25), (.078, h + .262), (.06, h + .33), (.052, h + .36), (.05, h + .365)]
    rings = [[(lx + r * math.cos(2 * math.pi * k / 24), lz + r * math.sin(2 * math.pi * k / 24), y) for k in range(24)] for r, y in shade]
    inner = [[(lx + (r - .002) * math.cos(2 * math.pi * k / 24), lz + (r - .002) * math.sin(2 * math.pi * k / 24), y) for k in range(24)] for r, y in reversed(shade)]
    la.loft(rings + inner, m.lampshade, caps=False, recalc=False)
    la.object('andrei__decor__desk_lamp', ctx.col, uv_scale=4.0)
    nb = P()
    nb.box(4.70, 4.92, 8.15, 8.45, h, h + .015, m.fabric('#2b3d5c'), bev=.003)
    nb.box(4.715, 4.905, 8.165, 8.435, h + .015, h + .022, m.flat('#e2ded2', 'paper'), bev=.002)
    nb.cyl((4.83, 8.2, h + .024), (4.83, 8.36, h + .024), .004, m.flat('#1f4fa0', 'plastic_gloss'), seg=8)
    nb.object('andrei__decor__notebooks', ctx.col, uv_scale=4.0)


# ---------- decor ----------

def curtains(ctx, m):
    """Mustard velvet curtain gathered at the north end of the window on a black rod with rings."""
    rx = WALL_W + .085
    rod = P()
    zr0, zr1 = 5.30, 8.25
    rod.cyl((rx, zr0, 2.42), (rx, zr1, 2.42), .011, m.rod, seg=12)
    for z, s in ((zr0, -1), (zr1, 1)):
        rod.cyl((rx, z, 2.42), (rx, z + s * .04, 2.42), .016, m.rod, seg=12, r2=.02)
        rod.sq((rx, z + s * .055, 2.42), (.021, .02, .021), m.rod, e=(.6, .6), n=(6, 10))
    for z in (zr0 + .15, zr1 - .15):
        rod.cyl((WALL_W, z, 2.42), (rx, z, 2.42), .007, m.rod, seg=8)
        rod.cyl((WALL_W, z, 2.42), (WALL_W + .01, z, 2.42), .028, m.rod, seg=14)
    rod.object('andrei__decor__curtain_rod', ctx.col)

    c = P()
    z0, z1 = WALL_N + .035, 5.51          # the sill runs 4 cm past the window (from z 5.521)
    NZ, NY = 48, 22
    folds = 7
    grid = []
    for i in range(NY + 1):
        y = .02 + (2.37 - .02) * i / NY
        t = 1 - y / 2.37                      # 0 top … 1 bottom
        row = []
        for j in range(NZ + 1):
            u = j / NZ
            amp = .022 + .02 * t
            ph = math.sin(u * folds * 2 * math.pi + .6 * t * math.sin(u * 3))
            x = rx - .005 + amp * ph
            z = z0 + (z1 - z0) * u + .012 * t * math.sin(u * math.pi) - .01 * t * u
            row.append((x, z, y))
        grid.append(row)
    c.sheet(grid, .004, m.curtain)
    for k in range(folds + 1):
        z = z0 + (z1 - z0) * k / folds
        c.cyl((rx, z - .003, 2.42), (rx, z + .003, 2.42), .02, m.rod, seg=10, caps=False)
        c.cyl((rx, z, 2.398), (rx, z, 2.375), .003, m.rod, seg=4)
    c.object('andrei__decor__curtain', ctx.col, uv_scale=1.5)


def leaf_shape(p, mat, base, direction, L, W, droop=.3, heart=False):
    """Bent leaf from a base point along a horizontal-ish direction (dx, dz) with droop; double-sided."""
    bx, bz, by = base
    dx, dz = direction
    nx, nz = -dz, dx
    pts_l, pts_r, mid = [], [], []
    for i in range(6):
        t = i / 5
        w = W * (math.sin(math.pi * min(1, t * 1.05)) ** (.6 if heart else .9)) * (1.25 - t * .5 if heart else 1)
        cx, cz = bx + dx * L * t, bz + dz * L * t
        cy = by + L * .25 * t - droop * L * t * t
        mid.append((cx, cz, cy))
        pts_l.append((cx + nx * w / 2, cz + nz * w / 2, cy + .1 * w))
        pts_r.append((cx - nx * w / 2, cz - nz * w / 2, cy + .1 * w))
    clamp = lambda q: (min(max(q[0], WALL_W + .008), WALL_W + .142), q[1], max(q[2], SILL_Y + .002))
    for i in range(5):
        for quad in ((mid[i], pts_l[i], pts_l[i + 1], mid[i + 1]), (mid[i], mid[i + 1], pts_r[i + 1], pts_r[i])):
            p.tri_fan([clamp(q) for q in quad], mat)


def plants(ctx, m):
    """Many potted plants on the window sill (video-andrei2): pothos on a moss stick, succulents, an African
    violet, small herbs. Everything stays ≤ 14 cm from the wall (decor rule); the sill top is at 0.85 m."""
    rnd = random.Random(9)
    x = WALL_W + .07
    y0 = SILL_Y
    n = 0
    def pot_lathe(p, z, r, hh, mat):
        p.lathe(x, z, [(r * .78, y0), (r * .8, y0 + .006), (r, y0 + hh - .012), (r * 1.06, y0 + hh - .01), (r * 1.06, y0 + hh),
                       (r * .95, y0 + hh), (r * .93, y0 + hh - .015)], mat, seg=16)
        p.lathe(x, z, [(r * .93, y0 + hh - .02), (0.0, y0 + hh - .02)], m.soil, seg=16)
    # 1: tall pothos climbing a moss stick
    p = P()
    z = 5.70
    pot_lathe(p, z, .06, .12, m.pot)
    p.cyl((x, z, y0 + .1), (x, z, y0 + .78), .009, m.stick, seg=8)
    vine = [(x + .02 * math.sin(i * .9), z + .025 * math.cos(i * .9), y0 + .1 + i * .045) for i in range(16)]
    p.tube(vine, .003, m.leaf2, seg=5, caps=False)
    for i, (vx, vz, vy) in enumerate(vine[2:]):
        a = i * 2.1
        leaf_shape(p, m.leaf if i % 3 else m.leaf3, (vx, vz, vy), (math.cos(a) * .5, math.sin(a)), rnd.uniform(.07, .1),
                   rnd.uniform(.05, .07), droop=.5, heart=True)
    p.object('andrei__decor__plant0', ctx.col, uv_scale=4.0)
    # 2,4: CC0 succulents in white pots
    for k, z in enumerate((5.93, 6.55)):
        ob = model('potted_plant_04', ctx, f'andrei__decor__succulent{k}', x - .062, z - .065, .124, .13, y0=y0, h=.2 if k == 0 else .16)
    # 3: African violet in a terracotta pot (rosette of round leaves, purple flowers)
    p = P()
    z = 6.18
    pot_lathe(p, z, .055, .09, m.flat('#9a5a3c', 'painted'))      # terracotta
    for i in range(14):
        a = i * 2.4
        leaf_shape(p, m.leaf2, (x, z, y0 + .085), (math.cos(a) * .6, math.sin(a)), rnd.uniform(.06, .08), .05, droop=.8, heart=True)
    for i in range(9):
        a = i * .7
        fx, fz = x + .015 * math.cos(a), z + .025 * math.sin(a)
        p.cyl((x, z, y0 + .09), (fx, fz, y0 + .14), .0015, m.leaf3, seg=4, caps=False)
        p.sq((fx, fz, y0 + .145), (.011, .011, .005), m.flower, e=(.6, .9), n=(4, 10))
        p.sq((fx, fz, y0 + .149), (.003, .003, .003), m.flat('#e8c33a', 'fabric'), e=(1, 1), n=(3, 6))
    p.object('andrei__decor__plant_violet', ctx.col, uv_scale=4.0)
    # 5..8: CC0 clay pots with herbs / a jade / a snake plant / a small fern
    specs = [(6.85, 'herb'), (7.15, 'snake'), (7.48, 'jade'), (7.82, 'herb')]
    for k, (z, kind) in enumerate(specs):
        pot = model('planter_pot_clay', ctx, f'andrei__decor__pot{k}', x - .055, z - .055, .11, .11, y0=y0, h=.1)
        p = P()
        ys = y0 + .085
        p.lathe(x, z, [(.046, ys), (0.0, ys)], m.soil, seg=14)
        if kind == 'snake':
            for i in range(9):
                a = i * 2.3
                bx, bz = x + .015 * math.cos(a), z + .025 * math.sin(a)
                hgt = rnd.uniform(.22, .36)
                wdt = rnd.uniform(.025, .035)
                rows = []
                for s in range(7):
                    t = s / 6
                    ww = wdt * (math.sin(math.pi * (.15 + .85 * t)) ** .4) * (1 - t * .7)
                    lean = .03 * t * t
                    rows.append([(bx + lean * math.cos(a) * .4 - ww / 2 * math.sin(a) * .4, bz + lean * math.sin(a) + ww / 2 * math.cos(a), ys + hgt * t),
                                 (bx + lean * math.cos(a) * .4 + ww / 2 * math.sin(a) * .4, bz + lean * math.sin(a) - ww / 2 * math.cos(a), ys + hgt * t)])
                p.sheet([[(min(max(q[0], WALL_W + .01), WALL_W + .14), q[1], q[2]) for q in r] for r in rows], .003,
                        m.flat('#3f6b2e', 'plastic_gloss'))
        elif kind == 'jade':
            for i in range(6):
                a = i * 1.1
                tip = (x + .03 * math.cos(a), z + .05 * math.sin(a), ys + rnd.uniform(.08, .14))
                p.tube([(x, z, ys), (x + .01 * math.cos(a), z + .02 * math.sin(a), ys + .05), tip], .005, m.stick, seg=5)
                for j in range(4):
                    b = a + j * 1.6
                    c = (tip[0] + .015 * math.cos(b) * .5, tip[1] + .018 * math.sin(b), tip[2] + .004 * j)
                    p.sq(c, (.009, .014, .005), m.flat('#4f7d3a', 'plastic_gloss'), e=(.7, .7), n=(4, 8))
        else:
            for i in range(16):
                a = i * 2.4
                st = (x + rnd.uniform(-.01, .01), z + rnd.uniform(-.015, .015), ys + rnd.uniform(.0, .08))
                p.cyl((x, z, ys), st, .0015, m.leaf2, seg=4, caps=False)
                leaf_shape(p, m.leaf if i % 2 else m.leaf3, st, (math.cos(a) * .5, math.sin(a)), rnd.uniform(.04, .065), .025, droop=.4)
        p.object(f'andrei__decor__plant{k + 1}', ctx.col, uv_scale=4.0)
    # A glass of water and a small red cloth on the sill (video-andrei2).
    g = P()
    g.lathe(x, 6.42, [(.0, y0), (.03, y0), (.033, y0 + .1), (.03, y0 + .1), (.028, y0 + .004), (0.0, y0 + .004)],
            m.glass, seg=16)
    g.object('andrei__decor__glass', ctx.col, uv_scale=4.0)


def ceiling_lamp(ctx, m):
    """Ceiling track bar with four adjustable spot heads (video-andrei1) and their Blender spot lights."""
    cx, cz = 3.52, 6.92
    p = P()
    p.lathe(cx, cz, [(.0, H - .028), (.065, H - .028), (.07, H - .018), (.07, H)], m.white, seg=24)
    p.cyl((cx, cz, H - .028), (cx, cz, H - .1), .008, m.spot, seg=8)
    p.box(cx - .4, cx + .4, cz - .012, cz + .012, H - .112, H - .088, m.spot, bev=.006, seg=2, smooth=True)
    targets = [(2.9, 8.2, .5), (3.2, 5.6, 1.1), (4.6, 8.3, .75), (4.2, 6.6, 0.0)]
    heads = [cx - .34, cx - .11, cx + .11, cx + .34]
    lights = []
    for hx, tgt in zip(heads, targets):
        piv = Vector(bl(hx, cz, H - .15))
        p.cyl((hx, cz, H - .112), (hx, cz, H - .125), .012, m.spot, seg=10)
        for s in (-1, 1):                                                   # yoke
            p.tube([(hx, cz, H - .125), (hx + s * .036, cz, H - .13), (hx + s * .036, cz, H - .15)], .003, m.spot, seg=5)
        d = (Vector(bl(*tgt)) - piv).normalized()
        q = Vector((0, 0, 1)).rotation_difference(d)
        prof = [(.0, -.05), (.024, -.05), (.03, -.04), (.031, .03), (.034, .045), (.034, .05), (.029, .05), (.029, .046)]
        rings = []
        for r, t in prof:
            rings.append([piv + q @ Vector((r * math.cos(2 * math.pi * k / 16), r * math.sin(2 * math.pi * k / 16), t)) for k in range(16)])
        p.loft_bl(rings, m.spot, caps=False)
        for k in range(3):                                                  # cooling rings at the back
            t = -.035 + k * .012
            ring = [[piv + q @ Vector(((.032) * math.cos(2 * math.pi * j / 16), (.032) * math.sin(2 * math.pi * j / 16), t + o)) for j in range(16)] for o in (0, .004)]
            p.loft_bl(ring, m.spot, caps=False)
        lens = [[piv + q @ Vector((r * math.cos(2 * math.pi * j / 16), r * math.sin(2 * math.pi * j / 16), .044)) for j in range(16)] for r in (.028, .0)]
        p.loft_bl(lens, m.bulb, caps=False)
        lights.append((piv + d * .06, d))
    p.object('andrei__decor__ceiling_spots', ctx.col, uv_scale=4.0)
    for k, (pos, d) in enumerate(lights):
        data = bpy.data.lights.new(f'andrei__light__{k}', 'SPOT')
        data.energy = 70.0
        data.color = (1.0, .86, .7)
        data.spot_size = math.radians(85)
        data.spot_blend = .6
        data.shadow_soft_size = .03
        ob = bpy.data.objects.new(data.name, data)
        ob.location = pos
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        ob['room'] = 'andrei'
        ctx.col.objects.link(ob)
    ctx.ceiling_light = False


def build(ctx):
    m = M(ctx.here)
    wardrobe(ctx, m)
    brick_column(ctx, m)
    crate(ctx, m)
    dryer(ctx, m)
    rug(ctx, m)
    chair(ctx, m)
    bed(ctx, m)
    desk(ctx, m)
    curtains(ctx, m)
    plants(ctx, m)
    ceiling_lamp(ctx, m)
    # Everything rests 0.5 mm above what it stands on (floor, sill), never coplanar with it (M-021).
    for ob in ctx.col.objects:
        if ob.parent is None and ob.type == 'MESH':
            ob.location.z += .0005
