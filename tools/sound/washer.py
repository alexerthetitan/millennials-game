# M-129: the washing machine's own sounds (shared/audio/horror/laundry.m4a, ratLeap.m4a).
#   /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/sound/washer.py "<folder of the sound library>"
# Xer hears no high sound here, ever: everything ends under 2.5 kHz. The recordings are from the same library as tools/sound/horror.py: private play only,
# replace before any public release.
import glob, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
LIB = sys.argv[1]; ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); OUT = ROOT + '/shared/audio/horror/'
def take(name, a=0, b=None):
    found = [f for f in glob.glob(f'{LIB}/**/{name}.mp3', recursive=True) if not os.path.basename(f).startswith('._')]
    assert len(found) == 1, (name, found); x = read(found[0]); return x[int(a * R):None if b is None else int(b * R)]
low = lambda x, hz=2000: band(x, 0, hz, 4)
def on(x):  # from its attack
    e = np.abs(x); return x[max(0, int(np.argmax(e > e.max() * .15)) - int(.004 * R)):]
def shape(n, points):  # how loud, at seconds
    t, v = zip(*points); return np.interp(np.arange(n) / R, t, v)

# A sleeve as they bend closer, then a hand among wet and dry laundry: as fast and as slow as the filmed hand, from 3.7 s of the film until past the leap: it must not stop before it.
towel = band(take('foley-combat-cloth-towel-movement-sequence-03', 0, 5.6), 160, 1900, 3); towel = np.tanh(towel / np.abs(towel).max() * 3)
sleeve = band(take('foley-cloth-crowd-movement-single-soft-01', 0, 1.4), 180, 1700, 3)
n = int(5.3 * R); hand = np.resize(towel, n) * shape(n, ((0, 0), (1.3, 0), (1.4, .7), (1.9, 1), (2.2, .45), (2.6, .8), (3.0, .35), (3.3, .9), (3.9, .7), (4.3, .4), (4.7, .7), (5.0, .5), (5.3, 0)))
pats = [(1.45, 'cotton-jacket-pat-02', -30), (2.35, 'cotton-shirt-pat-01', -32), (3.15, 'cotton-jacket-wrench-01', -29), (3.8, 'cotton-shirt-pat-04', -32), (4.45, 'cotton-jacket-pat-02', -32)]
y = add((at(sleeve, -31), .1), (at(hand, -24), 0), *[(at(low(on(take('foley-cloth-' + p)), 1900), d), t) for t, p, d in pats])[:n]
write(OUT + 'laundry.m4a', fade(at(y, -22), .02, .25), 72)

# The scare: its weight, the body against the drum, the claws over the sheet metal, one low rasp. No tone in it.
sub = low(on(take('cinematic-hit-sub-impact-short-hard-distant-01', 0, 1.4)), 400); body = low(on(take('foley-cloth-pillow-drop-hard-01')), 1800)
drum = low(on(take('weapons-shield-sheet-impact-dent-low-01')), 1600); dent = low(on(take('weapons-shield-sheet-impact-dent-soft-01')), 1800)
paws = low(warm(band(take('animal-rat-run-trample-fast-04', .6, 2.0), 70), 6), 2200); rasp = low(rate(take('animal-tiger-hiss-outdoor-01', .1, 1.2), .9), 1500)
rasp = band(rasp, 200) ; rasp = rasp * shape(len(rasp), ((0, 0), (.05, 1), (.3, .7), (.75, 0), (2, 0)))
metal = add(*[(at(dent, -25 - k), t) for k, t in enumerate((.11, .19, .26, .36, .47))])
y = add((at(warm(sub, 5), -16), 0), (at(body, -12), 0), (at(drum, -12), .005), (at(dent, -14), .012), (metal, 0), (at(paws, -23), .08), (at(rasp, -23), .02))[:int(1.7 * R)]
y = at(y, -6.5); y = low(np.tanh(y / db(-1.5)) * db(-1.5), 2300); write(OUT + 'ratLeap.m4a', fade(y, .001, .5), 96); print('ratLeap', round(loud(y), 1), 'peak', round(peak(y), 1))

# The sting over it, on the TV and for whoever it jumps at: sharp on purpose. Xer asked for it (26 Dec 2026, "un din ala ascutit, ca in Until Dawn"): the one exception to the rule above.
# A shriek of bowed metal and one of an aquaphone, whole from their first instant, over a hard low hit; gone in a second and a half.
def full(x, share=.6):  # from where it is nearly at its loudest: no swell before it
    e = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, 'same')); return x[max(0, int(np.argmax(e > e.max() * share)) - int(.004 * R)):]
shriek = full(take('cinematic-horror-high-metallic-jump-scare-01')); bow = full(take('cinematic-stinger-aquaphone-fast-01')); weight = full(take('cinematic-horror-massive-jump-scare-04'))
n = int(1.6 * R); shut = shape(n, ((0, 1), (.55, .9), (1.0, .4), (1.6, 0)))
y = add((at(shriek, -12), 0), (at(bow, -14), 0), (at(rate(bow, .94), -17), .012), (at(weight, -11), 0))[:n] * shut[:n]
y = at(y, -5); y = np.tanh(y / db(-1.2)) * db(-1.2); write(OUT + 'ratSting.m4a', fade(y, .001, .3), 112); print('ratSting', round(loud(y), 1), 'peak', round(peak(y), 1))
