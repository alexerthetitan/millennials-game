"""Kitchen (Bucătărie) furniture and decor, from Apartment/rooms/kitchen/kitchen-4-views.jpg and the video-kit frames.

Plan (game metres): room x 7.94..12.26, z 4.74..7.20. Door in the west wall, window (sill 1.0 m) in the east wall.
Fridge in the north-west corner (front faces east), L-shaped corner bench in the north-east corner with the table
in front of it, bins at the west end and the counter run along the south wall with the gas hob at the 'cooking'
landmark (x 9.35).

Everything is modelled here from rounded boxes (`rbox`, real radii, puffed and creased for upholstery), lathed
profiles (`lathe`), swept tubes (`tube`) and bevelled panels; CC0 Poly Haven models are used for the chairs, the
sailing ship, the wine bottles and the cutting board. Doors, drawers and lids tagged [open] in the inventory are
separate child objects with their origin on the hinge (README "Inventory and opening parts").
"""
import math, os
import bpy, bmesh
from mathutils import Matrix, Vector
from lib import hex_rgb, pbr, import_model, fit_to, world_uv, detail_files, _image

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'textures')
H = 2.6


# ---------------------------------------------------------------- materials

def img_mat(name, file, kind, metallic=0.0, normal_strength=1.0):
    """Principled material with one of this room's own textures (UVs in metres, see Piece.SCALE) as base colour,
    plus the roughness and normal maps of a lib detail kind (M-021 full PBR) on the same UVs."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = _image(os.path.join(TEX, file), True)
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    files = detail_files(kind)
    r = nodes.new('ShaderNodeTexImage'); r.image = _image(files['rough'], False)
    links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
    n = nodes.new('ShaderNodeTexImage'); n.image = _image(files['nor_gl'], False)
    nm = nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength
    links.new(n.outputs['Color'], nm.inputs['Color'])
    links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Metallic'].default_value = metallic
    mat['pbr_kind'] = kind
    return mat


def flat(name, hexcol, kind, metallic=0.0, alpha=None, emission=None):
    """A single colour with a lib detail kind (its roughness and normal maps; the kind carries the roughness)."""
    m = pbr(name, colour=hex_rgb(hexcol), kind=kind, alpha=alpha,
            emission=(hex_rgb(emission[0]), emission[1]) if emission else None)
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = metallic
    return m


def materials():
    # M-021 step 2: every material has base colour + normal + roughness. Poly Haven sets keep their own roughness
    # maps (no flat roughness override); flat colours get a lib detail kind. Whites ≤ #e6e6e2, blacks ≥ #1c1c1c.
    M = {}
    M['oak'] = pbr('kit_oak_light', 'oak_veneer_01', tint=hex_rgb('#d5b47e'), normal_strength=.3)
    M['carcass'] = pbr('kit_carcass', 'oak_veneer_01', tint=hex_rgb('#e3d3b3'), contrast=.2, normal_strength=.1)
    M['gloss'] = pbr('kit_front_gloss', 'lacquered_cherry_wood', tint=hex_rgb('#4f1f15'), contrast=.5,
                     normal_strength=.15, res='1k')
    M['orange'] = pbr('kit_front_cherry', 'cherry_veneer', tint=hex_rgb('#a9461c'), contrast=.45,
                      normal_strength=.2, res='1k')
    M['frost'] = flat('kit_frosted_glass', '#cfdcd8', 'glass', alpha=.7)
    M['alu'] = flat('kit_aluminium', '#c4c6c8', 'metal_brushed', metallic=1)
    M['steel'] = flat('kit_steel', '#c9cbcd', 'metal_brushed', metallic=1)
    M['granite'] = img_mat('kit_granite', 'granite.png', 'plastic_gloss', normal_strength=.4)   # polished laminate top
    M['black'] = flat('kit_black_plastic', '#1c1c1c', 'plastic_matte')
    M['blackglass'] = flat('kit_black_glass', '#1c1c1e', 'glass')
    M['enamel'] = flat('kit_oven_enamel', '#1d1f24', 'ceramic')
    M['iron'] = flat('kit_cast_iron', '#1e1e1e', 'painted', metallic=.3)
    M['white'] = flat('kit_white_enamel', '#e6e6e2', 'painted')
    M['whiteplastic'] = flat('kit_white_plastic', '#e2e1dc', 'plastic_gloss')
    M['cream'] = flat('kit_cream_plastic', '#e0d5ad', 'plastic_matte')
    M['grey'] = flat('kit_grey_plastic', '#8d8f91', 'plastic_matte')
    M['seal'] = flat('kit_door_seal', '#b9bab6', 'rubber')
    M['magnets'] = img_mat('kit_fridge_magnets', 'magnets.png', 'plastic_gloss', normal_strength=.5)
    M['floral'] = img_mat('kit_floral_fabric', 'floral.png', 'fabric')
    M['benchwood'] = pbr('kit_bench_wood', 'wood_table_001', tint=hex_rgb('#5a341d'), normal_strength=.3, res='1k')
    M['tablewood'] = pbr('kit_table_wood', 'wood_table_001', tint=hex_rgb('#7a4a26'), contrast=.5,
                         normal_strength=.3, res='1k')
    M['chairblack'] = pbr('kit_chair_black', 'dark_wood', tint=hex_rgb('#1d1a18'), normal_strength=.2, res='1k')
    M['chairwood'] = pbr('kit_chair_wood', 'dark_wood', tint=hex_rgb('#5b3b22'), normal_strength=.3, res='1k')
    M['blackfabric'] = flat('kit_black_fabric', '#1e1e20', 'fabric')
    M['blind'] = img_mat('kit_zebra_blind', 'blind.png', 'fabric')
    # A43: the shades were pure white silhouettes; plastic, ≤ #e6e6e2, emission kept
    M['shade'] = flat('kit_lamp_shade', '#e4e2dc', 'plastic_gloss', emission=('#fff1dc', 1.5))
    M['cord'] = flat('kit_lamp_cord', '#e0e0de', 'plastic_matte')
    M['nuts'] = flat('kit_nuts', '#8a5a30', 'cardboard')
    M['green'] = flat('kit_green_glass', '#2f8a73', 'glass', alpha=.85)
    M['red'] = flat('kit_red', '#b2271f', 'plastic_gloss')
    M['redbag'] = flat('kit_red_bag', '#c0281d', 'plastic_matte')
    M['greenbin'] = flat('kit_green_bin', '#5aa23a', 'plastic_matte')
    M['paper'] = flat('kit_paper', '#e6e5e1', 'paper')
    M['label'] = flat('kit_label', '#d9a63a', 'paper')
    M['card'] = flat('kit_cardboard', '#cbb89a', 'cardboard')
    M['plate'] = flat('kit_plate', '#e6e5e0', 'ceramic')
    M['letters'] = flat('kit_letters', '#1c1c1c', 'painted')
    M['knifewood'] = pbr('kit_knife_block', 'wood_table_001', tint=hex_rgb('#a8763f'), normal_strength=.3, res='1k')
    return M


# ---------------------------------------------------------------- geometry

def G(x, z, y):
    """Game (x, z, height) → Blender."""
    return Vector((x, -z, y))


def swing(free, out):
    """Sign of a vertical-hinge opening angle: free = hinge→free edge, out = door's outward normal (game x, z)."""
    fx, fy = free[0], -free[1]
    ox, oy = out[0], -out[1]
    return 1 if (-fy * ox + fx * oy) > 0 else -1


def _coords(h, r, step, m=3):
    """Axis samples for a rounded box of half size h and radius r: the rounded ends are spaced so the corner arcs
    get equal angles once the points are pushed onto the radius."""
    inner = h - r
    n = max(1, int(math.ceil(2 * inner / step))) if inner > 1e-6 else 0
    mid = [-inner + 2 * inner * k / n for k in range(n + 1)] if n else [0.0]
    end = [inner + r * math.tan(math.pi / 4 * k / m) for k in range(1, m + 1)] if r > 1e-6 else []
    return [-e for e in reversed(end)] + mid + end


class Piece:
    """One mesh object assembled from parts, game coordinates (x, z plan, y up); UVs box-projected in metres."""
    SCALE = {'kit_granite': 2.0, 'kit_floral_fabric': 2.5, 'kit_zebra_blind': 2.0}   # own tiles: 1/scale m

    def __init__(self, ctx, name):
        self.ctx, self.name = ctx, name
        self.main = bmesh.new()
        self.main.loops.layers.uv.new('UVMap')
        self.mats = []
        self._new()

    def _new(self):
        # Each part is built in its own bmesh and merged: bevel reuses freed slots, so slicing one shared
        # bmesh by face index would mix parts up.
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')

    def _merge(self):
        me = bpy.data.meshes.new('tmp_part')
        self.bm.to_mesh(me)
        self.main.from_mesh(me)
        bpy.data.meshes.remove(me)
        self.bm.free()
        self._new()

    def _slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _finish(self, mat, bev=0, scale=None, swap=False, smooth=False, uv=True, flip=False, seg=2, recalc=True):
        bm = self.bm
        scale = scale or self.SCALE.get(mat.name, 1.0)
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if flip:
            for f in bm.faces:
                f.normal_flip()
        if bev:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=seg, affect='EDGES', clamp_overlap=True,
                            profile=.5)
        slot = self._slot(mat)
        for f in bm.faces:
            f.material_index = slot
            f.smooth = smooth if smooth != 'sides' else len(f.verts) <= 4
            if uv:
                self._box_uv(f, scale, swap)
        self._merge()

    def _box_uv(self, f, scale, swap):
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            p = loop.vert.co
            u, v = [(p[1], p[2]), (p[0], p[2]), (p[0], p[1])][ax]
            if ax == 0 and n[0] < 0: u = -u
            if ax == 1 and n[1] > 0: u = -u
            if swap: u, v = v, u
            loop[self.uv].uv = (u * scale, v * scale)

    # -- primitives ---------------------------------------------------------

    def hexa(self, pts, mat, bev=.003, **kw):
        """Eight game points (x, z, y): bottom four then top four, counter-clockwise seen from above."""
        vs = [self.bm.verts.new(G(*p)) for p in pts]
        for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            self.bm.faces.new([vs[i] for i in f])
        self._finish(mat, bev, **kw)

    def box(self, x0, x1, z0, z1, y0, y1, mat, bev=.003, skew=(0, 0), **kw):
        """Bevelled panel; skew (dx, dz) shifts the top face."""
        sx, sz = skew
        b = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        self.hexa([(x, z, y0) for x, z in b] + [(x + sx, z + sz, y1) for x, z in b], mat, bev, **kw)

    def rbox(self, x0, x1, z0, z1, y0, y1, mat, r=.01, step=.08, m=3, puff=0.0, front_puff=0.0, crease=0.0,
             skew=(0, 0), taper=0.0, smooth=True, **kw):
        """Rounded box with radius r (all edges). puff bulges the top, front_puff the -z face (cushions), crease
        adds soft fabric wrinkles, taper shrinks the top in plan (bins), skew shifts the top (backrests)."""
        hx, hz, hy = (x1 - x0) / 2, (z1 - z0) / 2, (y1 - y0) / 2
        r = min(r, hx * .99, hz * .99, hy * .99)
        cx, cz, cy = x0 + hx, z0 + hz, y0 + hy
        X, Z, Y = _coords(hx, r, step, m), _coords(hz, r, step, m), _coords(hy, r, step, m)
        bm = self.bm
        cache = {}

        def vert(x, z, y):
            key = (round(x, 6), round(z, 6), round(y, 6))
            if key in cache:
                return cache[key]
            qx, qz, qy = (max(-hx + r, min(hx - r, x)), max(-hz + r, min(hz - r, z)), max(-hy + r, min(hy - r, y)))
            d = Vector((x - qx, z - qz, y - qy))
            if d.length > 1e-9 and r > 0:
                d = d.normalized() * r
            px, pz, py = qx + d.x, qz + d.y, qy + d.z
            t = (py + hy) / (2 * hy)                                       # 0 bottom .. 1 top
            if puff and py > 0:
                py += puff * (1 - (px / hx) ** 2) * (1 - (pz / hz) ** 2) * (py / hy)
            if front_puff and pz < 0:
                pz -= front_puff * (1 - (px / hx) ** 2) * (1 - (py / hy) ** 2) * (-pz / hz)
            if crease:
                w = math.sin(px * 31 + pz * 7) * .6 + math.sin(px * 13 - py * 17) * .4
                edge = max(abs(px) / hx, abs(pz) / hz, abs(py) / hy) ** 6
                py += crease * w * edge
                pz += crease * .5 * w * edge
            k = 1 - taper * t
            px, pz = px * k + skew[0] * t, pz * k + skew[1] * t
            v = bm.verts.new(G(cx + px, cz + pz, cy + py))
            cache[key] = v
            return v

        def grid(us, vs, f):
            rows = [[vert(*f(u, v)) for u in us] for v in vs]
            for j in range(len(vs) - 1):
                for i in range(len(us) - 1):
                    q = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]]
                    if len(set(q)) == 4:
                        bm.faces.new(q)
        grid(X, Z, lambda u, v: (u, v, -hy)); grid(X, Z, lambda u, v: (u, v, hy))
        grid(X, Y, lambda u, v: (u, -hz, v)); grid(X, Y, lambda u, v: (u, hz, v))
        grid(Z, Y, lambda u, v: (-hx, u, v)); grid(Z, Y, lambda u, v: (hx, u, v))
        self._finish(mat, 0, smooth=smooth, **kw)

    def lathe(self, cx, cz, prof, mat, seg=24, y0=0.0, smooth=True, **kw):
        """Surface of revolution around the vertical through (cx, cz); prof = [(radius, height), ...] from y0."""
        bm = self.bm
        rings = []
        for r, y in prof:
            if r < 1e-5:
                rings.append([bm.verts.new(G(cx, cz, y0 + y))])
            else:
                rings.append([bm.verts.new(G(cx + r * math.cos(2 * math.pi * k / seg), cz + r * math.sin(2 * math.pi * k / seg), y0 + y))
                              for k in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for k in range(seg):
                if len(a) == 1 and len(b) == 1: continue
                if len(a) == 1:
                    bm.faces.new([a[0], b[(k + 1) % seg], b[k]])
                elif len(b) == 1:
                    bm.faces.new([a[k], a[(k + 1) % seg], b[0]])
                else:
                    bm.faces.new([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]])
        self._finish(mat, 0, smooth=smooth, **kw)

    def cyl(self, cx, cz, y0, y1, r, mat, seg=16, r2=None, axis='y', caps=True, bev=0, **kw):
        """Cylinder/cone. axis 'y': vertical from y0 to y1 at (cx, cz). axis 'x': along x from y0 to y1, cx is
        the height and cz the z. axis 'z': along z from y0 to y1, cx is x and cz the height."""
        if axis == 'y':
            mt = Matrix.Translation(G(cx, cz, (y0 + y1) / 2))
        elif axis == 'x':
            mt = Matrix.Translation(G((y0 + y1) / 2, cz, cx)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        else:
            mt = Matrix.Translation(G(cx, (y0 + y1) / 2, cz)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
        bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r,
                              radius2=r if r2 is None else r2, depth=abs(y1 - y0), matrix=mt)
        self._finish(mat, bev, smooth='sides', seg=1, **kw)

    def tube(self, pts, r, mat, seg=8, closed=False, caps=True):
        """Swept round tube through game points (x, z, y) (handles, wires, pipes, cords)."""
        bm = self.bm
        P = [G(*p) for p in pts]
        if closed:
            P = P + [P[0]]
        rings = []
        ref = Vector((0, 0, 1))
        for i, p in enumerate(P):
            a = P[max(0, i - 1)]
            b = P[min(len(P) - 1, i + 1)]
            if closed and i in (0, len(P) - 1):
                a, b = P[-2], P[1]
            t = (b - a).normalized()
            if abs(t.dot(ref)) > .95:
                ref = Vector((1, 0, 0))
            n1 = t.cross(ref).normalized()
            n2 = t.cross(n1).normalized()
            rings.append([bm.verts.new(p + (n1 * math.cos(2 * math.pi * k / seg) + n2 * math.sin(2 * math.pi * k / seg)) * r)
                          for k in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for k in range(seg):
                bm.faces.new([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]])
        if caps and not closed:
            bm.faces.new(rings[0]); bm.faces.new(rings[-1])
        self._finish(mat, 0, smooth='sides', recalc=True)

    def quad(self, pts, mat, uvs=((0, 0), (1, 0), (1, 1), (0, 1))):
        """A picture quad: four game points with explicit UVs (0..1 on the image)."""
        vs = [self.bm.verts.new(G(*p)) for p in pts]
        f = self.bm.faces.new(vs)
        f.material_index = self._slot(mat)
        for loop, uv in zip(f.loops, uvs):
            loop[self.uv].uv = uv
        self._merge()

    def cut_top(self, x0, x1, z0, z1, ys, mat):
        """Open a rectangular hole (game x0..x1, z0..z1) through the flat faces of `mat` at the heights ys (sink
        cut-out in the worktop: its top and its underside, the materials are double-sided): bisect along the four
        edges, then drop those faces inside. The bowl's walls line the hole."""
        bm, slot = self.main, self._slot(mat)
        for co, no in ((G(x0, 0, 0), (1, 0, 0)), (G(x1, 0, 0), (1, 0, 0)), (G(0, z0, 0), (0, 1, 0)), (G(0, z1, 0), (0, 1, 0))):
            faces = [f for f in bm.faces if f.material_index == slot]
            geom = list({e for f in faces for e in f.edges}) + faces + list({v for f in faces for v in f.verts})
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
        bm.normal_update()
        kill = []
        for f in bm.faces:
            c = f.calc_center_median()
            if f.material_index == slot and abs(f.normal.z) > .9 and min(abs(c.z - y) for y in ys) < 1e-3 and x0 < c.x < x1 and z0 < -c.y < z1:
                kill.append(f)
        bmesh.ops.delete(bm, geom=kill, context='FACES_ONLY')

    # -- objects --------------------------------------------------------------

    def done(self, fid=None, name=None):
        me = bpy.data.meshes.new(self.name)
        self.main.to_mesh(me)
        self.main.free()
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        name = name or (f'{self.ctx.room}__{fid}' if fid else f'{self.ctx.room}__decor__{self.name}')
        ob = bpy.data.objects.new(name, me)
        self.ctx.col.objects.link(ob)
        if fid:
            self.ctx.furniture(ob, fid)
        return ob

    def opening(self, parent, part, hinge, kind, axis, amount):
        """Finish as an [open] child of parent: origin on the hinge (game point) or the drawer's closed spot."""
        ob = self.done(name=f'{parent.name}__open_{part}')
        h = G(*hinge)
        ob.data.transform(Matrix.Translation(-h))
        ob.location = h
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()
        ob['open_kind'], ob['open_axis'], ob['open_max'] = kind, axis, amount
        return ob


def attach(child, parent):
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw


ALLOWED = {'ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeTexImage', 'ShaderNodeNormalMap',
           'ShaderNodeSeparateColor', 'ShaderNodeUVMap'}


def clean_import(ob):
    """Drop the nodes of imported Poly Haven materials that the glTF export would lose anyway (Math, Frame)."""
    for m in ob.data.materials:
        if m and m.use_nodes:
            for n in list(m.node_tree.nodes):
                if n.bl_idname not in ALLOWED:
                    m.node_tree.nodes.remove(n)


def decimate(ob, ratio):
    mod = ob.modifiers.new('dec', 'DECIMATE')
    mod.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)


def separate_coplanar(ob, push=.003, passes=10):
    """M-021: imported models (chair, ship, bottles) have loose parts whose faces share a plane with another part
    (slat flush with a post, wine flush with the glass) and flicker in the game. Find such pairs the way
    tools/blender/audit.py does (same plane within 2 mm, same facing, overlapping) and sink the smaller loose part
    `push` metres behind the face. Also dissolves zero-area faces. Call after fit_to (world placement final)."""
    off = ob.matrix_world.translation.copy()
    for _ in range(passes):
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])          # test the triangles the export will write
        bm.verts.index_update()
        bm.faces.index_update()
        part, n_parts = {}, 0                                        # loose parts by face index
        for f in bm.faces:
            if f.index in part:
                continue
            stack = [f]
            part[f.index] = n_parts
            while stack:
                g = stack.pop()
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in part:
                            part[h.index] = n_parts
                            stack.append(h)
            n_parts += 1
        area = [0.0] * n_parts
        for f in bm.faces:
            area[part[f.index]] += f.calc_area()
        buckets = {}
        for f in bm.faces:
            if f.calc_area() < 1e-4:
                continue
            for tri in [(f.verts[0], f.verts[i], f.verts[i + 1]) for i in range(1, len(f.verts) - 1)]:
                pts = [v.co + off for v in tri]
                n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
                if n.length < 1e-12:
                    continue
                n.normalize()
                r = Vector((round(n.x, 2), round(n.y, 2), round(n.z, 2))).normalized()   # as audit.py does
                dd = r.dot(sum(pts, Vector()) / 3)
                key = (round(n.x, 2), round(n.y, 2), round(n.z, 2), math.floor(dd / .0025))
                buckets.setdefault(key, []).append((part[f.index], n, pts, dd))
        moves = {}
        # same rounded normal as audit.py; each bucket against itself and the next one up (planes closer than
        # 2.5 mm); whatever moves goes 3 mm
        for key, group in buckets.items():
            if len(group) > 4000:
                continue
            nxt = buckets.get(key[:3] + (key[3] + 1,), [])
            for i in range(len(group)):
                for j, other in [(j, group[j]) for j in range(i + 1, len(group))] + list(enumerate(nxt)):
                    (pa, n, a, da), (pb, nb, b, db) = group[i], other
                    if pa in moves or pb in moves or abs(da - db) >= .0025:
                        continue
                    if pa == pb:
                        continue
                    ax = max(range(3), key=lambda k: abs(n[k]))
                    keep = [k for k in range(3) if k != ax]
                    if _tri_overlap([(p[keep[0]], p[keep[1]]) for p in a], [(p[keep[0]], p[keep[1]]) for p in b]):
                        small = pa if area[pa] < area[pb] else pb
                        moves[small] = -n * push
        if moves:
            done = set()
            for f in bm.faces:
                mv = moves.get(part[f.index])
                for v in f.verts:
                    if mv is not None and v.index not in done:
                        v.co += mv
                        done.add(v.index)
        bm.to_mesh(ob.data)
        bm.free()
        if not moves:
            break


def _tri_overlap(a, b):
    """2D triangle overlap (separating axes), shared edges do not count (as in tools/blender/audit.py)."""
    for t in (a, b):
        for i in range(3):
            ax = (-(t[(i + 1) % 3][1] - t[i][1]), t[(i + 1) % 3][0] - t[i][0])
            pa = [ax[0] * p[0] + ax[1] * p[1] for p in a]
            pb = [ax[0] * p[0] + ax[1] * p[1] for p in b]
            L = math.hypot(*ax) or 1
            if max(pa) <= min(pb) + 1e-4 * L or max(pb) <= min(pa) + 1e-4 * L:
                return False
    return True


# ---------------------------------------------------------------- counter run

HOB0, HOB1 = 9.05, 9.65
SINK0, SINK1 = 10.25, 11.05


def counter(ctx, M, b):
    p = Piece(ctx, 'counter')
    x0, x1, z0, z1 = b['x'], b['x'] + b['w'], b['z'], b['z'] + b['d']
    zf = z0 + .022                       # carcass front plane; fronts (19 mm) sit in front of it
    T = .018
    p.box(x0 + .02, x1 - .02, zf + .05, z1 - .02, .0007, .1, M['black'], bev=.002)             # plinth (rests on the floor)
    p.rbox(x0 - .005, x1, z0 - .02, z1, .86, .9, M['granite'], r=.006, step=.4, smooth=False)  # worktop
    # M-021: open the worktop over the sink bowl (the solid slab used to cover the bowl at 0.9 m).
    p.cut_top(SINK0 + .05, SINK0 + .45, z0 + .08, z1 - .1, (.86, .9), M['granite'])
    units = [(x0, HOB0, 'doors', 'gloss', 1), (HOB0, HOB1, 'oven', None, 0), (HOB1, SINK0, 'drawers', 'mix', 0),
             (SINK0, SINK1, 'doors', 'oak', 2), (SINK1, 11.65, 'drawers', 'gloss', 0), (11.65, x1, 'doors', 'oak', 1)]
    edges = sorted({u[0] for u in units} | {u[1] for u in units})

    def panel(e):                                                                # x range of the side panel at edge e
        a = max(x0, e - T / 2) if e not in (x0, x1) else (x0 if e == x0 else x1 - T)
        return a, a + T
    for e in edges:                                                              # carcass side panels (stop at the back)
        a, c = panel(e)
        p.box(a, c, zf, z1 - .008, .1, .86, M['carcass'], bev=.0015)
    p.box(x0 + .003, x1 - .003, z1 - .008, z1, .1, .86, M['carcass'], bev=0)      # back (between the end panels' faces)
    for ux0, ux1, kind, _, _ in units:
        if kind == 'oven':
            continue
        ia, ib = panel(ux0)[1], panel(ux1)[0]                                    # between the side panels, not into them
        p.box(ia, ib, zf, z1 - .008, .1, .118, M['carcass'], bev=.0015)                         # bottom
        rail = .055 if ux0 == SINK0 else .08                                     # stops in front of the bowl
        p.box(ia, ib, zf, zf + rail, .842, .86, M['carcass'], bev=.0015)                        # top rail
        if kind == 'doors':
            p.box(ia, ib, zf + .02, z1 - .008, .46, .478, M['carcass'], bev=.0015)                # shelf
    ob = p.done('kitchenCounter')

    g = .0025
    out = (0, -1)
    for ux0, ux1, kind, finish, n in units:
        if kind == 'doors':
            w = (ux1 - ux0) / n
            for k in range(n):
                a, c = ux0 + k * w + g, ux0 + (k + 1) * w - g
                hinge_hi = (n == 2 and k == 1)                       # pair: right-hand door hinged at its outer edge
                hx = a + .05 if hinge_hi else c - .05
                d = Piece(ctx, 'door')
                d.rbox(a, c, z0 + .002, zf, .105, .855, M[finish], r=.003, step=1, swap=True, smooth=False)
                d.tube([(hx, zf - .002, .62), (hx, z0 - .02, .625), (hx, z0 - .02, .775), (hx, zf - .002, .78)], .0055, M['alu'])
                hpt = (c, z0 + .012, .105) if hinge_hi else (a, z0 + .012, .105)
                free = (-1, 0) if hinge_hi else (1, 0)
                d.opening(ob, f'door_{ux0:.2f}_{k}'.replace('.', ''), hpt, 'hinge', 'z', 100 * swing(free, out))
        elif kind == 'drawers':
            rows = [(.68, .855), (.39, .675), (.105, .385)]
            fins = ['gloss', 'oak', 'gloss'] if finish == 'mix' else [finish] * 3
            for j, ((ya, yb), fin) in enumerate(zip(rows, fins)):
                d = Piece(ctx, 'drawer')
                d.rbox(ux0 + g, ux1 - g, z0 + .002, zf, ya + g, yb - g, M[fin], r=.003, step=1, swap=True, smooth=False)
                hy, cx = yb - .05, (ux0 + ux1) / 2
                d.tube([(cx - .08, zf - .002, hy), (cx - .08, z0 - .02, hy), (cx + .08, z0 - .02, hy), (cx + .08, zf - .002, hy)], .0055, M['alu'])
                # drawer box behind the front: sides, back between the sides, bottom between sides and back; every
                # part stops 3 mm short of its neighbours' outer planes so no two faces share a plane (M-021)
                ia, ib, za, zb, y0 = ux0 + T / 2 + .012, ux1 - T / 2 - .012, zf, z1 - .04, ya + .02
                dh = min(.12, yb - ya - .06)
                d.box(ia, ia + .012, za, zb, y0, y0 + dh, M['carcass'], bev=.001)
                d.box(ib - .012, ib, za, zb, y0, y0 + dh, M['carcass'], bev=.001)
                d.box(ia + .012, ib - .012, zb - .015, zb - .003, y0 + .003, y0 + dh - .003, M['carcass'], bev=.001)
                d.box(ia + .012, ib - .012, za + .003, zb - .015, y0 + .003, y0 + .013, M['carcass'], bev=.001)
                d.opening(ob, f'drawer_{ux0:.2f}_{j}'.replace('.', ''), (cx, z0 + .01, (ya + yb) / 2), 'drawer', 'y', .32)

    # Oven: stainless frame and control strip, black enamel cavity, door (glass + handle) hinged at the bottom.
    o = Piece(ctx, 'oven')
    o.box(HOB0 + g, HOB1 - g, z0 + .004, zf, .7, .855, M['steel'], bev=.002)
    o.box(HOB0 + .02, HOB1 - .02, z0 + .001, z0 + .004, .72, .84, M['black'], bev=0)
    for k in range(5):
        kx = HOB0 + .1 + k * .1
        o.cyl(kx, .78, z0 - .018, z0 + .001, .018, M['steel'], seg=16, axis='z')
        o.box(kx - .003, kx + .003, z0 - .02, z0 - .017, .77, .79, M['black'], bev=0)
    o.box(HOB0 + T / 2 + .001, HOB1 - T / 2 - .001, z0 + .004, z1 - .01, .103, .118, M['steel'], bev=.001)  # between the side panels
    o.box(HOB0 + .03, HOB1 - .03, zf + .01, z1 - .02, .14, .66, M['enamel'], bev=.01, flip=True)
    o.box(HOB0 + .05, HOB1 - .05, zf + .05, z1 - .05, .3, .31, M['steel'], bev=0)              # rack
    oven = o.done()
    attach(oven, ob)
    d = Piece(ctx, 'oven_door')
    d.rbox(HOB0 + g, HOB1 - g, z0 + .002, zf, .12, .695, M['steel'], r=.004, step=1, smooth=False)
    d.box(HOB0 + .06, HOB1 - .06, z0 - .001, z0 + .003, .22, .58, M['blackglass'], bev=.001)
    d.tube([(HOB0 + .07, zf - .002, .64), (HOB0 + .07, z0 - .021, .64), (HOB1 - .07, z0 - .021, .64), (HOB1 - .07, zf - .002, .64)], .008, M['steel'])
    d.opening(ob, 'oven_door', (9.35, z0 + .012, .12), 'hinge', 'x', -90)

    # Gas hob: steel tray, burners with caps, cast iron grates, front knobs are on the oven strip.
    h = Piece(ctx, 'hob')
    h.rbox(HOB0 + .02, HOB1 - .02, z0 + .03, z1 - .04, .9005, .91, M['steel'], r=.004, step=1, smooth=False)
    for bx, bz, r in ((HOB0 + .16, z0 + .15, .045), (HOB1 - .16, z0 + .15, .035), (HOB0 + .16, z1 - .16, .035), (HOB1 - .16, z1 - .16, .055)):
        h.lathe(bx, bz, [(r, 0), (r, .012), (r * .85, .018), (r * .7, .02), (0, .021)], M['iron'], seg=20, y0=.91)
        h.lathe(bx, bz, [(r * .6, 0), (r * .6, .006), (0, .008)], M['black'], seg=16, y0=.931)
    zm = (z0 + z1) / 2
    for za, zb in ((z0 + .045, zm - .006), (zm + .006, z1 - .055)):
        for zz in (za, zb):
            h.tube([(HOB0 + .031, zz, .93), (HOB1 - .031, zz, .93)], .005, M['iron'], seg=6)
        for xx in (HOB0 + .035, HOB1 - .035):
            h.tube([(xx, za + .004, .93), (xx, zb - .004, .93)], .005, M['iron'], seg=6)
        for xx in (HOB0 + .16, HOB1 - .16):
            h.tube([(xx, za, .927), (xx, zb, .927)], .004, M['iron'], seg=6)
        for xx in (HOB0 + .035, HOB1 - .035, HOB0 + .16, HOB1 - .16):
            for zz in (za, zb):
                h.cyl(xx, zz, .9105, .927, .004, M['iron'], seg=6)
    attach(h.done(), ob)

    # Inset stainless sink with drainer, mixer tap.
    s = Piece(ctx, 'sink')
    sz0, sz1 = z0 + .03, z1 - .05
    bx0, bx1 = SINK0 + .05, SINK0 + .45
    bz0, bz1 = sz0 + .05, sz1 - .05
    t, rb = .905, .9005                       # rim top / rim bottom (0.5 mm above the worktop)
    s.box(SINK0 + .02, bx0, sz0, sz1, rb, t, M['steel'], bev=.002)
    s.box(bx1, SINK1 - .02, sz0, sz1, rb, t, M['steel'], bev=.002)
    s.box(bx0, bx1, sz0, bz0, rb, t, M['steel'], bev=.002)
    s.box(bx0, bx1, bz1, sz1, rb, t, M['steel'], bev=.002)
    pts = [(bx0, bz0, .72), (bx1, bz0, .72), (bx1, bz1, .72), (bx0, bz1, .72), (bx0, bz0, rb), (bx1, bz0, rb), (bx1, bz1, rb), (bx0, bz1, rb)]
    vs = [s.bm.verts.new(G(*q)) for q in pts]
    for f in ((0, 3, 2, 1), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        s.bm.faces.new([vs[i] for i in f])
    s._finish(M['steel'], .015, flip=True, seg=3)                                    # bowl, faces inward
    s.lathe((bx0 + bx1) / 2, (bz0 + bz1) / 2, [(0, .004), (.035, .004), (.035, 0)], M['grey'], seg=16, y0=.72)
    for k in range(7):                                                               # drainer grooves
        rz = sz0 + .06 + k * .04
        s.box(bx1 + .05, SINK1 - .06, rz, rz + .012, t - .001, t + .003, M['steel'], bev=.001)
    tx, tz = (bx0 + bx1) / 2, sz1 + .025
    s.lathe(tx, tz, [(.028, 0), (.028, .01), (.022, .015), (.02, .05), (0, .052)], M['steel'], seg=20, y0=t)
    s.tube([(tx, tz, .95), (tx, tz, 1.15), (tx, tz - .03, 1.19), (tx, tz - .09, 1.18), (tx, tz - .19, 1.12), (tx, tz - .2, 1.1)], .012, M['steel'], seg=12)
    s.rbox(tx - .008, tx + .008, tz - .07, tz + .01, .955, .97, M['steel'], r=.004, step=1, skew=(0, -.02))   # lever
    attach(s.done(), ob)
    return ob


def upper_cabinets(ctx, M, b):
    p = Piece(ctx, 'upper_cabinets')
    x0, x1, z1 = b['x'], b['x'] + b['w'], b['z'] + b['d']
    zb = z1 - .32                               # front plane of the doors (32 cm deep, within the counter footprint)
    y0, y1 = 1.45, 2.15
    T = .018
    doors = [(x0, HOB0, 'orange'), (HOB0, HOB1, 'gloss'), (HOB1, 9.95, 'shelf'), (9.95, 10.45, 'oak'),
             (10.45, 10.85, 'frost'), (10.85, 11.25, 'frost'), (11.25, 11.73, 'orange'), (11.73, x1, 'orange')]
    # carcass: boxes per unit, hollow, with a shelf
    for a, c, kind in doors:
        lo = 1.85 if a == HOB0 else y0
        p.box(a, a + T, zb + .02, z1, lo, y1, M['oak'], bev=.0015)
        p.box(c - T, c, zb + .02, z1, lo, y1, M['oak'], bev=.0015)
        p.box(a + T, c - T, zb + .02, z1, lo, lo + T, M['oak'], bev=.0015)
        p.box(a + T, c - T, zb + .02, z1, y1 - T, y1, M['oak'], bev=.0015)
        p.box(a + T, c - T, z1 - .006, z1, lo + T, y1 - T, M['carcass'], bev=0)
        if a != HOB0:
            p.box(a + T, c - T, zb + .04, z1 - .006, 1.8, 1.8 + T, M['carcass'] if kind != 'shelf' else M['oak'], bev=.0015)
        if kind == 'shelf':
            for k, (jx, col) in enumerate(((a + .07, 'red'), (a + .15, 'label'), (a + .23, 'green'))):
                p.lathe(jx, zb + .17, [(.03, 0), (.03, .1), (.025, .11), (.025, .13), (0, .13)], M[col], seg=14, y0=y0 + T + .0007)
            p.lathe(a + .1, zb + .17, [(.035, 0), (.035, .1), (.012, .14), (.012, .17), (0, .17)], M['green'], seg=14, y0=1.8 + T + .0007)
            p.lathe(a + .2, zb + .17, [(.03, 0), (.03, .12), (0, .125)], M['label'], seg=14, y0=1.8 + T + .0007)
    # Extractor hood (white visor) with a grey grease filter and the aluminium flex duct to the cabinet above.
    p.rbox(HOB0 + .01, HOB1 - .01, z1 - .42, z1, 1.52, 1.6, M['whiteplastic'], r=.012, step=.2)
    p.box(HOB0 + .04, HOB1 - .04, z1 - .40, z1 - .03, 1.516, 1.52, M['grey'], bev=0)
    p.cyl((HOB0 + HOB1) / 2, z1 - .12, 1.6, 1.85, .065, M['alu'], seg=20)
    for k in range(6):
        p.lathe((HOB0 + HOB1) / 2, z1 - .12, [(.065, 0), (.071, .007), (.065, .014)], M['alu'], seg=20, y0=1.615 + k * .038)
    # things on top of the cabinets (above 1.9 m): green vase, a box, a red tin
    p.lathe(10.1, z1 - .15, [(0, 0), (.05, 0), (.075, .06), (.07, .14), (.04, .2), (.045, .22), (0, .22)], M['green'], seg=20, y0=y1 + .0007)
    p.rbox(10.5, 10.8, z1 - .28, z1 - .02, y1 + .0007, y1 + .18, M['card'], r=.004, step=1, smooth=False)
    p.lathe(11.5, z1 - .15, [(0, 0), (.07, 0), (.07, .1), (0, .1)], M['red'], seg=20, y0=y1 + .0007)
    ob = p.done()

    g = .0025
    out = (0, -1)
    for a, c, kind in doors:
        if kind == 'shelf':
            continue
        lo = 1.85 if a == HOB0 else y0
        hinge_hi = kind == 'frost' and a == 10.85 or a in (11.73,)
        d = Piece(ctx, 'udoor')
        if kind == 'frost':
            f = .025
            d.box(a + f, c - f, zb, zb + .02, lo + g, lo + f, M['alu'], bev=.002)       # rails between the stiles
            d.box(a + f, c - f, zb, zb + .02, y1 - f, y1 - g, M['alu'], bev=.002)
            d.box(a + g, a + f, zb, zb + .02, lo + g, y1 - g, M['alu'], bev=.002)
            d.box(c - f, c - g, zb, zb + .02, lo + g, y1 - g, M['alu'], bev=.002)
            d.box(a + f, c - f, zb + .006, zb + .014, lo + f, y1 - f, M['frost'], bev=0)
        else:
            d.rbox(a + g, c - g, zb, zb + .019, lo + g, y1 - g, M[kind], r=.003, step=1, swap=kind != 'oak', smooth=False)
        hx = a + .05 if hinge_hi else c - .05
        d.tube([(hx - .045, zb + .001, lo + .045), (hx - .045, zb - .02, lo + .045), (hx + .045, zb - .02, lo + .045), (hx + .045, zb + .001, lo + .045)], .005, M['alu'])
        hpt = (c - g, zb + .01, lo) if hinge_hi else (a + g, zb + .01, lo)
        free = (-1, 0) if hinge_hi else (1, 0)
        d.opening(ob, f'door_{a:.2f}'.replace('.', ''), hpt, 'hinge', 'z', 100 * swing(free, out))
    return ob


def appliances(ctx, M, b):
    z0, z1 = b['z'], b['z'] + b['d']
    top = .9007                                  # things rest 0.7 mm above the worktop (no shared plane, M-021)
    # Microwave: silver body, black glass door (opens, hinged on its left side), control panel with two dials.
    p = Piece(ctx, 'microwave')
    mx0, mx1, mz0, mz1 = 8.40, 8.88, z0 + .06, z1 - .02
    p.rbox(mx0, mx1, mz0 + .02, mz1, top + .01, top + .28, M['white'], r=.012, step=.2)
    p.box(mx1 - .115, mx1 - .005, mz0 + .008, mz0 + .02, top + .02, top + .27, M['grey'], bev=.003)
    for ky in (top + .2, top + .12):
        p.cyl(mx1 - .06, ky, mz0 - .006, mz0 + .008, .02, M['whiteplastic'], seg=16, axis='z')
    p.box(mx0 + .02, mx1 - .13, mz0 + .024, mz1 - .02, top + .03, top + .25, M['grey'], bev=0, flip=True)  # cavity
    for fx in (mx0 + .04, mx1 - .04):
        for fz in (mz0 + .05, mz1 - .05):
            p.cyl(fx, fz, top, top + .01, .012, M['black'], seg=10)
    mw = p.done()
    d = Piece(ctx, 'mdoor')
    d.rbox(mx0 + .005, mx1 - .12, mz0 + .002, mz0 + .02, top + .02, top + .27, M['blackglass'], r=.006, step=1)
    d.rbox(mx1 - .14, mx1 - .125, mz0 - .006, mz0 + .002, top + .05, top + .24, M['black'], r=.004, step=1)
    d.opening(mw, 'door', (mx0 + .005, mz0 + .01, top + .02), 'hinge', 'z', 100 * swing((1, 0), (0, -1)))
    # Air fryer (white, rounded) on top of the microwave.
    p = Piece(ctx, 'air_fryer')
    ax, az, ay = 8.62, (mz0 + mz1) / 2 + .01, top + .2807
    p.lathe(ax, az, [(0, 0), (.12, 0), (.14, .015), (.15, .08), (.148, .18), (.14, .25), (.12, .29), (.06, .305), (0, .307)],
            M['whiteplastic'], seg=32, y0=ay)
    p.rbox(ax - .065, ax + .065, az - .175, az - .12, ay + .05, ay + .13, M['black'], r=.015, step=1)    # basket handle
    p.lathe(ax, az, [(0, 0), (.05, 0), (.05, .004), (0, .004)], M['blackglass'], seg=20, y0=ay + .305)
    p.done()
    # Coffee machine (black, rounded), with a cup under the spout.
    p = Piece(ctx, 'coffee_machine')
    cx0, cx1, cz0, cz1 = 11.15, 11.40, z0 + .1, z1 - .03
    p.rbox(cx0, cx1, cz0 + .06, cz1, top + .004, top + .34, M['black'], r=.02, step=.2)
    for fx_ in (cx0 + .008, cx1 - .008):
        for fz_ in (cz0 + .08, cz1 - .02):
            p.cyl(fx_, fz_, top, top + .006, .006, M['grey'], seg=10)
    p.rbox(cx0 + .015, cx1 - .015, cz0, cz0 + .12, top, top + .025, M['grey'], r=.006, step=1)          # drip tray
    p.rbox(cx0 + .015, cx1 - .015, cz0 + .01, cz0 + .08, top + .26, top + .34, M['black'], r=.015, step=1)
    p.box(cx0 + .04, cx1 - .04, cz0 + .006, cz0 + .012, top + .285, top + .325, M['steel'], bev=.001)
    p.cyl((cx0 + cx1) / 2, cz0 + .045, top + .22, top + .26, .02, M['steel'], seg=14)
    p.lathe((cx0 + cx1) / 2, cz0 + .045, [(0, 0), (.025, 0), (.033, .07), (.03, .07), (.022, .006), (0, .006)], M['plate'], seg=20, y0=top + .025)
    p.done()
    # Kettle (white jug kettle on its base).
    p = Piece(ctx, 'kettle')
    kx, kz = 11.85, z1 - .2
    p.lathe(kx, kz, [(0, 0), (.09, 0), (.092, .02), (0, .021)], M['black'], seg=24, y0=top)
    p.lathe(kx, kz, [(0, 0), (.08, 0), (.083, .02), (.078, .12), (.07, .2), (.066, .225), (0, .228)], M['white'], seg=28, y0=top + .021)
    p.tube([(kx + .06, kz, top + .06), (kx + .11, kz, top + .08), (kx + .115, kz, top + .17), (kx + .06, kz, top + .21)], .014, M['white'], seg=10)
    p.rbox(kx - .11, kx - .06, kz - .02, kz + .02, top + .19, top + .225, M['white'], r=.01, step=1, skew=(-.01, 0))
    p.done()
    # Small things: kitchen roll, jars, utensil pot, knife block, sponge, cutting board, dish rack with plates.
    p = Piece(ctx, 'counter_things')
    p.lathe(9.88, z1 - .12, [(0, 0), (.06, 0), (.06, .005), (.0125, .005), (.0125, .27), (0, .27)], M['steel'], seg=16, y0=top)
    p.lathe(9.88, z1 - .12, [(.014, 0), (.055, 0), (.056, .002), (.056, .228), (.055, .23), (.014, .23)], M['paper'], seg=24, y0=top + .01)
    for jx, jz, h, col in ((11.5, z1 - .1, .17, 'label'), (11.56, z1 - .2, .12, 'red'), (10.15, z1 - .1, .2, 'card')):
        p.lathe(jx, jz, [(0, 0), (.035, 0), (.037, .01), (.037, h - .03), (.03, h - .02), (.03, h), (0, h)], M[col], seg=16, y0=top)
    ux, uz = 11.095, z0 + .12                                                         # utensil pot
    p.lathe(ux, uz, [(0, 0), (.045, 0), (.047, .13), (.043, .13), (.041, .01), (0, .01)], M['steel'], seg=20, y0=top)
    for k, (dx, dz, col) in enumerate(((-.015, 0, 'black'), (.012, .01, 'red'), (0, -.015, 'black'), (.015, -.01, 'knifewood'))):
        p.tube([(ux + dx * .3, uz + dz * .3, top + .02), (ux + dx * 2.5, uz + dz * 2.5, top + .3)], .006, M[col], seg=6)
    kx, kz = HOB1 + .1, z1 - .1                                                       # knife block
    p.rbox(kx - .055, kx + .055, kz - .05, kz + .07, top, top + .22, M['knifewood'], r=.008, step=1, skew=(0, .05))
    for k in range(5):
        p.rbox(kx - .04 + k * .02, kx - .03 + k * .02, kz + .02, kz + .045, top + .21, top + .3, M['black'], r=.004, step=1, skew=(0, .03))
    p.rbox(10.06, 10.21, z0 + .04, z0 + .15, top, top + .04, M['red'], r=.01, step=1)               # sponge box left of the sink
    # dish rack on the drainer: wire frame + three plates on edge
    rx0, rx1, rz0, rz1 = 10.74, 11.02, z0 + .06, z1 - .07
    p.tube([(rx0, rz0, top + .01), (rx1, rz0, top + .01), (rx1, rz1, top + .01), (rx0, rz1, top + .01)], .003, M['steel'], seg=6, closed=True)
    p.tube([(rx0, rz0, top + .09), (rx1, rz0, top + .09), (rx1, rz1, top + .09), (rx0, rz1, top + .09)], .003, M['steel'], seg=6, closed=True)
    for xx in (rx0, rx1):
        for zz in (rz0, rz1):
            p.tube([(xx, zz, top + .005), (xx, zz, top + .09)], .003, M['steel'], seg=6)
    for k in range(6):
        zz = rz0 + .03 + k * (rz1 - rz0 - .06) / 5
        p.tube([(rx0, zz, top + .01), (rx0 + .03, zz, top + .1), (rx1 - .03, zz, top + .1), (rx1, zz, top + .01)], .002, M['steel'], seg=5)
    step = (rz1 - rz0 - .06) / 5
    for k in range(3):
        zz = rz0 + .03 + (k + 1.5) * step                                             # plates between the wires
        p.cyl((rx0 + rx1) / 2, top + .118, zz - .004, zz + .004, .11, M['plate'], seg=28, axis='z')
    p.done()
    # Cutting board (Poly Haven model) lying on the worktop next to the hob.
    cb = import_model('wooden_cutting_board', ctx.col, 'kitchen__decor__cutting_board')
    clean_import(cb)
    fit_to(cb, 9.7, z0 + .03, .34, .2, y0=top, yaw_deg=0)


def bins(ctx, M, b):
    """Two tapered bins (green with a red liner bag, red with its lid) at the west end of the counter."""
    x0, x1, z0, z1 = b['x'], b['x'] + b['w'], b['z'], b['z'] + b['d']
    p = Piece(ctx, 'bins')
    zm = (z0 + z1) / 2
    # green bin with a red bag folded over the rim
    p.rbox(x0 + .02, x1 - .02, z0 + .01, zm - .01, .0007, .4, M['greenbin'], r=.03, step=.1, taper=-.12)
    p.rbox(x0 + .01, x1 - .01, z0 + .0, zm, .37, .43, M['redbag'], r=.02, step=.04, crease=.006)
    p.rbox(x0 + .05, x1 - .05, z0 + .04, zm - .04, .38, .45, M['redbag'], r=.04, step=.04, puff=.02, crease=.008)
    # red pedal bin with lid
    p.rbox(x0 + .02, x1 - .02, zm + .01, z1 - .01, .0007, .4, M['red'], r=.04, step=.1, taper=-.06)
    p.rbox(x0 + .015, x1 - .015, zm + .005, z1 - .005, .4, .44, M['red'], r=.02, step=.1, puff=.01)
    p.rbox(x0 + .12, x1 - .12, z1 - .02, z1, .41, .43, M['black'], r=.006, step=1)
    p.rbox((x0 + x1) / 2 - .04, (x0 + x1) / 2 + .04, zm + .0, zm + .03, .02, .04, M['black'], r=.008, step=1)
    return p.done('kitchenBins')


# ---------------------------------------------------------------- fridge

def fridge(ctx, M, b):
    x0, x1, z0, z1 = b['x'], b['x'] + b['w'], b['z'], b['z'] + b['d']
    fx = x1 - .05                               # front plane of the body; doors in front of it, facing east
    p = Piece(ctx, 'fridge')
    p.rbox(x0 + .02, fx - .002, z0 + .02, z1 - .02, .025, 1.75, M['white'], r=.02, step=.3)   # body front 3.5 mm behind the seal
    p.box(fx - .004, fx + .0015, z0 + .05, z1 - .05, .07, 1.7, M['seal'], bev=0)
    for fz in (z0 + .07, z1 - .07):
        p.cyl(fx - .05, fz, .0007, .03, .02, M['grey'], seg=12)
    for fz in (z0 + .07, z1 - .07):
        p.cyl(x0 + .08, fz, .0007, .03, .02, M['grey'], seg=12)
    zs = z1 - .02 + .0035                                                         # magnets on the south side (3.5 mm thick)
    p.quad([(x0 + .06, zs, .75), (fx - .03, zs, .75), (fx - .03, zs, 1.68), (x0 + .06, zs, 1.68)], M['magnets'],
           uvs=((1, 0), (0, 0), (0, 1), (1, 1)))
    ob = p.done('fridge')
    xf = x1 - .0015                                     # magnet layer 3.5 mm in front of the door face
    for part, ya, yb, uvs in (('door_freezer', .03, .615, ((0, .55), (1, .55), (1, .95), (0, .95))),
                              ('door_fridge', .64, 1.745, ((0, 0), (1, 0), (1, 1), (0, 1)))):
        d = Piece(ctx, part)
        d.rbox(fx + .002, x1 - .004, z0 + .02, z1 - .02, ya, yb, M['white'], r=.012, step=.3)
        hy0, hy1 = (ya + .3, ya + .5) if part == 'door_freezer' else (ya + .05, ya + .35)   # handle grip on the edge
        d.rbox(x1 - .03, x1 + .008, z0 + .023, z0 + .048, hy0, hy1, M['whiteplastic'], r=.008, step=1)
        ma, mb = (ya + .09, yb - .06) if part == 'door_freezer' else (ya + .06, yb - .05)
        d.quad([(xf + .001, z1 - .06, ma), (xf + .001, z0 + .05, ma), (xf + .001, z0 + .05, mb), (xf + .001, z1 - .06, mb)], M['magnets'], uvs=uvs)
        d.opening(ob, part, (fx + .002, z1 - .025, ya), 'hinge', 'z', 110 * swing((0, -1), (1, 0)))   # hinged on the kitchen door's side (M-100)
    # wine bottles (Poly Haven model) and a red box on top of the fridge
    bt = import_model('wine_bottles_01', ctx.col, 'kitchen__decor__fridge_bottles')
    decimate(bt, .4)
    clean_import(bt)
    fit_to(bt, x0 + .04, z0 + .04, .1, .68, y0=1.7507, yaw_deg=90)
    # M-021: after decimation the wine and the labels touch the glass. The glass exports opaque, so the wine inside
    # is never seen: delete it. Lift the labels and neck foils off the glass (radially, about each part's own vertical
    # axis; 3.5 mm, the decimated glass is faceted). No separate_coplanar here: sliding a ring
    # sideways closes the gap on its other side.
    bm = bmesh.new()
    bm.from_mesh(bt.data)
    names = [m.name.replace('wine_bottles_01_', '') if m else '' for m in bt.data.materials]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if names and names[f.material_index].startswith('wine')], context='FACES')
    seen = set()
    for f in bm.faces:
        if f in seen:
            continue
        isle, stack = [], [f]
        seen.add(f)
        while stack:
            g = stack.pop()
            isle.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen:
                        seen.add(h)
                        stack.append(h)
        name = names[isle[0].material_index] if names else ''
        grow = .0035 if not name.startswith(('glass', 'metal')) else 0           # labels and the neck foils
        if not grow:
            continue
        vs = {v for g in isle for v in g.verts}
        cx = sum(v.co.x for v in vs) / len(vs)
        cy = sum(v.co.y for v in vs) / len(vs)
        for v in vs:
            d = Vector((v.co.x - cx, v.co.y - cy, 0))
            if d.length > 1e-5:
                v.co += d.normalized() * grow
    bm.to_mesh(bt.data)
    bm.free()
    q = Piece(ctx, 'fridge_top')
    q.rbox(x0 + .3, x0 + .62, z0 + .3, z1 - .06, 1.7507, 2.0, M['card'], r=.004, step=1, smooth=False)
    q.rbox(x0 + .32, x0 + .6, z0 + .32, z1 - .1, 2.0, 2.12, M['red'], r=.02, step=.1, puff=.01)
    q.done()
    return ob


# ---------------------------------------------------------------- corner bench, table, chairs

def bench(ctx, M, b, side):
    """The L-shaped corner bench: hollow wooden base (storage), lifting seat lid with a floral cushion, framed
    floral back cushions with a rounded top rail."""
    x0, x1, z0, z1 = b['x'], b['x'] + b['w'], b['z'], b['z'] + b['d']
    fid = 'cornerBenchSide' if side else 'cornerBench'
    p = Piece(ctx, fid)
    W, F = M['benchwood'], M['floral']
    if not side:
        # along the north wall; back on the wall side (low z); the east end is the corner
        zb = z0 + .06                                                                       # back panel front
        p.rbox(x0 + .05, x1 - .02, z1 - .04, z1 - .02, .03, .36, W, r=.006, step=1)         # front board
        p.rbox(x0 + .053, x1 - .023, zb + .02, z1 - .04, .033, .05, W, r=.004, step=1)      # bottom (between the boards)
        p.rbox(x0 + .05, x1 - .02, zb, zb + .02, .03, .36, W, r=.004, step=1)               # inner back
        p.rbox(x0 + .06, x1 - .025, z1 - .05, z1 - .025, .0007, .03, W, r=.004, step=1)     # kick rail
        p.rbox(x0 + .05, x1 - .023, z0 + .003, z0 + .05, .36, .9, W, r=.006, step=1)        # back panel (under the rail)
        p.rbox(x0 + .08, x1 - .13, z0 + .045, z0 + .13, .47, .89, F, r=.035, step=.08, front_puff=.02, crease=.003, skew=(0, -.035))
        p.rbox(x0 + .03, x1 - .02, z0, z0 + .075, .9, .955, W, r=.018, step=1)              # top rail
        p.rbox(x0, x0 + .05, z0, z1, .0007, .62, W, r=.008, step=1)                         # west end with arm
        p.rbox(x0 - .008, x0 + .058, z0 + .03, z1 + .008, .6, .65, W, r=.02, step=1)
        p.rbox(x1 - .2, x1 - .12, z0 + .1, z1 - .02, .47, .89, F, r=.035, step=.08, crease=.003, skew=(.03, 0))   # corner back
        p.rbox(x1 - .12, x1 - .06, z0 + .006, z1, .363, .958, W, r=.008, step=1)              # corner post (3 mm above the rail)
        ob = p.done(fid)
        lid = Piece(ctx, 'lid')
        lid.rbox(x0 + .05, x1 - .12, zb, z1, .36, .385, W, r=.005, step=1)
        lid.rbox(x0 + .065, x1 - .13, zb + .07, z1 - .003, .385, .455, F, r=.03, step=.08, puff=.012, front_puff=.008, crease=.003)
        lid.opening(ob, 'seat_lid', (x0 + .05, zb, .385), 'lid', 'x', -80)
    else:
        # along the east wall; the radiator under the window starts at x 12.107, the collider stops before it
        xb = x1 - .005
        p.rbox(x0, x0 + .02, z0, z1 - .05, .03, .36, W, r=.006, step=1)                     # front board
        p.rbox(x0 + .02, xb - .06, z0, z1 - .05, .03, .05, W, r=.004, step=1)               # bottom
        p.rbox(x0 + .005, x0 + .03, z0 + .003, z1 - .053, .0007, .03, W, r=.004, step=1)
        p.rbox(xb - .05, xb - .003, z0, z1 - .05, .03, .9, W, r=.006, step=1)               # back panel (under the rail)
        p.rbox(xb - .13, xb - .045, z0 + .005, z1 - .07, .47, .89, F, r=.035, step=.08, crease=.003, skew=(.035, 0))
        p.rbox(xb - .07, xb, z0, z1 - .05, .9, .955, W, r=.018, step=1)                     # top rail
        p.rbox(x0, xb - .003, z1 - .05, z1, .0007, .6, W, r=.008, step=1)                   # south end with arm
        p.rbox(x0 - .008, xb, z1 - .058, z1 + .008, .6, .65, W, r=.02, step=1)
        ob = p.done(fid)
        lid = Piece(ctx, 'lid')
        lid.rbox(x0, xb - .05, z0, z1 - .05, .36, .385, W, r=.005, step=1)
        lid.rbox(x0 + .003, xb - .12, z0 + .003, z1 - .06, .385, .455, F, r=.03, step=.08, puff=.012, crease=.003)
        lid.opening(ob, 'seat_lid', (xb - .05, (z0 + z1) / 2, .385), 'lid', 'y', 80)
    return ob


def table(ctx, M, b):
    p = Piece(ctx, 'kitchenTable')
    x0, x1, z0, z1 = b['x'], b['x'] + b['w'], b['z'], b['z'] + b['d']
    T = M['tablewood']
    zc = (z0 + z1) / 2
    p.rbox(x0, x1, z0, z1, .712, .75, T, r=.01, step=1, smooth=False)                      # top, rounded edges
    p.rbox(x0 + .17, x1 - .17, z0 + .06, z0 + .085, .62, .712, T, r=.004, step=1, smooth=False)   # aprons between
    p.rbox(x0 + .17, x1 - .17, z1 - .085, z1 - .06, .62, .712, T, r=.004, step=1, smooth=False)   # the brackets
    for ex in (x0 + .1, x1 - .17):                       # trestle ends: shaped foot, post, top bracket
        p.hexa([(ex, z0 + .07, .0007), (ex + .07, z0 + .07, .0007), (ex + .07, z1 - .07, .0007), (ex, z1 - .07, .0007),
                (ex, zc - .15, .07), (ex + .07, zc - .15, .07), (ex + .07, zc + .15, .07), (ex, zc + .15, .07)], T, bev=.006, seg=2)
        p.rbox(ex + .005, ex + .065, zc - .09, zc + .09, .06, .63, T, r=.008, step=1, smooth=False)
        p.hexa([(ex, zc - .16, .6), (ex + .07, zc - .16, .6), (ex + .07, zc + .16, .6), (ex, zc + .16, .6),
                (ex, z0 + .06, .712), (ex + .07, z0 + .06, .712), (ex + .07, z1 - .06, .712), (ex, z1 - .06, .712)], T, bev=.006, seg=2)
    p.rbox(x0 + .17, x1 - .17, zc - .03, zc + .03, .16, .24, T, r=.008, step=1, smooth=False)  # stretcher
    for ex in (x0 + .07, x1 - .07):                                                           # wedge pegs
        p.rbox(ex - .02, ex + .02, zc - .015, zc + .015, .15, .25, T, r=.004, step=1, smooth=False)
    ob = p.done('kitchenTable')
    q = Piece(ctx, 'table_bowls')
    for bx, bz in ((x0 + .35, zc - .1), (x0 + .62, zc + .12)):
        q.lathe(bx, bz, [(0, 0), (.04, 0), (.045, .005), (.075, .04), (.09, .07), (.087, .072), (.072, .045), (.04, .012), (0, .012)],
                M['plate'], seg=28, y0=.7507)
        q.lathe(bx, bz, [(0, .05), (.07, .05), (.06, .065), (.03, .075), (0, .078)], M['nuts'], seg=16, y0=.7507)
    q.done()
    return ob


def chair(ctx, M, b, fid, fwd, wood, seat):
    """Kitchen chair from Poly Haven's painted_wooden_chair_01, re-finished to the photos, with a seat cushion."""
    x0, z0, w, d = b['x'], b['z'], b['w'], b['d']
    ob = import_model('painted_wooden_chair_01', ctx.col, f'{ctx.room}__{fid}')
    # The model's back is at +Y (Blender); turn it so the back is opposite the direction the sitter faces.
    want = math.atan2(fwd[1], -fwd[0])               # Blender direction of the back: (-fx, +fz)
    yaw = math.degrees(want - math.pi / 2)
    fit_to(ob, x0, z0, w, d, y0=.0007, h=.93, yaw_deg=yaw, uniform=False)
    separate_coplanar(ob)
    ob.data.materials.clear()
    ob.data.materials.append(wood)
    world_uv(ob)
    for poly in ob.data.polygons:
        poly.use_smooth = False
    ctx.furniture(ob, fid)
    # cushion on the seat (seat top of the model is at 0.45 of its height)
    sy = .93 * .455
    fx, fz = fwd
    cx, cz = x0 + w / 2, z0 + d / 2
    D, Wd = (w, d) if fx else (d, w)
    q = Piece(ctx, 'cushion')
    a0, a1, b0 = -D / 2 + .07, D / 2 - .02, Wd / 2 - .04
    if fx:
        X0, X1 = sorted((cx + a0 * fx, cx + a1 * fx)); Z0, Z1 = cz - b0, cz + b0
    else:
        Z0, Z1 = sorted((cz + a0 * fz, cz + a1 * fz)); X0, X1 = cx - b0, cx + b0
    q.rbox(X0, X1, Z0, Z1, sy - .005, sy + .035, seat, r=.015, step=.06, puff=.012, crease=.002)
    c = q.done(name=f'{ctx.room}__{fid}__cushion')
    attach(c, ob)
    return ob


# ---------------------------------------------------------------- walls and ceiling

def boiler_and_ship(ctx, M):
    # White wall-mounted gas boiler on the east wall north of the window, above the bench corner.
    p = Piece(ctx, 'gas_boiler')
    wx = 12.227
    bz0, bz1 = 4.82, 5.21
    p.rbox(wx - .29, wx - .004, bz0, bz1, 1.48, 2.0, M['white'], r=.02, step=.3)
    p.rbox(wx - .285, wx - .004, bz0 + .005, bz1 - .005, 1.3, 1.49, M['cream'], r=.02, step=.3)
    p.rbox(wx - .293, wx - .27, bz0 + .06, bz1 - .06, 1.35, 1.45, M['grey'], r=.006, step=1)
    p.box(wx - .297, wx - .291, bz0 + .09, bz0 + .16, 1.39, 1.42, M['blackglass'], bev=.001)
    for k in range(3):
        p.tube([(wx - .292, bz1 - .1 - k * .035, 1.395), (wx - .305, bz1 - .1 - k * .035, 1.395)], .009, M['black'], seg=12)
    for k, pz in enumerate((4.88, 4.96, 5.04, 5.12)):                                  # pipes and valves below
        p.tube([(wx - .15, pz, 1.3), (wx - .15, pz, 1.1), (wx - .04, pz, 1.0), (wx - .025, pz, .98)], .011,
               M['steel' if k % 2 else 'white'], seg=10)
        p.cyl(wx - .15, pz, 1.18, 1.22, .016, M['steel'], seg=12)
    p.done()
    # Sailing ship model (Poly Haven dutch_ship_medium). In the photos it stands on the boiler, but the kitchen TV
    # camera (shared/level/cameras.ts) hangs at 2.48 m right above the boiler and sat inside the ship, so since
    # M-021 the ship stands on the west end of the upper cabinets (top 2.15 m, under 0.4 m to clear the ceiling).
    sh = import_model('dutch_ship_medium', ctx.col, 'kitchen__decor__ship')
    decimate(sh, .3)
    clean_import(sh)
    fit_to(sh, 8.42, 6.90, .5, .2, y0=2.1507, h=.38, yaw_deg=0)
    separate_coplanar(sh)
    bm = bmesh.new()                                     # drop the zero-area slivers the decimation leaves
    bm.from_mesh(sh.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-8], context='FACES_ONLY')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(sh.data)
    bm.free()


def blind(ctx, M):
    """Zebra roller blind on the east window (z 5.258..6.773, top 2.3)."""
    p = Piece(ctx, 'roller_blind')
    wx = 12.214                                          # room face of the window frame
    z0, z1 = 5.258 + .05, 6.773 - .05
    p.rbox(wx - .055, wx, z0, z1, 2.2, 2.29, M['whiteplastic'], r=.02, step=.4)            # cassette
    p.box(wx - .02, wx - .015, z0 + .015, z1 - .015, 1.2, 2.2, M['blind'], bev=0)
    p.rbox(wx - .03, wx - .008, z0 + .01, z1 - .01, 1.175, 1.205, M['whiteplastic'], r=.008, step=1)
    pts = [(wx - .01, z1 - .028, 2.2 - k * .01) for k in range(0, 101, 4)]
    p.tube([(x, z + .002 * math.sin(i), y) for i, (x, z, y) in enumerate(pts)], .0018, M['whiteplastic'], seg=5)
    p.done()


def lamps(ctx, M):
    """Two white Melodi-like pendant lamps: over the table and over the middle of the room."""
    spots = [(10.88, 5.76, 1.62), (9.45, 5.95, 1.96)]    # (x, z, shade bottom)
    shade = [(.2, 0), (.19, .012), (.155, .09), (.142, .088), (.135, .095), (.115, .165), (.104, .163), (.097, .17),
             (.075, .225), (.066, .222), (.06, .228), (.04, .265), (.03, .27)]
    for k, (x, z, yb) in enumerate(spots):
        p = Piece(ctx, f'pendant_lamp_{k}')
        p.lathe(x, z, [(0, 0), (.05, 0), (.05, .02), (.045, .03), (0, .03)], M['cord'], seg=24, y0=H - .03)
        top = yb + .27
        p.cyl(x, z, top, H - .03, .0035, M['cord'], seg=6, caps=False)
        p.lathe(x, z, [(.0, .0), (.03, .0), (.03, .04), (0, .04)], M['shade'], seg=16, y0=top - .04)
        p.lathe(x, z, shade, M['shade'], seg=36, y0=yb)
        data = bpy.data.lights.new(f'kitchen__light__{k}', 'POINT')
        data.energy = 45
        data.color = (1.0, .87, .72)
        data.shadow_soft_size = .08
        ob = bpy.data.objects.new(data.name, data)
        ob.location = G(x, z, yb + .12)
        ob['room'] = ctx.room
        ctx.col.objects.link(ob)
        p.done()
    ctx.ceiling_light = False


def pipes(ctx, M):
    """Radiator supply pipes along the east wall near the floor."""
    p = Piece(ctx, 'pipes')
    wx = 12.227
    for y in (.06, .1):
        p.tube([(wx - .03, 5.25, y), (wx - .03, 6.68, y)], .011, M['white'], seg=10)
    for zz in (5.38, 6.64):
        p.tube([(wx - .03, zz, .06), (wx - .03, zz, .3)], .011, M['white'], seg=10)
    p.done()


def letters(ctx, M):
    """'LIVE / LAUGH / LOVE' black wall letters on the north wall between the fridge and the bench."""
    lines = [('LIVE', 2.3), ('LAUGH', 2.13), ('LOVE', 1.96)]
    wz = 4.788
    for word, y in lines:
        cu = bpy.data.curves.new(f'txt_{word}', 'FONT')
        cu.body = word
        cu.size = .15
        cu.extrude = .004
        cu.resolution_u = 3
        cu.align_x = 'CENTER'
        tmp = bpy.data.objects.new('tmp_txt', cu)
        ctx.col.objects.link(tmp)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
        bpy.data.objects.remove(tmp)
        bpy.data.curves.remove(cu)
        me.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))         # text plane faces -Y (into the room)
        me.transform(Matrix.Translation(G(9.45, wz + .005, y)))
        me.materials.append(M['letters'])
        ob = bpy.data.objects.new(f'kitchen__decor__letters_{word.lower()}', me)
        ctx.col.objects.link(ob)
        world_uv(ob)


def build(ctx):
    M = materials()
    pieces = {f['id']: f['box'] for f in ctx.pieces}
    counter(ctx, M, pieces['kitchenCounter'])
    upper_cabinets(ctx, M, pieces['kitchenCounter'])
    appliances(ctx, M, pieces['kitchenCounter'])
    bins(ctx, M, pieces['kitchenBins'])
    fridge(ctx, M, pieces['fridge'])
    bench(ctx, M, pieces['cornerBench'], side=False)
    bench(ctx, M, pieces['cornerBenchSide'], side=True)
    table(ctx, M, pieces['kitchenTable'])
    chair(ctx, M, pieces['kitchenStoolWest'], 'kitchenStoolWest', (1, 0), M['chairblack'], M['blackfabric'])
    chair(ctx, M, pieces['kitchenStoolWest2'], 'kitchenStoolWest2', (1, 0), M['chairblack'], M['blackfabric'])   # M-030
    chair(ctx, M, pieces['kitchenStoolSouth'], 'kitchenStoolSouth', (0, -1), M['chairwood'], M['floral'])
    boiler_and_ship(ctx, M)
    blind(ctx, M)
    lamps(ctx, M)
    pipes(ctx, M)
    letters(ctx, M)
