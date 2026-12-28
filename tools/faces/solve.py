"""Transfer one continuous take to Alex. All input and uncompressed output stay in logs/m174.
M-163: solve.py <who> puts the same take on another player, from ../m163/response-<who>.json into ../m163/act-rat-<who>.json."""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.optimize import lsq_linear
from scipy.signal import savgol_filter

who = sys.argv[1] if len(sys.argv) > 1 else None
response = json.loads(Path(f'../m163/response-{who}.json' if who else 'response.json').read_text())
source = json.loads(Path('lift.json').read_text())
rows = source['rows']
assert source['start'] == 106501 and len(rows) == 77 and all(rows)
fps = 30
# Shift playback only, 17 output frames into the take: the first picture is frightened already.
# It ends before the wide eyes settle. The fit keeps the original calm reference.
start = 10 + 7 * source['fps'] / fps
times = start + np.arange(31) * source['fps'] / fps
assert 0 <= times[0] < times[-1] <= len(rows) - 1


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
if who:  # M-163, set by hand: the other three keep the mouth half as open, still moving as the actor's does.
    for name in ('scared_mouth', 'viseme_D'): weights[name] = weights[name]*.42
    weights['frown_mouth'] = np.maximum(weights['frown_mouth'], .55)  # Corners down, or the open mouth reads as a smile.

# Keep the sampled blink sharp. The minimum falls between two output frames.
# Normalize the recorded closure before attenuating gaze and widening.
opening = (curve('left') + curve('right')) / 2
peak = np.argmin(opening)
assert curve('blink')[peak] > .2
open_level = np.median(opening[:18])
dip = np.maximum(0, open_level - .022 - opening)
blink = sample(dip)
blink /= blink.max()
# The actor's lids stay heavy for 0.3 s after the blink, which reads as sleepy on Alex. Open them in four frames.
shut = int(np.argmax(blink))
blink[shut+1:shut+4] *= [1, .6, .2]
blink[shut+4:] = 0
# Alex's raised brows pull the lids apart. At these brow caps a unit blink
# leaves sclera visible. 1.70 covers both eyes from the trial camera.
weights['blink_L'] = weights['blink_R'] = 1.70 * blink
aperture = np.maximum(0, opening - opening[0])
wide = sample(savgol_filter(aperture, 5, 2))
unit = np.mean([effect('eyes_wide', k) for k in ('left', 'right')])
wide = np.clip(wide * 3.8 / max(.08, unit), 0, .92)
wide[shut:] = np.maximum(wide[shut:], .55)  # Set by hand: at least about half wide once the blink is over.
weights['eyes_wide'] = wide * (1-blink)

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
    j = round((index - start) * fps / source['fps'])
    if j < 0:
        gaze[:] = point
        continue
    if j >= len(times):
        break
    gaze[j] = (gaze[j-1]+point)/2
    gaze[j+1:] = point
# Offset to the porthole below the lens. Alex has four gaze shapes, no eye bones.
gaze = (gaze - points[0]) * [2.4, 1.5] + [0, .026]
for axis, key, pair in [(0, 'gx', ['look_L', 'look_R']), (1, 'gy', ['look_U', 'look_D'])]:
    low, high = sorted(pair, key=lambda name: effect(name, key))
    for sign, name in [(-1, low), (1, high)]:
        travel = max(.13, abs(effect(name, key)))
        weights[name] = np.clip(sign*gaze[:, axis]/travel, 0, .52)

# Keep the measured brow lift. Suppress gaze only while the iris is hidden.
release = 1 - blink**2 * (3 - 2*blink)
for name in ('look_L', 'look_R', 'look_U', 'look_D'):
    weights[name] *= release

angles = np.degrees(np.arcsin(2.5*gaze))
frames = [dict(head=[0, 0, 0], eye=[round(y, 3), round(x, 3)],
               s={k: round(float(v[i]), 4) for k, v in weights.items()})
          for i, (x, y) in enumerate(angles)]
Path(f'../m163/act-rat-{who}.json' if who else 'frames.json').write_text(json.dumps(dict(fps=fps, frames=frames), allow_nan=False))
print('Fixations at source offsets', changes, 'blink peak', np.argmax(blink))
for name, v in weights.items():
    print(name.ljust(16), round(v.max(), 3), 'at', v.argmax(), ' / ', np.round(v[::6], 2))
