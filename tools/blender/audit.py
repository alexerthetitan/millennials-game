"""Mesh audit for the baked apartment (M-021 step 1): finds what shows up as artifacts in the game.

blender -b --factory-startup -P tools/blender/audit.py -- [tools/out/apartment.glb] [out.json]

Reports per object (game names): coplanar overlapping faces of two different objects facing the same way (z-fighting
or stacked patches), duplicate coplanar faces inside one object, degenerate faces, shell walls whose lightmap UVs
break into many islands (each island seam shows as a light/dark patch), and faces whose lightmap UV area is zero."""
import bpy, bmesh, json, math, os, sys
import numpy as np
from collections import defaultdict

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
src = argv[0] if argv else os.path.join(os.path.dirname(__file__), '..', 'out', 'apartment.glb')
dst = argv[1] if len(argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'out', 'audit.json')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

LAYOUT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'layout', 'apartment.json')))
def in_wall(x, z):
    if any(w['box']['x'] - 1e-3 <= x <= w['box']['x'] + w['box']['w'] + 1e-3 and
           w['box']['z'] - 1e-3 <= z <= w['box']['z'] + w['box']['d'] + 1e-3 for w in LAYOUT['windows']):
        return False  # the window opening
    return any(r['x'] + 1e-3 < x < r['x'] + r['w'] - 1e-3 and r['z'] + 1e-3 < z < r['z'] + r['d'] - 1e-3 for r in LAYOUT['walls'])
WINDOWS = [w['box'] | {'sill': w['sill'], 'top': w['top']} for w in LAYOUT['windows']]
tris = []  # (object, normal(3), d, centroid(3), 2D bbox on the plane, area)
report = defaultdict(lambda: defaultdict(int))
islands = {}
for ob in bpy.context.scene.objects:
    if ob.type != 'MESH':
        continue
    name = ob.name
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.transform(ob.matrix_world)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    lm = bm.loops.layers.uv.get('UVMap.001') or (bm.loops.layers.uv[1] if len(bm.loops.layers.uv) > 1 else None)
    for f in bm.faces:
        if f.calc_area() < 1e-8:
            report[name]['degenerate'] += 1
            continue
        if lm is not None:
            a, b, c = (l[lm].uv for l in f.loops)
            if abs((b - a).cross(c - a)) < 1e-12:
                report[name]['zero_lightmap_area'] += 1
        n = f.normal.copy()
        if name.startswith('shell__') and ('__walls' in name or '__skirting' in name) and f.calc_area() > 1e-4:
            c = f.calc_center_median()
            gx, gz, gy = c.x, -c.y, c.z  # Blender → game
            if abs(n.z) < .1 and in_wall(gx + n.x * .01, gz - n.y * .01):
                report[name]['faces_into_wall'] += 1
                report.setdefault('_into_wall_at', {}).setdefault(name, []).append([round(gx, 3), round(gz, 3), round(gy, 2), [round(n.x), round(-n.y)]])
            for w in WINDOWS:
                if w['x'] - 1e-3 <= gx <= w['x'] + w['w'] + 1e-3 and w['z'] - 1e-3 <= gz <= w['z'] + w['d'] + 1e-3:
                    if abs(gy - w['sill']) < 1e-3 and n.z < .5: report[name]['sill_reveal_flipped'] += 1
                    if abs(gy - w['top']) < 1e-3 and n.z > -.5: report[name]['head_reveal_flipped'] += 1
        if f.calc_area() > 1e-4:  # only faces big enough to show z-fighting
            p = f.calc_center_median()
            tris.append((name, tuple(n), n.dot(p), [tuple(v.co) for v in f.verts]))
    if name.startswith('shell__') and lm is not None:
        # Lightmap islands: connected components over shared UV1 edges.
        parent = list(range(len(bm.faces)))
        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]; i = parent[i]
            return i
        bm.faces.index_update()
        for e in bm.edges:
            if len(e.link_faces) != 2:
                continue
            f1, f2 = e.link_faces
            l1 = [l for l in f1.loops if l.edge == e][0]
            l2 = [l for l in f2.loops if l.edge == e][0]
            same = ((l1[lm].uv - l2.link_loop_next[lm].uv).length < 1e-5 and (l1.link_loop_next[lm].uv - l2[lm].uv).length < 1e-5)
            if same:
                parent[find(f1.index)] = find(f2.index)
        islands[name] = len({find(i) for i in range(len(bm.faces))})
    bm.free()

# Coplanar overlaps: bucket by quantized plane (normal, distance), then test triangle overlap in 2D.
buckets = defaultdict(list)
for t in tris:
    n = t[1]
    # One shared (rounded) normal for the plane distance: each face's own normal times a position ~8 m from the
    # origin put faces 4 cm apart into one bucket (false positives, M-021 andrei subagent).
    r = (round(n[0], 2), round(n[1], 2), round(n[2], 2))
    l = math.sqrt(sum(c * c for c in r)) or 1
    d = sum(r[i] / l * sum(p[i] for p in t[3]) / len(t[3]) for i in range(3))
    key = r + (math.floor(d / .002),)
    buckets[key].append(t + (d,))

def project(n, pts):
    ax = max(range(3), key=lambda i: abs(n[i]))
    keep = [i for i in range(3) if i != ax]
    return [(p[keep[0]], p[keep[1]]) for p in pts]

def overlap(a, b):
    # Separating-axis test on two 2D triangles, shrunk a little so shared edges do not count.
    def axes(t):
        return [(-(t[(i + 1) % 3][1] - t[i][1]), t[(i + 1) % 3][0] - t[i][0]) for i in range(3)]
    for ax in axes(a) + axes(b):
        pa = [ax[0] * p[0] + ax[1] * p[1] for p in a]
        pb = [ax[0] * p[0] + ax[1] * p[1] for p in b]
        L = math.hypot(*ax) or 1
        if max(pa) <= min(pb) + 1e-4 * L or max(pb) <= min(pa) + 1e-4 * L:
            return False
    return True

pairs = defaultdict(int)
where = defaultdict(list)
skipped = []
def compare(a, b):
    if abs(a[4] - b[4]) >= .002 or not overlap(project(a[1], a[3]), project(b[1], b[3])):
        return
    k = tuple(sorted((a[0], b[0])))
    pairs[k] += 1
    if len(where[k]) < 4:
        c = [round(sum(p[i] for p in a[3]) / 3, 3) for i in range(3)]
        where[k].append({'at_blender': c, 'normal': [round(x, 2) for x in a[1]]})

for key, group in buckets.items():
    # Each bucket against itself and its upper neighbour: two faces within 2 mm may straddle a bucket boundary.
    other = buckets.get(key[:3] + (key[3] + 1,), [])
    if len(group) + len(other) > 4000:
        skipped.append([list(key), len(group) + len(other)])
        continue
    for i in range(len(group)):
        for j in range(i + 1, len(group)):
            compare(group[i], group[j])
        for b in other:
            compare(group[i], b)

out = {'overlaps': [{'a': a, 'b': b, 'faces': n, 'where': where[(a, b)]} for (a, b), n in sorted(pairs.items(), key=lambda x: -x[1])],
       'objects': {k: dict(v) for k, v in report.items()},
       'skipped_buckets': skipped,
       'shell_lightmap_islands': dict(sorted(islands.items(), key=lambda x: -x[1]))}
json.dump(out, open(dst, 'w'), indent=1)
print('AUDIT overlaps', len(pairs), 'objects with issues', len(report), '->', dst)
