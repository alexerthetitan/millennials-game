# M-117: packs the film of the red room's bed (one body motion for each character, one blanket for all) for the game: shared/redbed/film.bin.
# python3 pack.py DIR OUT: DIR has bl.bin, bl.json (tools/redbed/blanket.py) and m-<who>.json (who.py), skin/ what skin.mjs writes. Needs numpy.
# Run it in this folder.
import json, struct, sys
from multiprocessing import get_context
import numpy as np
from hands import free
D, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
FPS, SHAPES, WHO = 15, 64, ['klax', 'alex', 'rada', 'marica']
# The film: as made up to where it sits still, then from where it leans forward on; .7 s from one into the other.
CUT, SKIP, MIX, END = 14.9, 7.6, .7, 20.5
t = np.arange(0, END + 1e-6, 1 / FPS)
k = np.clip((t - (CUT - MIX)) / MIX, 0, 1); k = k * k * (3 - 2 * k)

meta = json.load(open(D + 'bl.json'))
C = np.fromfile(D + 'bl.bin', np.int16).reshape(meta['frames'], meta['nx'], meta['nz'], 3).astype(np.float64) / 1000
C = C[:, ::2, ::2]
def cloth(at):
    f = np.clip(at * 30 / meta['step'], 0, len(C) - 1); a = f.astype(int); b = np.minimum(a + 1, len(C) - 1); w = (f - a)[:, None, None, None]
    return C[a] * (1 - w) + C[b] * w
F = cloth(np.minimum(t, CUT)) * (1 - k)[:, None, None, None] + cloth(t + SKIP) * k[:, None, None, None]
nx, nz = F.shape[1:3]; X = F.reshape(len(F), -1); mean = X.mean(0)
_, _, V = np.linalg.svd(X - mean, full_matrices=False); B = V[:SHAPES]
size = np.abs(B).max(1); basis = np.round(B / size[:, None] * 127).astype(np.int8); real = basis / 127 * size[:, None]
weights = np.linalg.lstsq(real.T, (X - mean).T, rcond=None)[0].T.astype(np.float32)
off = np.linalg.norm((weights @ real + mean - X).reshape(len(X), -1, 3), axis=2) * 1000
print(f'blanket {nx}x{nz}, {len(F)} pictures, off by {off.mean():.1f} mm, 99% under {np.percentile(off, 99):.1f}, most {off.max():.1f}')

def mix(q0, q1, w):
    q1 = np.where((q0 * q1).sum(-1, keepdims=True) < 0, -q1, q1); q = q0 * (1 - w) + q1 * w
    return q / np.linalg.norm(q, axis=-1, keepdims=True)
def one(who):
    m = json.load(open(D + f'm-{who}.json')); Q, H = np.array(m['q'], float), np.array(m['hips'], float)
    names = m['bones']
    def at(s):
        f = np.clip(s * m['fps'], 0, len(Q) - 1); a = f.astype(int); b = np.minimum(a + 1, len(Q) - 1); w = f - a
        return mix(Q[a], Q[b], w[:, None, None]), H[a] * (1 - w)[:, None] + H[b] * w[:, None]
    (q0, h0), (q1, h1) = at(np.minimum(t, CUT)), at(t + SKIP)
    q, h = mix(q0, q1, k[:, None, None]), h0 * (1 - k)[:, None] + h1 * k[:, None]
    q = free(who, names, q, h, D + 'skin', FPS, 10.6)
    for i in range(1, len(q)): q[i] = np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -q[i], q[i])
    return names, np.round(q * 32767).astype(np.int16), h.astype(np.float32)
with get_context('fork').Pool(len(WHO)) as pool: made = pool.map(one, WHO)
names = made[0][0]; assert all(m[0] == names for m in made)
body = [m[1:] for m in made]

head = json.dumps({'fps': FPS, 'frames': len(t), 'nx': nx, 'nz': nz, 'shapes': SHAPES, 'bones': names, 'who': WHO}, separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
out = struct.pack('<I', len(head)) + head + mean.astype(np.float32).tobytes() + size.astype(np.float32).tobytes() + weights.tobytes()
for _, h in body: out += h.tobytes()
for q, _ in body: out += q.tobytes()
out += basis.tobytes()
open(OUT, 'wb').write(out); print(len(out) // 1024, 'KB')
