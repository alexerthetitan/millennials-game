"""Shared helpers for the apartment's Blender scripts (owned by the main session; rooms import, never edit).

Coordinates: the game uses plan metres x (right), z (down the plan), y (up). Blender is Z-up, so a game point
(x, y, z) is Blender (x, -z, y). The glTF exporter's +Y-up conversion maps it back to the game's (x, y, z).
"""
import json, math, os
import bpy, bmesh

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(TOOLS, 'textures', 'cache')
LAYOUT = json.load(open(os.path.join(TOOLS, 'layout', 'apartment.json')))
WALL_HEIGHT = LAYOUT['WALL_HEIGHT']


def unwiden(x):
    """A game x (metres, after apartment.ts WIDEN) back to the plan as measured: the space this scene is built in
    (the game stretches the loaded model, model.ts widenModel). The same as apartment.ts unwiden()."""
    plan, w = LAYOUT['PLAN'], LAYOUT['WIDEN']
    px = x * plan['pxPerMetre'] + plan['origin']['x']
    end = w['to'] + w['by']
    if px <= w['from']:
        pass
    elif px >= end:
        px -= w['by']
    else:
        px = w['from'] + (px - w['from']) * (w['to'] - w['from']) / (end - w['from'])
    return (px - plan['origin']['x']) / plan['pxPerMetre']


def bl(x, z, y=0.0):
    """Game (x, z) plan metres + height y → Blender coordinates."""
    return (x, -z, y)


def room_at(x, z):
    for room in LAYOUT['rooms']:
        for r in room['areas']:
            if r['x'] <= x < r['x'] + r['w'] and r['z'] <= z < r['z'] + r['d']:
                return room['id']
    return 'hall'


def piece(fid):
    return next(f for f in LAYOUT['furniture'] if f['id'] == fid)


def collection(name, parent=None):
    col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if col.name not in (parent or bpy.context.scene.collection).children:
        (parent or bpy.context.scene.collection).children.link(col)
    return col


# ---------- materials ----------

def _image(path, colour):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    return img


def texture_files(asset, res='2k'):
    folder = os.path.join(CACHE, asset)
    files = {}
    for kind in ('diff', 'nor_gl', 'rough'):
        for ext in ('jpg', 'png'):
            path = os.path.join(folder, f'{asset}_{kind}_{res}.{ext}')
            if os.path.exists(path):
                files[kind] = path
    if 'diff' not in files:
        raise FileNotFoundError(f'{asset}: run python3 tools/textures/fetch.py <list.json> first ({folder})')
    return files


def tinted(asset, rgb, res='2k', contrast=.35):
    """A copy of the asset's diffuse map recoloured so its average equals rgb (0-1, sRGB) while keeping the
    texture's own variation; cached next to it. glTF cannot export a multiply node, so the colour is baked in."""
    import numpy as np
    src = texture_files(asset, res)['diff']
    tag = ''.join(f'{int(round(c * 255)):02x}' for c in rgb) + f'_{int(contrast * 100)}'
    out = os.path.join(CACHE, asset, f'{asset}_diff_{res}_paint_{tag}.png')
    if not os.path.exists(out):
        img = bpy.data.images.load(src)
        w, h = img.size
        px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
        lum = px[:, :, :3].mean(axis=2, keepdims=True)
        detail = 1 + (lum / max(1e-4, float(lum.mean())) - 1) * contrast   # 1.0 on average
        target = np.array(rgb, dtype=np.float32)  # byte images hold sRGB values
        px[:, :, :3] = np.clip(detail * target, 0, 1)
        new = bpy.data.images.new(f'tint_{asset}_{tag}', w, h)
        new.pixels[:] = px.ravel()
        tmp = f'{out}.{os.getpid()}.png'           # rooms build in parallel: write, then rename
        new.filepath_raw = tmp
        new.file_format = 'PNG'
        new.save()
        os.replace(tmp, out)
        bpy.data.images.remove(img)
        bpy.data.images.remove(new)
    return out


DETAIL_KINDS = ('plastic_matte', 'plastic_gloss', 'painted', 'ceramic', 'metal_brushed', 'rubber', 'paper', 'cardboard',
                'fabric', 'leather', 'glass')
DETAIL_TILE = .5  # metres per tile of a detail set (tools/textures/detail.py)


def detail_files(kind):
    """tools/textures/own/detail/<kind>_{diff,nor_gl,rough}.png, generated on first use."""
    assert kind in DETAIL_KINDS, f'unknown detail kind {kind!r}: one of {DETAIL_KINDS}'
    folder = os.path.join(TOOLS, 'textures', 'own', 'detail')
    files = {m: os.path.join(folder, f'{kind}_{m}.png') for m in ('diff', 'nor_gl', 'rough')}
    if not all(os.path.exists(f) for f in files.values()):
        import runpy
        runpy.run_path(os.path.join(TOOLS, 'textures', 'detail.py'))
    return files


def pbr(name, asset=None, tint=None, contrast=.35, roughness=None, metallic=0.0, normal_strength=1.0, res='2k', colour=None,
        alpha=None, emission=None, kind=None):
    """Principled BSDF material the glTF exporter understands. Either a Poly Haven asset (optionally tinted)
    or a flat colour. UVs are expected in metres (see world_uv), so textures show at their real size.
    kind (M-021): a flat colour gets a shared detail set (tools/textures/detail.py): near-white albedo × colour
    (exported as baseColorFactor), the kind's roughness map and normal map. `roughness` then is ignored: the kind
    carries it (plastic_matte .62, plastic_gloss .28, painted .55, ceramic .10, metal_brushed .34 — use metallic=1 —,
    rubber .85, paper .82, cardboard .88, fabric .90, leather .50, glass .05)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Metallic'].default_value = metallic
    if asset:
        files = texture_files(asset, res)
        diff = tinted(asset, tint, res, contrast) if tint else files['diff']
        tex = nodes.new('ShaderNodeTexImage'); tex.image = _image(diff, True)
        links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        if 'rough' in files and roughness is None:
            r = nodes.new('ShaderNodeTexImage'); r.image = _image(files['rough'], False)
            links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
        else:
            bsdf.inputs['Roughness'].default_value = .6 if roughness is None else roughness
        if 'nor_gl' in files and normal_strength > 0:
            n = nodes.new('ShaderNodeTexImage'); n.image = _image(files['nor_gl'], False)
            nm = nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength
            links.new(n.outputs['Color'], nm.inputs['Color'])
            links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    elif kind:
        files = detail_files(kind)
        c = colour or (.8, .8, .8)
        uv = nodes.new('ShaderNodeTexCoord')
        mapping = nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value = (1 / DETAIL_TILE, 1 / DETAIL_TILE, 1)
        links.new(uv.outputs['UV'], mapping.inputs['Vector'])
        tex = nodes.new('ShaderNodeTexImage'); tex.image = _image(files['diff'], True)
        mix = nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs[7].default_value = (*srgb_to_linear(c), 1)
        links.new(tex.outputs['Color'], mix.inputs[6])
        links.new(mix.outputs[2], bsdf.inputs['Base Color'])
        r = nodes.new('ShaderNodeTexImage'); r.image = _image(files['rough'], False)
        links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
        n = nodes.new('ShaderNodeTexImage'); n.image = _image(files['nor_gl'], False)
        nm = nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength
        links.new(n.outputs['Color'], nm.inputs['Color'])
        links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
        for t in (tex, r, n):
            links.new(mapping.outputs['Vector'], t.inputs['Vector'])
        mat['pbr_kind'] = kind
    else:
        c = colour or (.8, .8, .8)
        bsdf.inputs['Base Color'].default_value = (*srgb_to_linear(c), 1)
        bsdf.inputs['Roughness'].default_value = .5 if roughness is None else roughness
    if alpha is not None:
        bsdf.inputs['Alpha'].default_value = alpha
        mat.surface_render_method = 'BLENDED'
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*srgb_to_linear(emission[0]), 1)
        bsdf.inputs['Emission Strength'].default_value = emission[1]
    return mat


def srgb_to_linear(c):
    return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c)


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


# ---------- geometry ----------

def mesh_object(name, col, verts, faces, mats=None, face_mats=None, uv_scale=1.0):
    """Object from Blender-space verts and faces, with world-metre box-projected UVs."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    for m in mats or []:
        me.materials.append(m)
    if face_mats:
        for poly, idx in zip(me.polygons, face_mats):
            poly.material_index = idx
    world_uv(ob, uv_scale)
    return ob


def world_uv(ob, scale=1.0):
    """Box projection in world metres: 1 UV unit = 1/scale metres. Call after placing the object."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers[0].data
    mw = ob.matrix_world
    for poly in me.polygons:
        n = (mw.to_3x3() @ poly.normal).normalized()
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            p = mw @ me.vertices[me.loops[li].vertex_index].co
            u, v = [(p[1], p[2]), (p[0], p[2]), (p[0], p[1])][ax]
            if ax == 0 and n[0] < 0: u = -u
            if ax == 1 and n[1] > 0: u = -u
            uv[li].uv = (u * scale, v * scale)


def box(name, col, x, z, w, d, y0, h, mat, uv_scale=1.0):
    """Axis-aligned box over the plan rect (x..x+w, z..z+d), from height y0 to y0+h."""
    X0, X1, Y0, Y1 = x, x + w, -(z + d), -z
    Z0, Z1 = y0, y0 + h
    verts = [(X0, Y0, Z0), (X1, Y0, Z0), (X1, Y1, Z0), (X0, Y1, Z0), (X0, Y0, Z1), (X1, Y0, Z1), (X1, Y1, Z1), (X0, Y1, Z1)]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh_object(name, col, verts, faces, [mat] if mat else None, uv_scale=uv_scale)


def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons) if ob.type == 'MESH' else 0


class Context:
    """What a room's build(ctx) gets. Put every object in ctx.col; name furniture objects
    '<room>__<furnitureId>' (custom property furniture=<id>) and decor '<room>__decor__<name>'."""

    def __init__(self, room, col):
        self.room = room
        self.col = col
        self.layout = LAYOUT
        self.here = os.path.join(TOOLS, 'rooms', room)
        self.pieces = [f for f in LAYOUT['furniture'] if room_at(f['box']['x'] + f['box']['w'] / 2, f['box']['z'] + f['box']['d'] / 2) == room]
        self.ceiling_light = True   # set False when the room adds its own light objects

    def furniture(self, ob, fid):
        ob.name = f'{self.room}__{fid}'
        ob['furniture'] = fid
        return ob


# ---------- generated textures (shell) ----------
OWN = os.path.join(TOOLS, 'textures', 'own')


def save_png(path, px):
    """px: (h, w, 3) float 0-1 sRGB, row 0 at the bottom (Blender order). Written atomically."""
    import numpy as np
    h, w = px.shape[:2]
    px = np.concatenate([px, np.ones((h, w, 1), np.float32)], axis=2)
    img = bpy.data.images.new(os.path.basename(path), w, h)
    img.pixels[:] = px.astype(np.float32).ravel()
    tmp = f'{path}.{os.getpid()}.png'
    img.filepath_raw = tmp
    img.file_format = 'PNG'
    img.save()
    os.replace(tmp, path)
    bpy.data.images.remove(img)


def marble_tiles(name, cols=4, rows=3, base=(.935, .935, .94), vein=(.60, .61, .64), grout=(.80, .80, .81),
                 size=1024, seed=7):
    """Tileable 1 m x 1 m marble-look tiles (cols x rows per metre) with diagonal veins. Periodic noise only,
    so it repeats without seams. Adapted from the bath room agent's generator (tools/rooms/bath/build.py)."""
    import numpy as np
    os.makedirs(OWN, exist_ok=True)
    path = os.path.join(OWN, f'{name}.png')
    if os.path.exists(path) and os.path.exists(path.replace('.png', '_rough.png')):
        return path
    rng = np.random.default_rng(seed)
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    f = np.zeros_like(u)
    for _ in range(40):
        n, m = rng.integers(-14, 15, 2)
        f += rng.uniform(.2, 1) * np.sin(2 * np.pi * (n * u + m * v) + rng.uniform(0, 6.3)) / (1 + abs(n) + abs(m)) ** 1.1
    tile = (np.floor(u * cols) + 7 * np.floor(v * rows)) * 1.7
    ph1 = 2 * np.pi * (3 * u + 2 * v) + 1.6 * f + tile
    ph2 = 2 * np.pi * (4 * u + 1 * v) + 2.2 * f + tile * .6
    veins = np.exp(-np.sin(ph1) ** 2 / .02) * .45 + np.exp(-np.sin(ph2) ** 2 / .004) * .35
    cloud = .5 + .5 * np.sin(2 * np.pi * (u + 2 * v) + 1.5 * f)
    k = np.clip(veins * (.35 + .65 * cloud) + .10 * cloud, 0, 1)[..., None]
    px = np.array(base) * (1 - k) + np.array(vein) * k
    line = 1.2 * size / 512
    gu = np.abs((u * cols) - np.round(u * cols)) * size / cols
    gv = np.abs((v * rows) - np.round(v * rows)) * size / rows
    g = ((gu < line) | (gv < line))[..., None]
    px = np.where(g, np.array(grout), px)
    save_png(path, np.clip(px, 0, 1).astype(np.float32))
    # M-021: recessed grout (normal map from a softened grout mask) and rough grout / glazed tile.
    d = np.minimum(gu, gv) / line                       # distance to the grout line in line widths
    height = np.clip(d - .3, 0, 1.4) / 1.4              # 0 in the grout, 1 on the tile face
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 1.5
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 1.5
    nrm = np.stack([-gx, -gy, np.ones_like(height)], -1)  # rows bottom-up: OpenGL needs -dh/dv
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    save_png(path.replace('.png', '_nor_gl.png'), (nrm * .5 + .5).astype(np.float32))
    rough = np.where(g[..., 0], .8, .12 + .05 * k[..., 0])
    save_png(path.replace('.png', '_rough.png'), np.repeat(rough[..., None], 3, -1).astype(np.float32))
    return path


def image_material(name, path, roughness=.2):
    """Principled material with one generated colour image (UVs in metres)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    tex = nodes.new('ShaderNodeTexImage'); tex.image = _image(path, True)
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    # M-021: generated tiles come with grout normal and roughness maps (marble_tiles writes them next to it).
    nor, rough = path.replace('.png', '_nor_gl.png'), path.replace('.png', '_rough.png')
    if os.path.exists(rough):
        r = nodes.new('ShaderNodeTexImage'); r.image = _image(rough, False)
        links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
        mat['pbr_kind'] = 'ceramic'  # glazed tile: the loader's glossiness test reads the kind (factor is 1 now)
    if os.path.exists(nor):
        n = nodes.new('ShaderNodeTexImage'); n.image = _image(nor, False)
        nm = nodes.new('ShaderNodeNormalMap')
        links.new(n.outputs['Color'], nm.inputs['Color'])
        links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


# ---------- CC0 models ----------
MODELS = os.path.join(CACHE, 'models')


def import_model(asset, col, name, res='1k'):
    """Import a Poly Haven glTF (fetched by tools/models/fetch.py) into col and join it into one object named
    `name`, origin at the bottom centre of its bounds. Returns the object; place and scale it yourself
    (fit_to does both). Materials stay as imported (Principled + image textures)."""
    import glob
    from mathutils import Vector
    files = glob.glob(os.path.join(MODELS, asset, res, '*.gltf'))
    if not files:
        raise FileNotFoundError(f'{asset}: run python3 tools/models/fetch.py <room>/models.json first')
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=files[0])
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    # Bake parent transforms into the meshes, then join.
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    keep = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active or keep
    alive = {o.as_pointer() for o in bpy.data.objects}
    for o in new:
        try:
            if o.as_pointer() in alive and o != ob and o.type != 'MESH':
                bpy.data.objects.remove(o)
        except ReferenceError:
            pass  # joined away
    ob.name = name
    ws = [ob.matrix_world @ v.co for v in ob.data.vertices]
    lo = Vector((min(w.x for w in ws), min(w.y for w in ws), min(w.z for w in ws)))
    hi = Vector((max(w.x for w in ws), max(w.y for w in ws), max(w.z for w in ws)))
    shift = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    ob.data.transform(__import__('mathutils').Matrix.Translation(-shift))
    ob.location = (0, 0, 0)
    return ob


def fit_to(ob, x, z, w, d, y0=0.0, h=None, yaw_deg=0.0, uniform=True):
    """Rotate ob about its up axis by yaw_deg, then scale and move it so its plan bounds fill the game rect
    (x, z, w, d) and its height is h (if given), standing at y0. uniform=True keeps proportions (fits inside)."""
    import math
    from mathutils import Matrix, Vector
    ob.data.transform(Matrix.Rotation(math.radians(yaw_deg), 4, 'Z'))
    ws = [v.co for v in ob.data.vertices]
    sx = max(w_.x for w_ in ws) - min(w_.x for w_ in ws)
    sy = max(w_.y for w_ in ws) - min(w_.y for w_ in ws)
    sz = max(w_.z for w_ in ws) - min(w_.z for w_ in ws)
    kx, ky = w / max(sx, 1e-6), d / max(sy, 1e-6)
    kz = (h / max(sz, 1e-6)) if h else min(kx, ky)
    if uniform:
        k = min(kx, ky, kz) if h else min(kx, ky)
        kx = ky = kz = k
    ob.data.transform(Matrix.Diagonal(Vector((kx, ky, kz, 1))))
    ws = [v.co for v in ob.data.vertices]
    cx = (max(v.x for v in ws) + min(v.x for v in ws)) / 2
    cy = (max(v.y for v in ws) + min(v.y for v in ws)) / 2
    ob.data.transform(Matrix.Translation(Vector((-cx, -cy, -min(v.z for v in ws)))))
    ob.location = bl(x + w / 2, z + d / 2, y0)
    bpy.context.view_layer.update()
    return ob


# ---------- small modelling kit (bevelled parts in local coordinates) ----------
class Parts:
    """Collect bevelled boxes and cylinders in an object's LOCAL Blender coordinates, then build one mesh.
    mat: index into the material list given to build()."""

    def __init__(self):
        self.bm = bmesh.new()

    def box(self, x0, x1, y0, y1, z0, z1, bevel=.004, segments=2, mat=0):
        from mathutils import Matrix, Vector
        before = set(self.bm.verts)
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=Matrix.LocRotScale(
            Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)), None, Vector((x1 - x0, y1 - y0, z1 - z0))))
        verts = [v for v in self.bm.verts if v not in before]
        edges = list({e for v in verts for e in v.link_edges})
        faces = list({f for v in verts for f in v.link_faces})
        for f in faces:
            f.material_index = mat
        w = min(bevel, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2)
        if w > 1e-4:
            res = bmesh.ops.bevel(self.bm, geom=verts + edges, offset=w, segments=segments, profile=.5,
                                  affect='EDGES', clamp_overlap=True)
            for f in res['faces']:
                f.material_index = mat
        return self

    def cyl(self, centre, radius, length, axis='z', segments=16, mat=0, radius2=None):
        import math
        from mathutils import Matrix, Vector
        rot = {'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Rotation(math.pi / 2, 4, 'X'),
               'z': Matrix.Identity(4)}[axis]
        before = set(self.bm.faces)
        bmesh.ops.create_cone(self.bm, cap_ends=True, segments=segments, radius1=radius,
                              radius2=radius if radius2 is None else radius2, depth=length,
                              matrix=Matrix.Translation(Vector(centre)) @ rot)
        for f in self.bm.faces:
            if f not in before:
                f.material_index = mat
        return self

    def build(self, name, col, mats, matrix=None, uv_scale=1.0):
        me = bpy.data.meshes.new(name)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(name, me)
        col.objects.link(ob)
        for m in mats:
            me.materials.append(m)
        if matrix is not None:
            ob.matrix_world = matrix
        bpy.context.view_layer.update()
        world_uv(ob, uv_scale)
        for p in me.polygons:
            p.use_smooth = False
        return ob
