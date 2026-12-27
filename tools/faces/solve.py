"""Transfer one continuous take to Alex. All input and uncompressed output stay in logs/m174."""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import lsq_linear
from scipy.signal import savgol_filter

response = json.loads(Path('response.json').read_text())
source = json.loads(Path('lift.json').read_text())
rows = source['rows'][:58]
assert source['start'] == 106501 and len(rows) == 58 and all(rows)
fps = 30
times = np.arange(72) * source['fps'] / fps
assert 56 < times[-1] <= 57


def curve(key):
    return np.array([r[key] for r in rows])


def sample(values):
    return np.interp(times, np.arange(len(rows)), values)


def effect(shape, key):
    return response[shape][key] - response['neutral'][key]


def fit(shapes, features, caps):
    # Independent brow and lip systems keep a tracker error at the chin from
    # pulling a brow. Fit deltas, never the actor's proportions.
    matrix, target = [], []
    for key, gain, weight in features:
        values = curve(key)
        rest = np.median(values[:4])
        change = savgol_filter(values, 7, 2) - rest
        matrix.append([effect(name, key)*weight for name in shapes])
        target.append(sample(change)*gain*weight)
    system = np.vstack([matrix, .36*np.eye(len(shapes))])
    weights = np.array([lsq_linear(system, np.r_[d, np.zeros(len(shapes))],
                                   bounds=(0, caps)).x for d in np.array(target).T])
    return dict(zip(shapes, np.clip(savgol_filter(weights, 5, 2, axis=0), 0, caps).T))


weights = fit(['brows_scared', 'brows_up'],
              [('inner', 3.8, 30), ('outer', 2.4, 22)], [.98, .85])
weights.update(fit(['scared_mouth', 'viseme_D', 'frown_mouth'],
                   [('gap', 2.45, 28), ('corner', 1.45, 12), ('width', 1.1, 9),
                    ('chin', 1.4, 4)], [.94, .72, .45]))

# Keep the sampled blink sharp. The minimum falls between two output frames.
# Stretch the recorded partial closure to the model's full closure at the peak.
opening = (curve('left') + curve('right')) / 2
peak = np.argmin(opening)
assert curve('blink')[peak] > .2
open_level = np.median(opening[:18])
dip = np.maximum(0, open_level - .022 - opening)
blink = sample(dip)
blink /= blink.max()
weights['blink_L'] = weights['blink_R'] = blink
aperture = np.maximum(0, opening - opening[0])
wide = sample(savgol_filter(aperture, 5, 2))
unit = np.mean([effect('eyes_wide', k) for k in ('left', 'right')])
weights['eyes_wide'] = np.clip(wide * 3.8 / max(.08, unit), 0, .92) * (1-blink)

# Mask occluded iris samples. Split the recorded gaze at changes in the local
# median, hold each fixation and spend two output intervals changing direction.
xy = np.column_stack([curve('gx'), curve('gy')])
seen = dip < .02
changes = [0]
for i in range(5, len(rows)-4):
    before = xy[changes[-1]:i][seen[changes[-1]:i]]
    after = xy[i:i+5][seen[i:i+5]]
    if len(before) >= 5 and len(after) >= 3:
        if np.linalg.norm(np.median(before, axis=0) - np.median(after, axis=0)) > .022:
            changes.append(i)
cuts = changes + [len(rows)]
points = [np.median(xy[a:b][seen[a:b]], axis=0) for a, b in zip(cuts, cuts[1:])]
gaze = np.empty((len(times), 2))
gaze[:] = points[0]
for index, point in zip(changes[1:], points[1:]):
    j = round(index * fps / source['fps'])
    gaze[j] = (gaze[j-1]+point)/2
    gaze[j+1:] = point
# Offset to the porthole below the lens. Alex has four gaze shapes, no eye bones.
gaze = (gaze - points[0]) * [2.4, 1.5] + [0, .026]
for axis, key, pair in [(0, 'gx', ['look_L', 'look_R']), (1, 'gy', ['look_U', 'look_D'])]:
    low, high = sorted(pair, key=lambda name: effect(name, key))
    for sign, name in [(-1, low), (1, high)]:
        travel = max(.13, abs(effect(name, key)))
        weights[name] = np.clip(sign*gaze[:, axis]/travel, 0, .52)

# On Alex, both raised-brow morphs also separate the lids. At the blink
# trough, leave only the two unit blink shapes around his eyes. The gaze
# target in degrees stays fixed while hidden. Fade the coupled morphs back
# with the recorded reopening, without adding another blink or moving its peak.
release = 1 - blink**2 * (3 - 2*blink)
for name in ('brows_scared', 'brows_up', 'look_L', 'look_R', 'look_U', 'look_D'):
    weights[name] *= release

angles = np.degrees(np.arcsin(2.5*gaze))
frames = [dict(head=[0, 0, 0], eye=[round(y, 3), round(x, 3)],
               s={k: round(float(v[i]), 4) for k, v in weights.items()})
          for i, (x, y) in enumerate(angles)]
Path('frames.json').write_text(json.dumps(dict(fps=fps, frames=frames), allow_nan=False))
print('Fixations at source offsets', changes, 'blink peak', np.argmax(blink))
for name, v in weights.items():
    print(name.ljust(16), round(v.max(), 3), 'at', v.argmax(), ' / ', np.round(v[::6], 2))
