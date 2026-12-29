# M-197: his arm through the kitchen's door, from two free films -> takes.json. Run in logs/m197: python ../../tools/finale/hands.py
# `Hand`: Night of the Living Dead (1968, public domain), 5002.6 s: a hand comes through a door's hole, opens, and feels about. Tracked by m2r/hands.py
#   (hands.npy, 30 a second); the camera's own way (optical flow on the door) is taken out. [side, up] in metres, the hand's turn in degrees, open 0 to 1.
# `Round`: the Navy's film of 1942, 413.98 s: the attacker's arm goes past the neck and folds back round it. The tracker loses it in the blur: read off
#   its frames by eye (m2r/zoom.py). [past the neck, over it] in metres; what a side view cannot show, how far across, is not in it.
import json, sys, cv2, numpy as np
from scipy.ndimage import gaussian_filter1d as sm
hs = np.load('m2r/hands.npy', allow_pickle=True); c = cv2.VideoCapture('m2r/film/notld.mp4'); c.set(cv2.CAP_PROP_POS_MSEC, 5001150)
fr = [cv2.cvtColor(c.read()[1], cv2.COLOR_BGR2GRAY) for _ in range(len(hs))]
A, B = 46, 76; shift = np.zeros(2); T = []; PALM = .095
for i in range(A, B):
    if i > A:
        m = np.zeros_like(fr[0]); m[20:170, 500:640] = 255; p = cv2.goodFeaturesToTrack(fr[i-1], 60, .01, 6, mask=m); q, st, _ = cv2.calcOpticalFlowPyrLK(fr[i-1], fr[i], p, None); shift = shift + np.median((q - p)[st == 1], axis=0)
    # (The hand nearest the top of the picture: hers are lower. One that is suddenly another size is not it.)
    h = min((p for p in hs[i] if p[0, 1] < 150), key=lambda p: p[0, 1], default=None)
    if h is None: continue
    d = h[9, :2] - h[0, :2]; size = np.linalg.norm(d); turn = np.degrees(np.arctan2(d[0], -d[1])); tips = np.mean([np.linalg.norm(h[k, :2] - h[0, :2]) for k in (8, 12, 16, 20)]) / size
    if abs(turn) > 40: continue
    T.append([(i - A), *(h[0, :2] - shift), size, turn, tips])
T = np.array(T); n = np.arange(B - A); of = lambda k: np.interp(n, T[:, 0], T[:, k]); size = sm(of(3), 2)
# (The picture grows as the camera goes in: each step by the hand's own size then.)
step = lambda v: np.concatenate([[0], np.cumsum(np.diff(sm(v, 1.3)) / size[1:] * PALM)])
hand = np.stack([step(of(1)), -step(of(2)), sm(of(4), 1.3), np.clip((sm(of(5), 1) - 1.1) / .45, 0, 1)], -1)
keys = np.array([[.10, -.50, .05], [.13, -.14, .10], [.17, -.03, .10], [.20, .10, .09], [.27, .28, .08], [.33, .30, .02], [.40, .17, -.02], [.47, .10, -.03], [.53, .07, -.03]])
t = np.arange(.13, .531, 1 / 30); it = np.stack([np.interp(t, keys[:, 0], keys[:, k]) for k in (1, 2)], -1); it = sm(it, .7, axis=0, mode='nearest')
to = sys.argv[1] if len(sys.argv) > 1 else '../../tools/finale/takes.json'; all = json.load(open(to)); all |= dict(Hand=dict(at=np.round(hand, 3).tolist()), Round=dict(at=np.round(it, 3).tolist())); json.dump(all, open(to, 'w'))
print(np.round(hand[::3], 2).tolist(), np.round(it, 2).tolist())
