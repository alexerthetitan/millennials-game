"""Measure plan v3 (PNG) in pixels: wall mask runs and colour regions. Run: blender -b -P tools/plan/measure.py -- <png> <out.json>"""
import bpy, sys, json
import numpy as np
args = sys.argv[sys.argv.index('--') + 1:]
img = bpy.data.images.load(args[0])
w, h = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]  # top-down rows
rgb = (px * 255).round().astype(np.int16)
# Palette: count distinct colours
flat = rgb.reshape(-1, 3)
cols, counts = np.unique(flat, axis=0, return_counts=True)
order = np.argsort(-counts)
palette = [[int(c) for c in cols[i]] + [int(counts[i])] for i in order[:40]]
def boxes(mask):
    # connected components (4-neighbour) bounding boxes, simple flood fill
    from collections import deque
    seen = np.zeros(mask.shape, bool); out = []
    H, W = mask.shape
    for y in range(H):
        row = mask[y]
        for x in np.nonzero(row & ~seen[y])[0]:
            if seen[y, x]: continue
            q = deque([(y, x)]); seen[y, x] = True; x0 = x1 = x; y0 = y1 = y; n = 0
            while q:
                cy, cx = q.popleft(); n += 1
                x0 = min(x0, cx); x1 = max(x1, cx); y0 = min(y0, cy); y1 = max(y1, cy)
                for ny, nx in ((cy+1,cx),(cy-1,cx),(cy,cx+1),(cy,cx-1)):
                    if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; q.append((ny, nx))
            if n >= 30: out.append([int(x0), int(y0), int(x1), int(y1), n])
    return out
result = {'size': [w, h], 'palette': palette, 'regions': {}}
for c in palette[:30]:
    key = '#%02x%02x%02x' % tuple(c[:3])
    mask = np.all(rgb == np.array(c[:3]), axis=2)
    result['regions'][key] = boxes(mask)
json.dump(result, open(args[1], 'w'))
print('done', w, h)
