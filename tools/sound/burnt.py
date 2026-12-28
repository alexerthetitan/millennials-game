# M-130: "auuu", held in until he is out of the room. Each of the four in their own voice, out of a line they have recorded already
# (shared/audio/players): the cry is cut out, and its open vowel and its end are drawn out by laying its own waves over each other
# again and again, the pitch as they spoke it. Rada never says "au": hers is the end of her "Bombaaa!".
#   /Applications/Blender.app/Contents/Resources/*/python/bin/python3* tools/sound/burnt.py
import os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from lib import *
PLAYERS, OUT = f'{HERE}/../../shared/audio/players/ogg', f'{HERE}/../../shared/audio/sfx'
# who: the line, from and to (seconds), and how many times as long each stretch of it gets: (until, times)
CRIES = {
    'alex': ('A05', .0, .50, [(.10, 1), (.26, 2.2), (.40, 3.6), (.50, 2)]),
    'klax': ('K05', .0, .40, [(.06, 1), (.24, 2.6), (.34, 4), (.40, 2)]),
    'marica': ('M06', 2.10, 2.62, [(.12, 1), (.26, 2.2), (.40, 3.6), (.52, 2)]),
    'rada': ('R07', .15, .72, [(.05, 1), (.30, 1.7), (.45, 2.6), (.57, 1.4)]),
}
def stretch(x, plan, frame=.05):
    """WSOLA: windows laid over each other, each moved to where it fits the last one best."""
    n, hop, seek = int(frame * R), int(frame * R / 2), int(.009 * R)
    win = np.hanning(n); src, t = [], 0.0
    while t < plan[-1][0]:
        src.append(t); t += frame / 2 / next(k for until, k in plan if t < until)
    y, w = np.zeros(len(src) * hop + n), np.zeros(len(src) * hop + n)
    x = np.r_[np.zeros(seek), x, np.zeros(n + 2 * seek + hop)]; was = None
    for i, t in enumerate(src):
        at = int(t * R) + seek
        if was is not None:
            want = x[was + hop:was + hop + n]
            fits = [float(np.dot(want[:len(x[at + d:at + d + n])], x[at + d:at + d + n]) / (np.linalg.norm(x[at + d:at + d + n]) + 1e-6)) for d in range(-seek, seek, 12)]
            at += int(np.argmax(fits)) * 12 - seek
        y[i * hop:i * hop + n] += x[at:at + n] * win; w[i * hop:i * hop + n] += win; was = at
    return y / np.maximum(w, .3)
for who, (line, a, b, plan) in CRIES.items():
    x = read(f'{PLAYERS}/{line}.ogg')[int(a * R):int(b * R)]
    y = fade(stretch(fade(x, .004, .01), plan), .004, .22)
    # The end of the word is quieter than its beginning: held up, or nobody hears the "uuu".
    env = np.sqrt(np.convolve(y ** 2, np.ones(2400) / 2400, 'same')) + 1e-4
    y = fade(band(y * np.minimum(4, (env.max() / env) ** .55), 90), .004, .25)
    y = at(y, -11); y *= min(1, db(-1.5 - peak(y)))
    write(f'{OUT}/burnt-{who}.m4a', y, 96)
    print(who, round(len(y) / R, 2), 's', round(loud(y), 1), 'dB', round(peak(y), 1))
