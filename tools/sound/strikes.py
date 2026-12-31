# M-211: the hits of the scares, as loud as a page can give them and full from their first instant. The old one was at -10 dBFS for a tenth of a
# second and gone after two; Adiță's (the loudest of the game, -2.7) holds for half a second. These stay under his.
#   /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/sound/strikes.py "<Soundspack>"      then node tools/sound/shrill.ts
# Library previews: private play only, like the rest.
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *
pack = pathlib.Path(sys.argv[1]) / 'all-cinematics-previews-organized/ALL CINEMATICS'; out = pathlib.Path(__file__).resolve().parents[2] / 'shared/audio/horror'
def take(name, seconds=2):  # from its fullest moment on
    x = read(str(next(pack.rglob(name + '.mp3'))), 2); e = np.array([(x[i:i + 480] ** 2).mean() for i in range(0, len(x) - 480, 240)])
    a = int(np.argmax(e > .4 * e.max())) * 240; return x[a:a + int(seconds * R)]
def small(x): return band(x, 450, order=4)
def strike(name, metal, body, drive, length=1.7):  # one channel: a phone has one
    n = int(length * R); x = np.zeros((n, 2))
    for part, level in ((metal, -8), (body, -8)): p = at(part, level)[:n]; x[:len(p)] += p
    x = band(x, 38, 6500); x = np.tanh(x * db(drive))
    # Held for half a second, then it falls; the very first sample is already in it.
    t = np.arange(n) / R; x *= np.where(t < .5, 1, np.exp(-(t - .5) * 3.2))[:, None]; x = at(fade(x, .001, .3).mean(1), -4.2)
    write(str(out / (name + '.m4a')), x, 160, 'aac_at'); y = read(str(out / (name + '.m4a')))
    def held(v): p = v ** 2; c = np.cumsum(np.r_[0, p]); return 10 * np.log10((c[24000:] - c[:-24000]).max() / 24000)
    print(name, 'peak %.1f' % peak(y), '100 ms %.1f' % loud(y), '500 ms %.1f' % held(y), 'small speaker %.1f / %.1f' % (loud(small(y)), held(small(y))), 'first 20 ms %.1f' % rms(y[:960]))
metal = take('cinematic-horror-high-metallic-jump-scare-01')  # Xer's choice (M-141): stays in every one of them
strike('hit-now', metal, take('cinematic-hit-horror-braam-01'), 11)
strike('hit-mirror', metal, take('cinematic-tension-jumpscare-horror-01'), 11)
strike('hit-lens', metal, take('cinematic-hit-horror-blast-03'), 11)
strike('hit-catch', take('cinematic-hit-dark-scary-metal-impact-01'), take('cinematic-horror-metallic-jump-scare-02'), 11, 1.4)
