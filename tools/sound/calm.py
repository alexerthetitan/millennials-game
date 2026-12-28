# M-179: the quiet of acts 1 and 2 on a player's page (client/backdrop.ts), and the click of a choice (shared/pulse.ts). From Xer's Soundspack
# (library previews, private play only). Run with Blender's Python: .../python3.13 tools/sound/calm.py
import glob, sys
sys.path.insert(0, 'tools/sound')
from lib import *
S = '/Users/xer/Downloads/unity packs/Soundspack/'; OUT = 'shared/audio/'; LONG = 36
def one(p): return glob.glob(S + p)[0]
def part(p, lo, hi, start=2):  # LONG seconds of it, in one band, at -20 dBFS rms
    x = read(one(p))[int(start * R):int((start + LONG) * R)]; n = 1 << 21
    x = band(np.r_[x, np.zeros(n - len(x))], lo, hi)[:len(x)]
    return x * db(-20 - rms(x))
def out(name, x, kbps=64):
    x = x * db(-20 - rms(x)); assert peak(x) < -1, peak(x)
    write(OUT + name, x, kbps); print(name, '%.1f s, rms %.1f, loudest %.1f, peak %.1f' % (len(x) / R, rms(x), loud(x), peak(x)))
# A flat high up in a block by day. The bass a small speaker can't give is out.
flat = part('all-amb*/ALL AMBIENCES/Room Tone/*highrise-19th-floor-apartments-01.mp3', 140, 3000)
T = 'atmospheres*/AMBIENCES - TONAL/'
warm_ = part(T + 'Pads/atmo-pads-hope-01.mp3', 120, 1400)
fear = part(T + 'Drone/atmo-drone-cool-fear-01.mp3', 90, 1400)
out('music/calm1.m4a', flat + warm_ * db(-1))
out('music/calm2.m4a', flat * db(-4) + fear)
click = band(read(one('user-int*/USER INTERFACE/Click/ui-click-code-room-02.mp3')), 60, 2600)
out_ = fade(at(click, -20), .001, .08); write(OUT + 'horror/choice.m4a', out_, 96); print('choice', len(out_) / R, peak(out_))
