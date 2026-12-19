"""Gaming room (M-019, second pass): black wardrobe with opening doors, black metal bookshelf full of books,
light-wood single bed with mint bedding, a black-and-white racing chair, the orange desk by the door with opening
drawers, monitor, laptop, keyboard and headphones, grey curtains, the blue portrait print and the 3-spot ceiling
lamp. Built by tools/blender/run.py; see tools/rooms/README.md for the contract.
Game coordinates: x right, z down the plan, y up (lib.bl converts to Blender)."""
import math, os, random
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from lib import WALL_HEIGHT, bl, detail_files, fit_to, hex_rgb, import_model, pbr, world_uv

ROOM = 'gaming'
COL = None
TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures')

# Interior wall faces (from apartment.json walls)
WEST, NORTH, SOUTH, EAST = 1.834, 8.712, 12.106, 5.197


# ================================================================ generated textures

def save_png(path, rgb):
    """rgb: H x W x 3 floats 0-1 (sRGB), row 0 = bottom of the image."""
    h, w, _ = rgb.shape
    img = bpy.data.images.new(os.path.basename(path), w, h)
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels[:] = px.ravel()
    tmp = f'{path}.{os.getpid()}.png'
    img.filepath_raw = tmp
    img.file_format = 'PNG'
    img.save()
    os.replace(tmp, path)
    bpy.data.images.remove(img)


ATLAS_COLS, ATLAS_ROWS = 32, 4
PAGE_CELL = (31, 3)


def book_atlas(path):
    """512 x 512 atlas of 32 x 4 book spines (16 x 128 px each); cell (31, 3) is the page block colour."""
    rng = np.random.default_rng(19)
    cw, ch = 16, 128
    img = np.zeros((512, 512, 3), np.float32)
    palette = ['#7a1d1d', '#a32a24', '#1f3a5f', '#2c5282', '#14213d', '#1d3b2a', '#2f5d3a', '#111111', '#262626',
               '#e2ddd1', '#e4e0d7', '#c9b28a', '#d9a520', '#b8860b', '#5b2c52', '#6b4226', '#8a8f98', '#c75b12',
               '#0f5257', '#e0dccf', '#9b2335', '#3e3e3e', '#e3e3e0', '#334155']
    accents = ['#d4af37', '#e4e4e1', '#111111', '#c8102e', '#e8d9a8']
    xs = np.arange(cw)
    shade = 1 - .28 * ((xs - (cw - 1) / 2) / (cw / 2)) ** 2
    for c in range(ATLAS_COLS):
        for r in range(ATLAS_ROWS):
            x0, y0 = c * cw, r * ch
            if (c, r) == PAGE_CELL:
                cell = np.ones((ch, cw, 3)) * np.array([.86, .83, .75])
                cell *= (1 - .06 * (rng.random((ch, 1, 1)) > .6))
                img[y0:y0 + ch, x0:x0 + cw] = cell
                continue
            base = np.array(hex_rgb(palette[rng.integers(len(palette))]))
            acc = np.array(hex_rgb(accents[rng.integers(len(accents))]))
            if np.abs(base - acc).sum() < .5:
                acc = 1 - acc * .8
            cell = np.ones((ch, cw, 3)) * base
            for lo, hi in ((.06, .1), (.88, .92)):
                if rng.random() < .75:
                    cell[int(lo * ch):int(hi * ch)] = acc
            ty = .46
            while ty < .8:
                ww = rng.integers(5, 12)
                xa = (cw - ww) // 2 + rng.integers(-1, 2)
                cell[int(ty * ch):int(ty * ch) + 3, max(1, xa):min(cw - 1, xa + ww)] = acc
                ty += rng.uniform(.03, .05)
            if rng.random() < .6:
                cell[int(.39 * ch):int(.39 * ch) + 2, 4:12] = acc * .9 + base * .1
            cell *= shade[None, :, None]
            cell *= 1 + rng.normal(0, .025, (ch, cw, 1))
            img[y0:y0 + ch, x0:x0 + cw] = cell
    save_png(path, img)


def portrait(path):
    """Original simple print: a blue head in profile on a dark neck and shoulders, cream paper, white mat."""
    w, h = 256, 320
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.ones((h, w, 3)) * np.array(hex_rgb('#e4e1da'))
    paper = (x > 26) & (x < w - 26) & (y > 30) & (y < h - 30)
    img[paper] = hex_rgb('#dcd9d2')
    blue = np.array(hex_rgb('#2557d6'))
    dark = np.array(hex_rgb('#1b2230'))
    shoulders = ((x - 118) / 95) ** 2 + ((y - 40) / 60) ** 2 < 1
    neck = (x > 96) & (x < 146) & (y > 60) & (y < 160)
    head = ((x - 126) / 62) ** 2 + ((y - 200) / 72) ** 2 < 1
    nose = ((x - 186) / 16) ** 2 + ((y - 196) / 14) ** 2 < 1
    chin = ((x - 160) / 30) ** 2 + ((y - 150) / 22) ** 2 < 1
    hair = ((x - 112) / 66) ** 2 + ((y - 222) / 58) ** 2 < 1
    for m, col in ((shoulders & paper, dark), (neck & paper, dark), (chin, blue), (head, blue), (nose, blue),
                   (hair, blue * .82)):
        img[m] = col
    rng = np.random.default_rng(7)
    img *= 1 + rng.normal(0, .015, (h, w, 1))
    save_png(path, img)


def image_mat(name, path, kind='paper', normal_strength=.5):
    """Own image as base colour plus the roughness and normal maps of a lib detail kind (M-021: full PBR)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path, check_existing=True)
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    files = detail_files(kind)
    r = nt.nodes.new('ShaderNodeTexImage')
    r.image = bpy.data.images.load(files['rough'], check_existing=True)
    r.image.colorspace_settings.name = 'Non-Color'
    nt.links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(files['nor_gl'], check_existing=True)
    n.image.colorspace_settings.name = 'Non-Color'
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = normal_strength
    nt.links.new(n.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mat['pbr_kind'] = kind
    return mat


# ================================================================ geometry helpers

def _link(name, me):
    ob = bpy.data.objects.new(name, me)
    COL.objects.link(ob)
    return ob


def _finish(name, bm, mats, uvs=1.0, smooth=False, recalc=False):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = _link(name, me)
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]):
        if m:
            me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = smooth
    if uvs:
        world_uv(ob, uvs)
    return ob


def subsurf(ob, levels=1, uvs=1.0):
    """Apply a Catmull-Clark subdivision (soft things: cushions, seats, bedding)."""
    m = ob.modifiers.new('sub', 'SUBSURF')
    m.levels = m.render_levels = levels
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    for p in me.polygons:
        p.use_smooth = True
    if uvs:
        world_uv(ob, uvs)
    return ob


def _place(bm, R, pivot, centre):
    for v in bm.verts:
        v.co = v.co + Vector(centre)
        if R is not None:
            v.co = Vector(pivot) + R @ (v.co - Vector(pivot))


def cube(name, x0, x1, z0, z1, y0, y1, mat, bev=.003, segs=2, R=None, pivot=None, uvs=1.0, smooth=None):
    """Box over game x0..x1, z0..z1, height y0..y1 with bevelled edges; optional rotation R about pivot (game)."""
    sx, sz, sy = x1 - x0, z1 - z0, y1 - y0
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sz, v.co.z * sy))
    b = min(bev, .45 * min(sx, sy, sz))
    if b > 1e-4:
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=b, segments=segs, profile=.5,
                        affect='EDGES', clamp_overlap=True)
    centre = bl((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2)
    _place(bm, R, bl(*pivot) if pivot else centre, centre)
    return _finish(name, bm, mat, uvs, smooth if smooth is not None else (segs > 1 and b > .006))


def lathe(name, prof, x, z, mat, segs=24, R=None, pivot=None, y=0.0, uvs=1.0, caps=True):
    """Revolve a (radius, height) profile (bottom to top) about the vertical axis at game x, z."""
    bm = bmesh.new()
    rings = []
    for r, h in prof:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * k / segs), r * math.sin(2 * math.pi * k / segs), h))
                for k in range(segs)]
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(segs):
            a, b = rings[i][k], rings[i][(k + 1) % segs]
            c, d = rings[i + 1][(k + 1) % segs], rings[i + 1][k]
            try:
                bm.faces.new((a, b, c, d))
            except ValueError:
                pass
    if caps:
        if prof[0][0] > 1e-5:
            bm.faces.new(list(reversed(rings[0])))
        if prof[-1][0] > 1e-5:
            bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    centre = bl(x, z, y)
    _place(bm, R, bl(*pivot) if pivot else centre, centre)
    ob = _finish(name, bm, mat, uvs, True)
    for p in ob.data.polygons:  # flat caps
        if len(p.vertices) > 4:
            p.use_smooth = False
    return ob


def cyl(name, x, z, y0, y1, r, mat, segs=16, r2=None, R=None, pivot=None, bev=.0015):
    """Cylinder with a small rounded rim (lathe)."""
    r2 = r if r2 is None else r2
    b = min(bev, .3 * min(r, r2), .3 * (y1 - y0))
    prof = [(0, 0), (r - b, 0), (r, b), (r2, y1 - y0 - b), (r2 - b, y1 - y0), (0, y1 - y0)]
    return lathe(name, prof, x, z, mat, segs, R, pivot or (x, z, (y0 + y1) / 2), y=y0, caps=False)


def loft(name, rings, mats, face_mat=None, subd=0, uvs=1.0, cap=True):
    """Closed rings (lists of game points, same count) joined in order; optional per-segment material."""
    bm = bmesh.new()
    vs = [[bm.verts.new(bl(*p)) for p in ring] for ring in rings]
    n = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n):
            f = bm.faces.new((vs[i][j], vs[i][(j + 1) % n], vs[i + 1][(j + 1) % n], vs[i + 1][j]))
            f.material_index = face_mat(j) if face_mat else 0
    if cap:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1])
    ob = _finish(name, bm, mats, uvs, True, recalc=True)
    if subd:
        subsurf(ob, subd, uvs)
    return ob


def sweep(name, path, r, mat, segs=10, uvs=1.0):
    """Tube of radius r along a list of game points."""
    P = [Vector(bl(*p)) for p in path]
    rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
        u = t.cross(a).normalized()
        w = t.cross(u).normalized()
        rings.append([p + r * (math.cos(2 * math.pi * k / segs) * u + math.sin(2 * math.pi * k / segs) * w)
                      for k in range(segs)])
    bm = bmesh.new()
    vs = [[bm.verts.new(c) for c in ring] for ring in rings]
    for i in range(len(vs) - 1):
        for k in range(segs):
            bm.faces.new((vs[i][k], vs[i][(k + 1) % segs], vs[i + 1][(k + 1) % segs], vs[i + 1][k]))
    bm.faces.new(vs[0])
    bm.faces.new(vs[-1])
    return _finish(name, bm, mat, uvs, True, recalc=True)


def grid(name, fn, nu, nv, mat, uvs=1.0, subd=0):
    """Sheet from fn(u, v) -> game (x, z, y), u, v in 0..1."""
    verts = [bl(*fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
    faces = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i)
             for j in range(nv) for i in range(nu)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = _link(name, me)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    world_uv(ob, uvs)
    if subd:
        subsurf(ob, subd, uvs)
    return ob


def cushion(name, centre, w, h, t, mat, R=None, cuts=5, subd=1, pinch=.06, uvs=2.0):
    """Soft cushion/pillow: width w (Blender X), thickness t (Blender Y), height h (Z), puffed in the middle,
    thin at the seams; centre is game (x, z, y); R rotates it in Blender space."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        x, y, z = v.co
        fx, fz = max(0., 1 - (2 * x) ** 4), max(0., 1 - (2 * z) ** 4)
        f = (fx * fz) ** .5
        v.co = Vector((x * w * (1 - pinch * (1 - fz)), y * t * (.12 + .88 * f), z * h * (1 - pinch * (1 - fx))))
    c = Vector(bl(*centre))
    for v in bm.verts:
        v.co = c + (R @ v.co if R is not None else v.co)
    ob = _finish(name, bm, mat, uvs, True)
    if subd:
        subsurf(ob, subd, uvs)
    return ob


def join(name, obs):
    obs = [o for o in obs if o]
    if len(obs) > 1:
        with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs,
                                       selected_editable_objects=obs):
            bpy.ops.object.join()
    ob = obs[0]
    ob.name = name
    ob.data.name = name
    return ob


def decor(name, obs):
    return join(f'{ROOM}__decor__{name}', obs if isinstance(obs, list) else [obs])


def opening(parent, part, obs, origin, kind, axis, amount):
    """[open] part: joined, origin moved to origin (game point), parented to the furniture object."""
    ob = join(f'{parent.name}__open_{part}', obs)
    o = Vector(bl(*origin))
    ob.data.transform(Matrix.Translation(-o))
    ob.location = o
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()
    ob['open_kind'], ob['open_axis'], ob['open_max'] = kind, axis, amount
    return ob


def clean_model_materials(ob):
    """Poly Haven glTF materials: drop only Math/Frame nodes the exporter cannot carry, wiring them through.
    Separate Color (packed metal/rough route) stays; the alpha clip Math node is redone by tools/gltf/pack.mjs."""
    for m in ob.data.materials:
        if not m or not m.use_nodes:
            continue
        nt = m.node_tree
        for n in [n for n in nt.nodes if n.bl_idname not in
                  ('ShaderNodeBsdfPrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeTexImage', 'ShaderNodeNormalMap',
                   'ShaderNodeSeparateColor', 'ShaderNodeSeparateRGB', 'ShaderNodeUVMap')]:
            src = next((l.from_socket for l in nt.links if l.to_node == n), None)
            dsts = [l.to_socket for l in nt.links if l.from_node == n]
            nt.nodes.remove(n)
            if src:
                for d in dsts:
                    nt.links.new(src, d)


FLOOR = .0008   # floor contact: bottoms sit 0.8 mm above the floor/top they stand on (no coplanar faces)
REST = .0008


def rest_on(ob, y):
    """Move ob up/down so its lowest vertex is REST above game height y."""
    lo = min(v.co.z for v in ob.data.vertices)
    ob.data.transform(Matrix.Translation((0, 0, y + REST - lo)))
    return ob


def Rz(deg):
    return Matrix.Rotation(math.radians(deg), 3, 'Z')


def Ry(deg):  # about Blender Y (= the game z axis)
    return Matrix.Rotation(math.radians(deg), 3, 'Y')


def Rx(deg):  # about Blender X (= the game x axis)
    return Matrix.Rotation(math.radians(deg), 3, 'X')


# ================================================================ materials

def materials():
    """M-021 step 2: every material has base colour + normal + roughness (Poly Haven set or a lib detail kind).
    Blacks stay >= #1c1c1c and whites <= #e6e6e2 so the bake keeps detail."""
    M = {}
    k = lambda name, hx, kind, **kw: pbr(f'gaming_{name}', colour=hex_rgb(hx), kind=kind, **kw)
    # black wardrobe: dark-stained oak laminate with visible grain (A40: was a pure black block)
    M['black_wood'] = pbr('gaming_black_wood', 'black_oak_veneer', tint=hex_rgb('#36312d'), contrast=.75, res='1k',
                          normal_strength=.9)
    M['black_edge'] = k('black_edge', '#232120', 'painted')
    M['black_metal'] = k('black_metal', '#242426', 'painted')                 # powder-coated steel shelf
    M['maple'] = pbr('gaming_maple', 'white_maple_veneer', tint=hex_rgb('#d9c4a0'), contrast=.5, res='1k',
                     normal_strength=.3)
    M['cream'] = pbr('gaming_cream_panel', 'white_maple_veneer', tint=hex_rgb('#e2d6bb'), contrast=.25, res='1k',
                     normal_strength=.2)
    M['frame'] = pbr('gaming_frame', 'white_maple_veneer', tint=hex_rgb('#c8a46a'), contrast=.5, res='1k',
                     normal_strength=.3)
    M['desk'] = pbr('gaming_desk_wood', 'teak_veneer', tint=hex_rgb('#c27840'), contrast=.45, res='1k',
                    normal_strength=.4)
    M['desk_top'] = pbr('gaming_desk_top', 'teak_veneer', tint=hex_rgb('#a8643a'), contrast=.5, res='1k',
                        normal_strength=.4)
    M['leather_black'] = pbr('gaming_leather_black', 'leather_white', tint=hex_rgb('#1f1f21'), contrast=.5,
                             res='1k', normal_strength=.6)
    M['leather_white'] = pbr('gaming_leather_white', 'leather_white', tint=hex_rgb('#e0e0dc'), contrast=.3,
                             res='1k', normal_strength=.6)
    M['sheet'] = pbr('gaming_sheet', 'jersey_melange', tint=hex_rgb('#a3c4b0'), contrast=.3, res='1k',
                     normal_strength=.5)
    M['duvet'] = pbr('gaming_duvet', 'jersey_melange', tint=hex_rgb('#92b5a0'), contrast=.35, res='1k',
                     normal_strength=.6)
    M['pillow_light'] = pbr('gaming_pillow_light', 'waffle_pique_cotton', tint=hex_rgb('#e0ded8'), contrast=.6,
                            res='1k', normal_strength=.7)
    M['pillow_dark'] = pbr('gaming_pillow_dark', 'waffle_pique_cotton', tint=hex_rgb('#262a36'), contrast=.4,
                           res='1k', normal_strength=.7)
    M['pillow_sage'] = pbr('gaming_pillow_sage', 'waffle_pique_cotton', tint=hex_rgb('#a9c2b0'), contrast=.4,
                           res='1k', normal_strength=.7)
    # curtains: warm grey linen with a visible weave and slub (A50: read as flat grey-blue)
    M['curtain'] = pbr('gaming_curtain', 'rough_linen', tint=hex_rgb('#a29f98'), contrast=.9, res='1k',
                       normal_strength=1.0)
    M['rug'] = pbr('gaming_rug', 'poly_wool_herringbone', tint=hex_rgb('#4a4a4c'), contrast=.5, res='1k',
                   normal_strength=.6)
    M['metal_dark'] = k('metal_dark', '#2e2e30', 'metal_brushed', metallic=1.0)
    M['chrome'] = k('chrome', '#c9cacc', 'metal_brushed', metallic=1.0)
    M['plastic_black'] = k('plastic_black', '#1e1e20', 'plastic_matte')
    M['plastic_grey'] = k('plastic_grey', '#3a3b3e', 'plastic_matte')
    M['screen'] = k('screen', '#1c1d20', 'glass')
    M['laptop'] = k('laptop', '#dcdcd9', 'plastic_gloss')
    M['glass_frosted'] = k('lamp_glass', '#e6e2da', 'plastic_gloss', alpha=.55)
    M['glass_clear'] = k('picture_glass', '#e2e6e8', 'glass', alpha=.08)
    M['yellow'] = pbr('gaming_bag_yellow', 'rough_linen', tint=hex_rgb('#e2e21c'), contrast=.3, res='1k',
                      normal_strength=.4)
    M['bin'] = k('bin', '#9aa89a', 'plastic_matte')
    M['slide'] = k('slide_green', '#35b34a', 'rubber')
    M['shirt_a'] = pbr('gaming_shirt_a', 'jersey_melange', tint=hex_rgb('#3b4a63'), contrast=.3, res='1k')
    M['shirt_b'] = pbr('gaming_shirt_b', 'jersey_melange', tint=hex_rgb('#c9c6bf'), contrast=.3, res='1k')
    for key, hx, kind in (('box_red', '#b3262a', 'cardboard'), ('box_green', '#2e6b3f', 'cardboard'),
                          ('box_white', '#e4e3de', 'cardboard'), ('cardboard', '#b8925f', 'cardboard'),
                          ('bag_black', '#212123', 'fabric'), ('fig_yellow', '#e7c21b', 'plastic_gloss'),
                          ('fig_white', '#e4e4df', 'plastic_gloss'), ('fig_red', '#b0302a', 'plastic_gloss'),
                          ('lanyard', '#c6e021', 'fabric'), ('shoe_white', '#e2e1dc', 'leather'),
                          ('bottle', '#dcdcd8', 'plastic_matte'), ('skin', '#e0b48f', 'plastic_gloss'),
                          ('fig_blue', '#2a4f9a', 'plastic_gloss')):
        M[key] = k(key, hx, kind)
    M['gold'] = k('gold', '#c9a23a', 'metal_brushed', metallic=1.0)
    os.makedirs(TEX, exist_ok=True)
    atlas = os.path.join(TEX, 'gaming_book_spines.png')
    if not os.path.exists(atlas):
        book_atlas(atlas)
    M['books'] = image_mat('gaming_books', atlas, 'paper', .5)
    pic = os.path.join(TEX, 'gaming_portrait.png')
    if not os.path.exists(pic):
        portrait(pic)
    M['print'] = image_mat('gaming_print', pic, 'paper', .4)
    return M


# ================================================================ wardrobe [open] [hide]

def wardrobe(ctx, M):
    x0, x1, z0, z1 = 1.879, 2.894, 8.727, 9.318
    H, t = 2.1, .018
    W, E = M['black_wood'], M['black_edge']
    zf = 9.29                                   # carcass front edge
    F = FLOOR
    p = [cube('w_sideL', x0 + .002, x0 + .002 + t, z0 + .002, zf, F, H - .022, W, .004),
         cube('w_sideR', x1 - .002 - t, x1 - .002, z0 + .002, zf, F, H - .022, W, .004),
         cube('w_top', x0 + .002, x1 - .002, z0 + .002, zf + .004, H - .022, H, W, .006, 3),
         cube('w_bottom', x0 + .002 + t, x1 - .002 - t, z0 + .01, zf, .06, .06 + t, W, .002),
         cube('w_back', x0 + .002 + t, x1 - .002 - t, z0 + .003, z0 + .01, .06, H - .022, E, .001),
         cube('w_plinth', x0 + .002 + t, x1 - .002 - t, zf - .03, zf - .012, F, .06, E, .002),
         cube('w_shelf', x0 + .002 + t, x1 - .002 - t, z0 + .01, zf - .01, 1.72, 1.72 + t, W, .002)]
    p.append(sweep('w_rod', [(x0 + t + .008, (z0 + zf) / 2, 1.64), (x1 - t - .008, (z0 + zf) / 2, 1.64)], .012,
                   M['chrome'], 12))
    for k in (0, 1):  # rod sockets: 2 cm cups on the inner faces of the sides
        xs = x0 + .002 + t + .0108 if k == 0 else x1 - .002 - t - .0108
        p.append(cyl(f'w_sock{k}', xs, (z0 + zf) / 2, 1.64 - .01, 1.64 + .01, .02, M['chrome'], 12,
                     R=Ry(90), pivot=(xs, (z0 + zf) / 2, 1.64)))
    # A few clothes on hangers
    for i, xc in enumerate((2.06, 2.16, 2.27, 2.40)):
        mat = M['shirt_a'] if i % 2 == 0 else M['shirt_b']
        p.append(sweep(f'w_hanger{i}', [(xc - .2, (z0 + zf) / 2, 1.53), (xc, (z0 + zf) / 2, 1.6),
                                        (xc + .2, (z0 + zf) / 2, 1.53)], .004, M['chrome'], 6))
        p.append(cushion(f'w_cloth{i}', (xc, (z0 + zf) / 2, 1.22), .42, .64, .05, mat, R=Rz(90), cuts=4,
                         pinch=.02))
    body = join('gaming__gamingWardrobe', p)
    ctx.furniture(body, 'gamingWardrobe')

    # Two doors, hinged at the outer edges, Brimnes-style raised frame, bar handles
    gap = .003
    w = (x1 - x0 - .004 - gap) / 2
    for k, side in enumerate(('left', 'right')):
        a = x0 + .002 + k * (w + gap)
        b = a + w
        f = .075
        # door slab with rounded edges, and a raised frame (rails + stiles, 1.2 cm proud, 5 mm rounded edges that
        # catch the light) around a recessed centre panel
        fr = .012
        d = [cube(f'wd{k}', a, b, zf + .001, zf + .014, .065, H - .025, W, .005, 3),
             cube(f'wd{k}a', a + .004, b - .004, zf + .014, zf + .014 + fr, H - .029 - f, H - .029, W, .005, 3),
             cube(f'wd{k}b', a + .004, b - .004, zf + .014, zf + .014 + fr, .069, .069 + f + .03, W, .005, 3),
             cube(f'wd{k}c', a + .004, a + .004 + f, zf + .014, zf + .014 + fr, .069 + f + .03, H - .029 - f, W,
                  .005, 3),
             cube(f'wd{k}d', b - .004 - f, b - .004, zf + .014, zf + .014 + fr, .069 + f + .03, H - .029 - f, W,
                  .005, 3)]
        hx = b - .046 if k == 0 else a + .032
        ft = zf + .014 + fr
        d += [cube(f'wh{k}', hx, hx + .014, ft + .012, ft + .024, .96, 1.18, M['metal_dark'], .005),
              cube(f'wh{k}s0', hx + .002, hx + .012, ft - .001, ft + .015, .985, 1.0, M['metal_dark'], .002),
              cube(f'wh{k}s1', hx + .002, hx + .012, ft - .001, ft + .015, 1.14, 1.155, M['metal_dark'], .002)]
        hinge_x = a if k == 0 else b
        opening(body, f'door_{side}', d, (hinge_x, zf + .007, .065), 'hinge', 'z', -100 if k == 0 else 100)

    # Boxes and bags stacked on top (decor above 1.9 m)
    g = REST
    t0 = H + g
    d = []
    for i, (xa, xb, za, zb, ya, yb, m, lid) in enumerate((
            (1.90, 2.30, 8.76, 9.10, t0, t0 + .13, 'box_red', 'box_white'),
            (2.33, 2.86, 8.75, 9.26, t0, t0 + .14, 'box_white', 'box_green'),
            (1.92, 2.28, 8.78, 9.14, t0 + .13 + g, t0 + .28, 'box_green', 'box_white'),
            (2.38, 2.80, 8.78, 9.20, t0 + .14 + g, t0 + .30, 'cardboard', None),
            (2.36, 2.82, 8.80, 9.16, t0 + .30 + g, t0 + .40, 'box_red', 'box_red'))):
        d.append(cube(f'wt{i}', xa, xb, za, zb, ya, yb - (.025 if lid else 0), M[m], .004))
        if lid:
            d.append(cube(f'wt{i}l', xa - .004, xb + .004, za - .004, zb + .004, yb - .03, yb, M[lid], .004))
    # a soft black bag lying flat on the green box
    d.append(rest_on(cushion('wt_bag', (2.11, 8.96, t0 + .34), .34, .1, .26, M['bag_black'], cuts=4), t0 + .28))
    decor('wardrobeTop', d)


# ================================================================ bookshelf (black metal)

class BookMesh:
    """Books as one mesh with UVs into the spine atlas: covers, a spine and a recessed page block each."""

    def __init__(self, mat):
        self.mat, self.verts, self.faces, self.uvs = mat, [], [], []

    @staticmethod
    def cell_uv(c, r, du=(0, 1), dv=(0, 1)):
        cw, ch = 1 / ATLAS_COLS, 1 / ATLAS_ROWS
        e = .002
        return (c * cw + e + du[0] * (cw - 2 * e), c * cw + e + du[1] * (cw - 2 * e),
                r * ch + e + dv[0] * (ch - 2 * e), r * ch + e + dv[1] * (ch - 2 * e))

    def _box(self, X0, X1, Y0, Y1, Z0, Z1, uv_front, uv_other, rot_front=False, bottom=False, skip=()):
        """skip: hidden faces to leave out ('top', 'front', 'right', 'back', 'left')."""
        b = len(self.verts)
        self.verts += [(X0, Y0, Z0), (X1, Y0, Z0), (X1, Y1, Z0), (X0, Y1, Z0),
                       (X0, Y0, Z1), (X1, Y0, Z1), (X1, Y1, Z1), (X0, Y1, Z1)]
        u0, u1, v0, v1 = uv_front
        front = [(u0, v0), (u0, v1), (u1, v1), (u1, v0)] if rot_front else [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        o0, o1, w0, w1 = uv_other
        other = [(o0, w0), (o1, w0), (o1, w1), (o0, w1)]
        faces = [('top', (4, 5, 6, 7), other), ('front', (0, 1, 5, 4), front), ('right', (1, 2, 6, 5), other),
                 ('back', (2, 3, 7, 6), other), ('left', (3, 0, 4, 7), other)]
        if bottom:
            faces.append(('bottom', (0, 3, 2, 1), other))
        for key, f, uv in faces:
            if key in skip:
                continue
            self.faces.append(tuple(b + i for i in f))
            self.uvs.append(uv)

    def add(self, x0, x1, z0, z1, y0, y1, rng, lying=False):
        """Book over game x0..x1 (thickness, or length when lying), z0..z1 (depth), y0..y1; spine faces +z."""
        c, r = rng.randrange(ATLAS_COLS), rng.randrange(ATLAS_ROWS)
        if (c, r) == PAGE_CELL:
            c = 0
        spine = self.cell_uv(c, r)
        cover = self.cell_uv(c, r, (.3, .7), (.2, .32))
        page = self.cell_uv(*PAGE_CELL)
        X0, X1, Y0, Y1 = x0, x1, -z1, -z0
        # cv >= 2.2 mm keeps every same-facing pair of faces at least 2 mm apart (no z-fighting, no shared
        # lightmap plane); faces that lie against another part of the same book are left out
        cv, inset = .0022, .003
        if not lying:
            self._box(X0, X1, Y0, Y0 + cv, y0, y1, spine, cover)                         # spine strip
            self._box(X0, X0 + cv, Y0 + cv, Y1, y0, y1, cover, cover, skip=('front',))   # covers
            self._box(X1 - cv, X1, Y0 + cv, Y1, y0, y1, cover, cover, skip=('front',))
            self._box(X0 + cv, X1 - cv, Y0 + cv, Y1 - inset, y0 + inset, y1 - inset, page, page,
                      skip=('front', 'left', 'right'))
        else:
            self._box(X0, X1, Y0, Y0 + cv, y0, y1, spine, cover, rot_front=True, bottom=True)
            self._box(X0, X1, Y0 + cv, Y1, y0, y0 + cv, cover, cover, bottom=True, skip=('front',))
            self._box(X0, X1, Y0 + cv, Y1, y1 - cv, y1, cover, cover, skip=('front',))
            self._box(X0 + inset, X1 - inset, Y0 + cv, Y1 - inset, y0 + cv, y1 - cv, page, page,
                      skip=('front', 'top'))

    def object(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        me.update()
        layer = me.uv_layers.new(name='UVMap')
        for poly, uv in zip(me.polygons, self.uvs):
            for k, li in enumerate(poly.loop_indices):
                layer.data[li].uv = uv[k]
        me.materials.append(self.mat)
        return _link(name, me)


def figure(name, x, z, y, h, body, head, M):
    """Small collectible figure: base, body, arms, head."""
    s = h / .15
    return [cyl(name + 'base', x, z, y, y + .008 * s, .026 * s, M['plastic_black'], 16),
            cushion(name + 'body', (x, z, y + .055 * s), .045 * s, .075 * s, .03 * s, body, cuts=3, pinch=.0),
            cushion(name + 'legs', (x, z, y + .02 * s), .036 * s, .03 * s, .026 * s, M['plastic_grey'], cuts=2),
            lathe(name + 'head', [(0, -.022 * s), (.016 * s, -.018 * s), (.022 * s, 0), (.016 * s, .018 * s),
                                  (0, .022 * s)], x, z, head, 12, y=y + .118 * s, caps=False)]


def bookcase(ctx, M):
    x0, x1, z0, z1 = 3.0, 4.227, 8.727, 9.121
    H, s = 1.9, .025                      # height, square tube size
    K = M['black_metal']
    mid = (x0 + x1) / 2
    p = []
    for i, px in enumerate((x0, mid - s / 2, x1 - s)):
        for j, pz in enumerate((z0, z1 - s)):
            p.append(cube(f'k_post{i}{j}', px, px + s, pz, pz + s, .012, H, K, .003))
            p.append(cyl(f'k_foot{i}{j}', px + s / 2, pz + s / 2, FLOOR, .012, .011, M['plastic_black'], 10))
    levels = [.08, .40, .72, 1.04, 1.34, 1.62, H - .03]
    th = .028
    for i, y in enumerate(levels):
        for k, (a, b) in enumerate(((x0 + s, mid - s / 2), (mid + s / 2, x1 - s))):
            # shelf: steel sheet with folded lips (front/back) and a thin top plate between the lips
            p += [cube(f'k_plate{i}{k}', a - .002, b + .002, z0 + .006, z1 - .006, y + th - .003, y + th, K, .001,
                       segs=1),
                  cube(f'k_lipF{i}{k}', a, b, z1 - .006, z1 - .002, y, y + th, K, .0015, segs=1),
                  cube(f'k_lipB{i}{k}', a, b, z0 + .002, z0 + .006, y, y + th, K, .0015, segs=1)]
    # X braces on the back and on the two sides
    def brace(nm, a, b):
        return sweep(nm, [a, b], .0035, K, 6)
    for k, (a, b) in enumerate(((x0 + s, mid - s / 2), (mid + s / 2, x1 - s))):
        zb = z0 + .006
        p += [brace(f'k_xb{k}a', (a, zb, .1), (b, zb, 1.0)), brace(f'k_xb{k}b', (b, zb, .1), (a, zb, 1.0)),
              brace(f'k_xb{k}c', (a, zb, 1.0), (b, zb, 1.86)), brace(f'k_xb{k}d', (b, zb, 1.0), (a, zb, 1.86))]
    for k, xs_ in enumerate((x0 + .004, x1 - .004)):
        xi = xs_ + (.004 if k == 0 else -.004)   # second bar of each X, 4 mm further in
        p += [brace(f'k_xs{k}a', (xs_, z0 + s, .1), (xs_, z1 - s, 1.0)),
              brace(f'k_xs{k}b', (xi, z1 - s, .1), (xi, z0 + s, 1.0)),
              brace(f'k_xs{k}c', (xs_, z0 + s, 1.0), (xs_, z1 - s, 1.86)),
              brace(f'k_xs{k}d', (xi, z1 - s, 1.0), (xi, z0 + s, 1.86))]
    # Lanyard with a medal hanging off the right front post (yellow-green strap from the photos)
    p.append(sweep('k_lanyard', [(x1 - .012, z1 + .003, 1.62), (x1 - .006, z1 + .006, 1.35),
                                 (x1 - .012, z1 + .004, 1.08)], .006, M['lanyard'], 6))
    p.append(cyl('k_medal', x1 - .012, z1 + .009, 1.04 - .003, 1.04 + .003, .026, M['gold'], 16,
                 R=Rx(90), pivot=(x1 - .012, z1 + .009, 1.04)))

    rng = random.Random(4)
    books = BookMesh(M['books'])
    comps = []
    for i in range(len(levels) - 1):
        ylo, yhi = levels[i] + th + REST, levels[i + 1]
        comps.append((x0 + s + .004, mid - s / 2 - .004, ylo, yhi))
        comps.append((mid + s / 2 + .004, x1 - s - .004, ylo, yhi))
    front = z1 - .01
    for ci, (a, b, ylo, yhi) in enumerate(comps):
        hgt = yhi - ylo
        if ci >= 10:
            continue
        if ci == 0:  # bottom left: white sneakers and a shoe box
            p += sneaker('k_shoe0', a + .03, front - .27, ylo, M) + sneaker('k_shoe1', a + .14, front - .27, ylo, M)
            p.append(cube('k_shoebox', a + .30, b - .02, front - .3, front - .03, ylo, ylo + .1, M['box_white'], .004))
            p.append(cube('k_shoeboxl', a + .297, b - .017, front - .303, front - .027, ylo + .1, ylo + .125,
                          M['box_white'], .004))
            continue
        x = a + .004
        stack = ci in (3, 6, 9)
        end = b - (.21 if stack else rng.uniform(.0, .06))
        while True:
            tk = rng.uniform(.016, .045)
            if x + tk > end:
                break
            bh = min(hgt - .02, rng.uniform(.17, .27) if hgt > .25 else rng.uniform(.15, hgt - .02))
            bd = rng.uniform(.13, .21)
            zf = front - rng.uniform(.0, .02)
            books.add(x, x + tk, zf - bd, zf, ylo, ylo + bh, rng)
            x += tk + rng.uniform(0, .002)
        if stack:
            yy = ylo
            for k in range(rng.randint(3, 6)):
                tk = rng.uniform(.02, .04)
                L = rng.uniform(.15, .19)
                cx = b - .11 + rng.uniform(-.01, .01)
                books.add(cx - L / 2, cx + L / 2, front - rng.uniform(.14, .2), front - .005, yy, yy + tk, rng,
                          lying=True)
                yy += tk + REST
            if ci == 6:
                p += figure('k_figS', b - .11, front - .08, yy, .11, M['fig_red'], M['skin'], M)
    p.append(books.object('k_books'))

    # Top compartments: figures, a plant (Poly Haven potted_plant_04), a mug, a trophy, a bottle
    (a, b, ylo, yhi), (c, d, _, _) = comps[10], comps[11]
    zc = front - .12
    p += figure('k_figY', a + .07, zc, ylo, .17, M['fig_yellow'], M['fig_yellow'], M)
    p += [lathe('k_mug', [(0, 0), (.036, 0), (.04, .004), (.04, .11), (.036, .11), (.036, .008), (0, .008)],
                a + .2, zc + .02, M['fig_white'], 20, y=ylo, caps=False),
          sweep('k_mug_h', [(a + .24, zc + .02, ylo + .085), (a + .262, zc + .02, ylo + .075),
                            (a + .262, zc + .02, ylo + .035), (a + .24, zc + .02, ylo + .03)], .006, M['fig_white'], 8),
          lathe('k_bottle', [(0, 0), (.028, 0), (.03, .006), (.03, .15), (.018, .175), (.013, .19), (.013, .2),
                             (0, .2)], a + .33, zc, M['fig_red'], 16, y=ylo, caps=False),
          cyl('k_bottle_cap', a + .33, zc, ylo + .2, ylo + .222, .0145, M['plastic_black'], 14)]
    p += figure('k_figB', a + .47, zc, ylo, .14, M['fig_blue'], M['skin'], M)
    plant = import_model('potted_plant_04', COL, 'k_plant')
    fit_to(plant, c + .03, zc - .08, .16, .16, y0=ylo, h=.2)
    clean_model_materials(plant)
    plant.data.transform(plant.matrix_world)
    plant.matrix_world = Matrix.Identity(4)
    p.append(plant)
    p += [cube('k_tro_base', c + .22, c + .29, zc - .03, zc + .03, ylo, ylo + .03, M['plastic_black'], .004),
          lathe('k_trophy', [(0, 0), (.012, 0), (.006, .01), (.005, .06), (.012, .07), (.03, .09), (.038, .14),
                             (.034, .14), (0, .1)], c + .255, zc, M['gold'], 20, y=ylo + .03, caps=False)]
    p += figure('k_figW', c + .38, zc, ylo, .15, M['fig_white'], M['fig_white'], M)
    p += [cube('k_box_s', c + .44, d - .01, zc - .05, zc + .05, ylo, ylo + .08, M['fig_red'], .004),
          cube('k_box_sl', c + .437, d - .007, zc - .053, zc + .053, ylo + .08, ylo + .095, M['bag_black'], .004)]
    ob = join('gaming__gamingBookcase', p)
    ctx.furniture(ob, 'gamingBookcase')


def sneaker(name, x, z, y, M):
    """A small white sneaker pointing to the front (+z)."""
    return [cube(name + 'sole', x, x + .095, z, z + .26, y, y + .025, M['fig_white'], .01, 3),
            cushion(name + 'top', (x + .0475, z + .1, y + .055), .085, .065, .19, M['shoe_white'], R=None, cuts=3,
                    pinch=.0),
            cushion(name + 'toe', (x + .0475, z + .205, y + .04), .082, .035, .09, M['shoe_white'], cuts=3)]


# ================================================================ bed [hide]

def bed(ctx, M):
    x0, x1, z0, z1 = 1.97, 3.864, 11.197, 12.106
    p = [cube('bd_base', x0 + .004, x1 - .004, z0 + .002, z1 - .006, .045, .27, M['maple'], .006, 3),
         cube('bd_rim_f', x0 + .004, x1 - .004, z0 + .002, z0 + .022, .27, .32, M['maple'], .006, 3),
         cube('bd_rim_l', x0 + .004, x0 + .024, z0 + .022, z1 - .006, .27, .32, M['maple'], .006, 3),
         cube('bd_rim_r', x1 - .024, x1 - .004, z0 + .022, z1 - .006, .27, .32, M['maple'], .006, 3),
         cube('bd_kick', x0 + .04, x1 - .04, z0 + .04, z1 - .05, FLOOR, .045, M['black_edge'], .002)]
    # mattress with the fitted mint sheet: rounded block, slightly sagging middle
    mat_ob = cube('bd_mattress', x0 + .026, x1 - .026, z0 + .024, z1 - .012, .25, .44, M['sheet'], .05, 4, uvs=2)
    for v in mat_ob.data.vertices:
        if v.co.z > .40:
            v.co.z -= .012 * math.sin(math.pi * min(1, max(0, (v.co.x - x0) / (x1 - x0))))
    p.append(mat_ob)

    # Duvet: over the foot two thirds, folded back at the head end, hanging over the room-side edge
    prof = [(z1 - .03, .446), (z1 - .25, .456), ((z0 + z1) / 2, .466), (z0 + .18, .466), (z0 + .07, .456),
            (z0 + .015, .43), (z0 - .004, .38), (z0 - .012, .31), (z0 - .015, .25), (z0 - .016, .22)]
    xa = 2.55

    def duvet(u, v):
        x = xa + u * (x1 - .02 - xa)
        s = v * (len(prof) - 1)
        i = min(int(s), len(prof) - 2)
        f = s - i
        z = prof[i][0] * (1 - f) + prof[i + 1][0] * f
        y = prof[i][1] * (1 - f) + prof[i + 1][1] * f
        wob = .013 * math.sin(u * 17 + v * 5) + .008 * math.sin(u * 41 + v * 13) + .006 * math.sin(v * 31 + u * 7)
        if v < .62:
            y += wob + .045 * math.exp(-((u - .03) / .045) ** 2)          # rolled fold at the turned-back edge
            y += .02 * math.exp(-((u - .5) / .2) ** 2) * math.sin(v * 9)
        else:
            z -= abs(wob) * .7 + .006 * math.sin(u * 23)
        z = max(z, z0 - .024)
        if u > .96:
            y -= (u - .96) * 1.2                                           # drops a little at the foot end
        return x, z, y
    p.append(grid('bd_duvet', duvet, 40, 22, M['duvet'], uvs=2, subd=1))
    # turned-back top layer near the pillows (a soft roll)
    p.append(cushion('bd_roll', (xa - .02, (z0 + z1) / 2 + .01, .462), z1 - z0 - .06, .06, .12, M['duvet'],
                     R=Rz(90), cuts=4, pinch=.0))

    # Pillows against the wall panel at the window end: big light pillow, dark and mint cushions
    p += [cushion('bd_pillow0', (2.23, z1 - .095, .58), .5, .34, .16, M['pillow_light'], R=Rx(-14)),
          cushion('bd_pillow1', (2.58, z1 - .14, .56), .4, .32, .14, M['pillow_dark'], R=Rx(-16) @ Rz(-8)),
          cushion('bd_pillow2', (2.93, z1 - .11, .54), .38, .28, .13, M['pillow_sage'], R=Rx(-12) @ Rz(5))]
    ob = join('gaming__gamingBed', p)
    ctx.furniture(ob, 'gamingBed')

    # The cream backrest panel fixed on the south wall behind the bed (decor on the wall)
    decor('bedPanel', [cube('bp', x0, x1, SOUTH - .0228, SOUTH - .0008, .30, .80, M['cream'], .006, 3)])


# ================================================================ desk [open drawers]

def keys(name, xa, xb, za, zb, y, rows, cols, mat, h=.006, gap=.0035, R=None, pivot=None):
    """A grid of key caps (bevelled) over a rectangle (x = depth rows, z = columns)."""
    out = []
    kx = (xb - xa - gap * (rows + 1)) / rows
    kz = (zb - za - gap * (cols + 1)) / cols
    for r in range(rows):
        for c in range(cols):
            if r == rows - 1 and 3 < c < cols - 3:      # space bar row: one long key in the middle
                if c != 4:
                    continue
                z_a, z_b = za + gap + c * (kz + gap), za + gap + (cols - 3) * (kz + gap) - gap
            else:
                z_a = za + gap + c * (kz + gap)
                z_b = z_a + kz
            x_a = xb - gap - (r + 1) * kx - r * gap
            out.append(cube(f'{name}{r}_{c}', x_a, x_a + kx, z_a, z_b, y, y + h, mat, min(.0015, kx / 5), 1,
                            R=R, pivot=pivot, uvs=0))
    return out


def desk(ctx, M):
    x0, x1, z0, z1 = 4.606, 5.197, 10.833, 12.106
    H = .75
    D, T = M['desk'], M['desk_top']
    pz0, pz1 = z0 + .01, z0 + .44                     # drawer pedestal (north end, by the door)
    fx = x0 + .03                                     # pedestal front (faces the room, -x)
    F = FLOOR
    p = [cube('d_top', x0 + .004, x1 - .004, z0 + .004, z1 - .004, H - .028, H, T, .005, 3),
         cube('d_ped_s0', fx, x1 - .01, pz0, pz0 + .018, F, H - .028, D, .003),
         cube('d_ped_s1', fx, x1 - .01, pz1 - .018, pz1, F, H - .028, D, .003),
         cube('d_ped_back', x1 - .028, x1 - .01, pz0 + .018, pz1 - .018, F, H - .028, D, .003),
         cube('d_ped_bot', fx + .005, x1 - .028, pz0 + .018, pz1 - .018, F, .26, D, .003),
         cube('d_ped_rail', fx, fx + .018, pz0 + .018, pz1 - .018, .485, .495, D, .002),
         cube('d_leg', fx, x1 - .01, z1 - .03, z1 - .012, F, H - .028, D, .003),
         cube('d_modesty', x1 - .03, x1 - .012, pz1, z1 - .03, .32, H - .028, D, .003)]
    body = join('gaming__gamingDesk', p)
    ctx.furniture(body, 'gamingDesk')
    for k, (ya, yb) in enumerate(((.497, .717), (.268, .482))):
        za, zb = pz0 + .021, pz1 - .021
        dr = [cube(f'dd{k}_front', fx - .019, fx - .001, pz0 + .003, pz1 - .003, ya, yb, D, .004),
              cube(f'dd{k}_s0', fx - .001, x1 - .04, za, za + .012, ya + .02, yb - .04, D, .002),
              cube(f'dd{k}_s1', fx - .001, x1 - .04, zb - .012, zb, ya + .02, yb - .04, D, .002),
              cube(f'dd{k}_back', x1 - .052, x1 - .04, za + .012, zb - .012, ya + .02, yb - .04, D, .002),
              cube(f'dd{k}_bot', fx - .001, x1 - .052, za + .012, zb - .012, ya + .02, ya + .028, D, .001)]
        hy = (ya + yb) / 2 + .03
        hz = (pz0 + pz1) / 2
        arc = [(fx - .019 - .022 * math.sin(math.pi * i / 8), hz - .055 + .11 * i / 8, hy) for i in range(9)]
        dr.append(sweep(f'dd{k}_handle', arc, .0045, M['chrome'], 8))
        for sgn in (-1, 1):
            dr.append(cyl(f'dd{k}_rose{sgn}', fx - .02, hz + sgn * .055, hy - .007, hy + .007, .007, M['chrome'],
                          10, R=Ry(90), pivot=(fx - .02, hz + sgn * .055, hy)))
        opening(body, f'drawer_{"top" if k == 0 else "middle"}', dr, (fx - .009, hz, (ya + yb) / 2), 'drawer', 'x',
                -.32)

    # ---- on the desk: monitor, laptop, keyboard, mouse, headphones, bottle (decor inside the footprint)
    mz = 11.58
    Hd = H + REST
    mon = [lathe('m_base', [(0, 0), (.11, 0), (.115, .004), (.11, .01), (.03, .014), (0, .014)], 5.075, mz,
                 M['plastic_black'], 28, y=Hd, caps=False)]
    for v in mon[0].data.vertices:   # oval base
        v.co.x = 5.075 + (v.co.x - 5.075) * .7
    world_uv(mon[0])
    mon += [cube('m_neck', 5.075, 5.105, mz - .03, mz + .03, H + .01, H + .30, M['plastic_black'], .008,
                 R=Ry(8), pivot=(5.09, mz, H)),
            cube('m_back', 5.03, 5.075, mz - .13, mz + .13, H + .2, H + .42, M['plastic_black'], .018, 3),
            cube('m_panel', 5.008, 5.03, mz - .315, mz + .315, H + .14, H + .52, M['plastic_black'], .005),
            cube('m_screen', 5.0055, 5.009, mz - .305, mz + .305, H + .158, H + .512, M['screen'], .0, 1),
            cube('m_led', 5.006, 5.008, mz - .01, mz + .01, H + .145, H + .149, M['fig_white'], 0, 1)]
    lz0, lz1 = 10.93, 11.29
    piv = (4.945, (lz0 + lz1) / 2, Hd + .016)
    # deck plate and touchpad 2.5 mm proud of the base, keys 0.3 mm above the deck, screen 2.5 mm off the lid
    lap = [cube('l_base', 4.70, 4.95, lz0, lz1, Hd, Hd + .017, M['laptop'], .006, 3),
           cube('l_deck', 4.80, 4.935, lz0 + .025, lz1 - .025, Hd + .016, Hd + .0195, M['plastic_grey'], 0, 1),
           cube('l_pad', 4.715, 4.785, (lz0 + lz1) / 2 - .05, (lz0 + lz1) / 2 + .05, Hd + .016, Hd + .0195,
                M['plastic_grey'], 0, 1),
           cube('l_lid', 4.94, 4.95, lz0, lz1, Hd + .012, Hd + .25, M['laptop'], .004, 2, R=Ry(14), pivot=piv),
           cube('l_scr', 4.9375, 4.9395, lz0 + .012, lz1 - .012, Hd + .03, Hd + .238, M['screen'], .0, 1, R=Ry(14),
                pivot=piv)]
    lap += keys('l_key', 4.805, 4.93, lz0 + .03, lz1 - .03, Hd + .0198, 5, 13, M['plastic_black'], h=.002, gap=.003)
    kb = [cube('k_board', 4.70, 4.85, 11.34, 11.80, Hd, H + .02, M['plastic_black'], .005, 3)]
    kb += keys('k_key', 4.707, 4.843, 11.347, 11.793, H + .016, 5, 16, M['plastic_grey'], h=.009)
    pad_top = Hd + .003
    mouse = cushion('k_mouse', (4.79, 11.91, pad_top + .018), .064, .11, .036, M['plastic_black'], R=Rx(90),
                    cuts=3, pinch=.0)
    for v in mouse.data.vertices:   # flat underside resting on the mouse pad
        if v.co.z < pad_top + REST:
            v.co.z = pad_top + REST
    kb.append(mouse)
    kb.append(cube('k_pad', 4.71, 4.885, 11.82, 12.05, Hd, pad_top, M['plastic_grey'], .001, 1))
    # headphones lying flat behind the keyboard, beside the mouse pad: headband arc + ear cups
    hx, hz = 5.03, 11.97
    band = [(hx + .085 * math.cos(math.pi * i / 12), hz + .09 * math.sin(math.pi * i / 12) - .045, H + .025
             + .01 * math.sin(math.pi * i / 12)) for i in range(13)]
    hp = [sweep('hp_band', band, .009, M['plastic_black'], 8)]
    for k, sx in enumerate((hx + .085, hx - .085)):
        hp += [lathe(f'hp_cup{k}', [(0, 0), (.045, 0), (.048, .006), (.046, .03), (.03, .034), (0, .034)],
                     sx, hz - .045, M['plastic_black'], 20, y=Hd, caps=False),
               lathe(f'hp_pad{k}', [(0, 0), (.04, 0), (.042, .01), (.03, .016), (0, .016)], sx, hz - .045,
                     M['leather_black'], 20, y=Hd + .034, caps=False)]
    bottle = [lathe('k_bottle', [(0, 0), (.036, 0), (.038, .005), (.038, .17), (.036, .175), (0, .175)], 4.66,
                    11.32, M['bottle'], 20, y=Hd, caps=False),
              lathe('k_cap', [(0, 0), (.039, 0), (.039, .03), (.025, .045), (0, .045)], 4.66, 11.32,
                    M['plastic_black'], 20, y=Hd + .175, caps=False)]
    decor('monitor', mon)
    decor('laptop', lap)
    decor('keyboard', kb + bottle)
    decor('headphones', hp)
    # Under the desk: yellow gym bag and a waste bin (inside the desk footprint)
    bag = cushion('bag', (4.86, 11.83, .13), .34, .26, .22, M['yellow'], R=Rz(80), cuts=5, pinch=.12, uvs=2)
    for v in bag.data.vertices:
        if v.co.z < FLOOR:
            v.co.z = FLOOR
    world_uv(bag, 2)
    cords = [sweep('bag_cord0', [(4.76, 11.72, .2), (4.72, 11.75, .1), (4.68, 11.8, .005)], .004, M['plastic_black'],
                   6),
             sweep('bag_cord1', [(4.78, 11.95, .2), (4.70, 11.97, .1), (4.66, 12.0, .005)], .004, M['plastic_black'],
                   6)]
    decor('bag', [bag] + cords)
    decor('bin', [lathe('bin', [(0, 0), (.115, 0), (.12, .004), (.135, .3), (.13, .302), (.112, .01), (0, .01)],
                        4.95, 11.43, M['bin'], 24, y=FLOOR, caps=False)])   # clear of the pedestal side


# ================================================================ racing chair

def chair(ctx, M):
    cx, cz = 4.189, 11.447          # faces the desk (+x)
    B, Wt, P = M['leather_black'], M['leather_white'], M['plastic_black']
    p = [lathe('c_hub', [(0, 0), (.04, 0), (.045, .02), (.035, .05), (0, .05)], cx, cz, P, 16, y=.07, caps=False),
         lathe('c_gas', [(0, 0), (.032, 0), (.03, .12), (.024, .13), (.022, .30), (0, .30)], cx, cz, P, 16, y=.10,
               caps=False),
         cube('c_mech', cx - .1, cx + .08, cz - .1, cz + .1, .38, .425, P, .008),
         cube('c_lever', cx + .05, cx + .07, cz + .1, cz + .2, .39, .4, P, .004)]
    for k in range(5):
        a = k * 72 + 18
        R = Rz(-a)
        rings = []
        for t, (r, hh, w) in enumerate(((.03, .1, .022), (.12, .095, .018), (.2, .082, .015), (.215, .078, .015))):
            ring = [(r, -w, -.012), (r, w, -.012), (r, w * .8, .016), (r, -w * .8, .016)]
            pts = []
            for (rr, ww, dy) in ring:
                v = R @ Vector((rr, -ww, 0))
                pts.append((cx + v.x, cz - v.y, hh + dy))
            rings.append(pts)
        p.append(loft(f'c_spoke{k}', rings, P, subd=1))
        ex, ez = cx + .215 * math.cos(math.radians(a)), cz + .215 * math.sin(math.radians(a))
        p.append(cube(f'c_hood{k}', ex - .02, ex + .02, ez - .03, ez + .03, .03, .06, P, .01, 3, R=Rz(-a),
                      pivot=(ex, ez, .045)))
        for w_ in (-1, 1):
            off = Rz(-a) @ Vector((0, .018 * w_, 0))
            p.append(lathe(f'c_wheel{k}{w_}', [(0, -.007), (.02, -.007), (.025, -.003), (.025, .003), (.02, .007),
                                                (0, .007)], ex + off.x, ez - off.y, P, 14,
                           R=Rz(-a) @ Rx(90), pivot=(ex + off.x, ez - off.y, .025 + FLOOR), y=.025 + FLOOR,
                           caps=False))
    # Bucket seat: lofted cross-sections (front-back), bolsters in white
    prof = [(-.20, .43), (-.21, .47), (-.215, .535), (-.20, .57), (-.175, .565), (-.155, .52), (-.12, .505),
            (0, .50), (.12, .505), (.155, .52), (.175, .565), (.20, .57), (.215, .535), (.21, .47), (.20, .43),
            (0, .425)]
    stations = [(4.045, .8, 0), (4.06, .97, 0), (4.16, 1, 0), (4.30, 1, -.004), (4.40, .98, -.014),
                (4.425, .85, -.02)]
    rings = []
    for x, sc, dy in stations:
        rings.append([(x, cz + zz * sc, .49 + (yy - .49) * sc + dy) for zz, yy in prof])
    white = {1, 2, 3, 11, 12, 13}
    seat = loft('c_seat', rings, [B, Wt], face_mat=lambda j: 1 if j in white else 0, subd=2)
    p.append(seat)
    # Backrest: lofted top-view rings up the height, wings forward, tilted back 8°
    t = .075
    levels = [(.47, .18, .03), (.52, .2, .04), (.60, .195, .05), (.68, .205, .06), (.76, .235, .075),
              (.84, .245, .07), (.88, .205, .03), (.91, .15, .0), (.97, .148, .0), (1.02, .14, .0), (1.045, .1, .0)]
    bxb = 3.995
    rings = []
    for y, hw, wd in levels:
        ring = [(0, -.6), (0, .6), (.005, .92), (.03, 1), (None, .96), (None, .86), (.01, .72), (0, .5), (0, 0),
                (0, -.5), (.01, -.72), (None, -.86), (None, -.96), (.03, -1), (.005, -.92)]
        pts = []
        for i, (dx, dzf) in enumerate(ring):
            if dx is None:
                dx = t + wd + (.005 if abs(dzf) < .9 else 0)
            elif i in (6, 7, 8, 9, 10):
                dx = t + dx
            pts.append((bxb + dx, cz + dzf * hw, y))
        rings.append(pts)
    back = loft('c_back', rings, [B, Wt], face_mat=lambda j: 1 if j in {3, 4, 5, 10, 11, 12} else 0, subd=2)
    R, piv = Ry(-8), Vector(bl(bxb, cz, .47))
    for v in back.data.vertices:
        v.co = piv + R @ (v.co - piv)
    world_uv(back)
    p.append(back)
    # headrest cut-outs (the racing look): two dark ovals on the front of the head part
    for s in (-1, 1):
        ho = cushion(f'c_slot{s}', (bxb + t + .004, cz + s * .085, .93), .03, .07, .012, P, R=Rz(90), cuts=2,
                     pinch=0, subd=1)
        for v in ho.data.vertices:
            v.co = piv + R @ (v.co - piv)
        p.append(ho)
    # lumbar and neck cushions
    for nm, yy, w, h in (('lumbar', .62, .26, .12), ('neck', .96, .2, .09)):
        cu = cushion(f'c_{nm}', (bxb + t + .035, cz, yy), w, h, .07, B, R=Rz(90), cuts=4)
        for v in cu.data.vertices:
            v.co = piv + R @ (v.co - piv)
        world_uv(cu)
        p.append(cu)
    # Armrests: post from under the seat, soft pad
    for s in (-1, 1):
        z = cz + s * .235
        p += [cube(f'c_brk{s}', 4.12, 4.24, z - .012 * s - .012, z - .012 * s + .012, .385, .41, P, .005),
              cube(f'c_arm{s}', 4.165, 4.215, z - .018, z + .018, .40, .655, P, .01, 3),
              cube(f'c_pad{s}', 4.09, 4.36, z - .032, z + .032, .655, .69, P, .014, 3)]
    ob = join('gaming__gamingChair', p)
    ctx.furniture(ob, 'gamingChair')


# ================================================================ decor and lights

def curtains(M):
    rod_y = 2.42
    rod = [sweep('rod', [(1.915, 9.22, rod_y), (1.915, 11.96, rod_y)], .01, M['metal_dark'], 12),
           lathe('rod_end0', [(0, 0), (.012, 0), (.018, .012), (.012, .03), (0, .034)], 1.915, 9.22, M['metal_dark'],
                 12, R=Rx(-90), pivot=(1.915, 9.22, rod_y), y=rod_y, caps=False),
           lathe('rod_end1', [(0, 0), (.012, 0), (.018, .012), (.012, .03), (0, .034)], 1.915, 11.96,
                 M['metal_dark'], 12, R=Rx(90), pivot=(1.915, 11.96, rod_y), y=rod_y, caps=False)]
    for k, z in enumerate((9.26, 11.92)):
        rod += [cube(f'rod_bracket{k}', WEST + .01, 1.92, z - .008, z + .008, rod_y - .028, rod_y - .012,
                     M['metal_dark'], .003),
                cyl(f'rod_rose{k}', WEST + .0108, z, rod_y - .04, rod_y, .02, M['metal_dark'], 12,
                    R=Ry(90), pivot=(WEST + .0108, z, rod_y - .02))]
    rings = []
    for (za, zb, n) in ((9.325, 9.585, 7), (11.54, 11.88, 9)):
        for i in range(n):
            z = za + (zb - za) * i / (n - 1)
            rings.append(lathe(f'ring{len(rings)}', [(.013, -.002), (.017, -.002), (.017, .002), (.013, .002), (.013, -.002)],
                               1.915, z, M['metal_dark'], 10, R=Ry(90), pivot=(1.915, z, rod_y), y=rod_y,
                               caps=False))
    decor('curtainRod', rod + rings)

    def panel(za, zb, folds, bottom, seed):
        def fn(u, v):
            z = za + u * (zb - za)
            y = bottom + v * (rod_y - .035 - bottom)
            amp = .028 + .014 * (1 - v)
            x = 1.905 + amp * math.sin(u * folds * 2 * math.pi + seed) + .004 * math.sin(v * 9 + u * 3)
            # straight, weighted hem (A50: the old per-fold height jitter read as a saw-tooth edge)
            if v > .97:  # gathered header under the rings
                x = 1.905 + .018 * math.sin(u * folds * 2 * math.pi + seed)
            return x, z, y
        return fn
    decor('curtainL', grid('curtainL', panel(9.325, 9.585, 3.5, .015, 1.1), 56, 14, M['curtain'], uvs=1.5, subd=1))
    decor('curtainR', grid('curtainR', panel(11.54, 11.88, 4.5, .015, .7), 68, 14, M['curtain'], uvs=1.5, subd=1))


def picture(M):
    x, y = 3.66, 2.17
    w, h, f = .34, .44, .03
    z0 = NORTH
    # frame: mitred moulding with a rounded profile (a loft around the rectangle)
    corners = [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)]
    rings = []
    for (dx, dy, dz) in ((0, 0, 0), (0, 0, .02), (.006, .006, .026), (f - .006, f - .006, .026), (f, f, .018),
                         (f, f, .006)):
        pts = []
        for i, (cx_, cy_) in enumerate(corners):
            sx_ = 1 if i in (0, 3) else -1
            sy_ = 1 if i in (0, 1) else -1
            pts.append((cx_ + sx_ * dx, z0 + dz, cy_ + sy_ * dy))
        rings.append(pts)
    # rings run outer->inner; loft across them (each ring is a closed rectangle)
    p = [loft('pf_frame', rings, M['frame'], cap=False)]
    a, b, c, d = x - w / 2 + f, x + w / 2 - f, y - h / 2 + f, y + h / 2 - f
    p.append(cube('pf_glass', a, b, z0 + .015, z0 + .017, c, d, M['glass_clear'], 0, 1))
    zp = z0 + .008
    me = bpy.data.meshes.new('pf_print')
    me.from_pydata([bl(a, zp, c), bl(b, zp, c), bl(b, zp, d), bl(a, zp, d)], [], [(0, 1, 2, 3)])
    me.update()
    uv = me.uv_layers.new(name='UVMap')
    for li, t in zip(me.polygons[0].loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[li].uv = t
    me.materials.append(M['print'])
    p.append(_link('pf_print', me))
    p.append(cube('pf_back', a - .01, b + .01, z0 + .001, z0 + .005, c - .01, d + .01, M['cardboard'], .001, 1))
    decor('portrait', p)


def lamp(ctx, M):
    """Three-spot ceiling fixture on a curved chrome bar with striped frosted glass shades."""
    H = WALL_HEIGHT
    cx, cz = 3.52, 10.42
    p = [lathe('lp_plate', [(0, 0), (.06, 0), (.065, .012), (.05, .025), (0, .025)], cx, cz, M['chrome'], 24,
               R=Rx(180), pivot=(cx, cz, H - .0133), y=H - .0258, caps=False),   # 0.8 mm below the ceiling
         cyl('lp_stem', cx, cz, H - .1, H - .025, .008, M['chrome'], 10)]
    yb = H - .1

    def bar(t):
        return (cx - .32 + .64 * t, cz - .08 * math.cos(math.pi * t) + .03 * math.sin(2 * math.pi * t),
                yb - .02 * math.sin(math.pi * t))
    p.append(sweep('lp_bar', [bar(i / 16) for i in range(17)], .008, M['chrome'], 10))
    for k, tt in enumerate((.06, .5, .94)):
        sx, sz, top = bar(tt)
        p += [cyl(f'lp_arm{k}', sx, sz, top - .05, top, .006, M['chrome'], 8),
              lathe(f'lp_cap{k}', [(0, 0), (.035, 0), (.04, .006), (.036, .02), (.02, .03), (.008, .035),
                                   (0, .035)], sx, sz, M['chrome'], 20, y=top - .085, caps=False),
              lathe(f'lp_glass{k}', [(.036, 0), (.041, 0), (.041, .13), (.036, .13), (.036, 0)], sx, sz,
                    M['glass_frosted'], 24, y=top - .215, caps=False)]
        for j in range(3):  # dark stripes on the glass
            yy = top - .11 - j * .032
            p.append(lathe(f'lp_ring{k}{j}', [(.043, 0), (.043, .007)], sx, sz, M['metal_dark'], 24, y=yy,
                           caps=False))
        data = bpy.data.lights.new(f'{ROOM}__light__{k}', 'POINT')
        data.energy = 22
        data.color = (1.0, .88, .74)
        data.shadow_soft_size = .03
        lo = bpy.data.objects.new(data.name, data)
        lo.location = bl(sx, sz, top - .15)
        lo['room'] = ROOM
        COL.objects.link(lo)
    decor('ceilingLamp', p)
    ctx.ceiling_light = False


def floor_things(M):
    """Rug, and green slides by the bed: flat decor (≤ 3 cm)."""
    decor('rug', [cube('rug', 2.05, 2.98, 9.75, 11.08, FLOOR, .012, M['rug'], .005, 2, uvs=1.5)])
    sl = []
    for k, (x, z, yaw) in enumerate(((3.45, 11.02, 12), (3.6, 10.98, -8))):
        R = Rz(yaw)
        sole = cube(f'sl_sole{k}', x - .05, x + .05, z - .135, z + .135, FLOOR, .014, M['slide'], .006, 3)
        c0 = Vector(bl(x, z, 0))
        for v in sole.data.vertices:   # foot shape: narrower heel, then turn by yaw
            d = v.co - c0
            f = .78 + .22 * min(1, max(0, (-d.y + .135) / .2))
            v.co = c0 + R @ Vector((d.x * f, d.y, d.z))
        world_uv(sole)
        sl.append(sole)
        strap = []
        for i in range(9):
            a = math.pi * i / 8
            v = R @ Vector((-.05 * math.cos(a), .0, 0))
            strap.append((x + v.x, z - v.y, .012 + .011 * math.sin(a)))
        for j, off in enumerate((-.04, -.01, .02)):
            o = R @ Vector((0, off, 0))
            sl.append(sweep(f'sl_strap{k}{j}', [(px + o.x, pz - o.y, py) for px, pz, py in strap], .005,
                            M['slide'], 6))
    decor('slides', sl)


def build(ctx):
    global COL
    COL = ctx.col
    M = materials()
    wardrobe(ctx, M)
    bookcase(ctx, M)
    bed(ctx, M)
    desk(ctx, M)
    chair(ctx, M)
    curtains(M)
    picture(M)
    lamp(ctx, M)
    floor_things(M)
