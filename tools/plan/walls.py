"""Greedy rectangle decomposition of the navy wall colour in plan v3. Run: blender -b -P tools/plan/walls.py -- <png> <out.json>"""
import bpy, sys, json
import numpy as np
args = sys.argv[sys.argv.index('--') + 1:]
img = bpy.data.images.load(args[0])
w, h = img.size
rgb = (np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3] * 255).round().astype(np.int16)
navy = np.all(np.abs(rgb - np.array([22, 36, 53])) <= 6, axis=2)
# Close 1-px antialias gaps
m = navy.copy()
free = m.copy()
rects = []
H, W = m.shape
for y in range(H):
    xs = np.nonzero(free[y])[0]
    for x in xs:
        if not free[y, x]: continue
        x1 = x
        while x1 + 1 < W and free[y, x1 + 1]: x1 += 1
        y1 = y
        while y1 + 1 < H and free[y1 + 1, x:x1 + 1].all(): y1 += 1
        free[y:y1 + 1, x:x1 + 1] = False
        rw, rh = x1 - x + 1, y1 - y + 1
        rects.append([int(x), int(y), int(rw), int(rh)])
json.dump(rects, open(args[1], 'w'))
print('rects', len(rects))
