# M-165: the heel on Sebi's forearm in chase 12 (Xer, 28 Dec: the old, drawn hit was not natural). Foley only: a shoe into a padded arm, the sleeve, in B his breath knocked out.
#   Blender's Python: python3 tools/sound/ankle.py A|B OUT.m4a      (the packs: ~/Downloads/unity packs/Soundspack, library previews; see CREDITS.md)
# The hit itself is HIT seconds into the file: the game begins a sound on a tick, and the heel lands a little after one.
import glob, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
PACK = os.path.expanduser('~/Downloads/unity packs/Soundspack/')
HIT = .067
def take(name, length, lo=0, hi=1e9):  # from just before its first strong sound, so that all of them land together
    x = band(read(glob.glob(f'{PACK}*/**/{name}.mp3', recursive=True)[0]), lo, hi)
    i = max(0, np.nonzero(np.abs(x) > .3 * np.abs(x).max())[0][0] - int(.004 * R))
    return fade(x[i:i + int(length * R)], .002, length * .5)
def leg(length=HIT):  # the trouser leg on its way down, rising into the hit
    x = take('foley-combat-jeans-cloth-movement-01', length, 150, 3500); return x * np.linspace(.1, 1, len(x)) ** 2
A = [(at(take('foley-combat-cloth-duvet-hit-punch-02', .3, 50, 2500), -15), HIT), (at(take('foley-cloth-cotton-coat-hit-03', .15, 90, 4500), -20), HIT), (at(take('foley-cloth-cotton-jacket-hit-06', .28, 120, 4500), -23), HIT + .006), (at(leg(), -34), 0)]
B = [(at(take('foley-punch-low-smack-hit-01', .3, 50, 1600), -16), HIT), (at(take('foley-cloth-cotton-jacket-hit-03', .25, 120, 4000), -21), HIT + .004), (at(take('foley-cloth-cotton-jacket-wrench-04', .3, 100, 4000), -28), HIT + .05),
     (at(rate(take('human-vocal-male-fight-pain-hit-light-01', .32, 70, 3000), .84), -21), HIT + .07), (at(leg(), -34), 0)]
x = add(*(A if sys.argv[1] == 'A' else B))
x = at(x, -15); x *= min(1, db(-1.5) / np.abs(x).max())
write(sys.argv[2], fade(x, .003, .05), 96)
print(sys.argv[1], f'{len(x) / R:.2f} s, peak {peak(x):.1f} at {np.argmax(np.abs(x)) / R:.3f}, loudest 100 ms {loud(x):.1f}')
