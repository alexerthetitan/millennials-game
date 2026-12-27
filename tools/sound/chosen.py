# M-141: the sounds Xer chose by ear from clip 25 (27 Dec 2026): the scare's hit, the hammer, the ghosts' signal, the glitter, the rats of
# floor 3, the roaches. Each as loud as what it replaces (rats and roaches a little louder: the old ones were hardly there).
#   /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/sound/chosen.py PACK MAGNIFIC      then node tools/sound/shrill.ts
#   PACK: the folder of the Soundspack previews. MAGNIFIC: the folder with glitter-1.mp3 and roaches-1.mp3.
# The old hit was also mixed into the lost game's film (visit.m4a, lose_cutscene.mp4): taken out there and the new one put in, as unscreech.py
# does it, starting from commit c948f5a4. The snatch (approved, clip 21) and the PC's broken glass (approved) keep theirs.
import pathlib, subprocess, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *
pack, magnific = map(pathlib.Path, sys.argv[1:3]); root = pathlib.Path(__file__).resolve().parents[2]; S = root / 'shared/audio/sfx'
def take(name, start=0, seconds=9, ch=1):
    x = read(str(next(pack.rglob(name + '.mp3')) if not name.endswith('.mp3') else magnific / name), ch); m = np.abs(x if ch == 1 else x.mean(1))
    a = int(start * R) if start else max(0, int(np.argmax(m > .03 * m.max())) - 48); return x[a:a + int(seconds * R)]
def put(path, x, level, end=.2, before=0, kbps=128):
    x = at(fade(x, .001, end), level); c = .85; x = np.where(np.abs(x) > c * .6, np.sign(x) * c * (.6 + .4 * np.tanh((np.abs(x) / c - .6) / .4)), x)
    x = np.concatenate([np.zeros((int(before * R),) + x.shape[1:]), x]); write(str(path), x, kbps, 'aac_at'); y = read(str(path), x.ndim)
    print(path.name, '%.2f s' % (len(y) / R), 'loud %.1f' % loud(y), 'peak %.1f' % peak(y)); return x
# Its build-up is cut off: the scream of metal is there with the face.
scare = take('cinematic-horror-high-metallic-jump-scare-01', 1.53, 2.17, 2)
put(root / 'shared/audio/horror/hit.m4a', scare, -12.2, .35)
hammer = take('weapons-medieval-hit-metal-hammer-large-02', 0, .5)
put(S / 'hammerSmash.m4a', hammer, -10, .1); put(S / 'hammerBlow.m4a', hammer, -15.2, .1)
put(S / 'ghostPing.m4a', take('creature-vocal-ghost-idle-07', 0, 1.8), -20.3)
put(S / 'glitter.m4a', band(take('glitter-1.mp3', 0, 1.4), 0, 6000), -20.7)
put(S / 'ratRun.m4a', take('animal-rat-run-trample-fast-scrape-03', 0, 2.4), -26, .3, .35)  # every torch dies first
roaches = band(take('roaches-1.mp3', 0, 2.4), 0, 6000)
put(S / 'faceRoach.m4a', roaches[:int(1.9 * R)], -32); put(S / 'skitter.m4a', roaches[:int(.8 * R)], -33, .15)
# M-129's scenes: the cockroaches on one's clothes (once a second), the rat over the floor (twice a second).
put(S / 'bugRustle.m4a', roaches[int(.6 * R):int(1.65 * R)], -33, .1); put(S / 'ratPatter.m4a', take('animal-rat-run-trample-fast-scrape-03', 0, .52), -34, .06)
TAPS = 48
def fir(a, y):
    n, N = len(a) + TAPS, 1 << 18
    A = np.fft.rfft(a, N); r = np.fft.irfft(A * A.conj(), N)[:TAPS]; c = np.fft.irfft(np.fft.rfft(y[:n], N) * A.conj(), N)[:TAPS]
    return np.linalg.solve(r[np.abs(np.subtract.outer(np.arange(TAPS), np.arange(TAPS)))] + np.eye(TAPS) * r[0] * 1e-4, c)
def like(a, y): return abs((a * y[:len(a)]).sum()) / np.sqrt((a ** 2).sum() * (y[:len(a)] ** 2).sum())
with tempfile.TemporaryDirectory() as t:
    def before(path):
        f = pathlib.Path(t) / path.replace('/', '_'); f.write_bytes(subprocess.run(['git', '-C', str(root), 'show', 'c948f5a4:' + path], capture_output=True, check=True).stdout); return str(f)
    old = read(before('shared/audio/sfx/omenHit.m4a')); new = at(fade(scare, .001, .35), loud(old))
    for path in ('host/losing/audio/visit.m4a', 'host/losing/lose_cutscene.mp4'):
        src = before(path); y = read(src, 2); info = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=channels,bit_rate', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip().split(',')
        ch, kbps = int(info[0]), round(int(info[1]) / 1000); m = y.mean(1); N = 1 << int(np.ceil(np.log2(len(m) + len(old))))
        c = np.fft.irfft(np.fft.rfft(m, N) * np.fft.rfft(old, N).conj(), N)[:len(m)]; i = max(0, int(np.abs(c).argmax()) - TAPS // 2); z = y.copy()
        for k in (0, 1):
            h = fir(old, y[i:, k]); a = np.convolve(old, h)[:len(y) - i]; b = np.convolve(new[:, k], h)[:len(y) - i]; z[i:i + len(a), k] -= a
            if k == 0: print(path, 'at %.2f s' % (i / R), 'old hit %.2f -> %.2f' % (like(a, y[i:, 0]), like(a, z[i:, 0])))
            z[i:i + len(b), k] += b
        print('  loud %.1f -> %.1f' % (loud(y[i:i + R]), loud(z[i:i + R])), 'peak %.1f' % peak(z)); top = np.abs(z); z = np.where(top > .7, np.sign(z) * (.7 + .22 * np.tanh((top - .7) / .22)), z)
        if path.endswith('.mp4'):
            write(f'{t}/new.m4a', z, kbps, 'aac_at')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-i', f'{t}/new.m4a', '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', str(root / path)], check=True)
        else: write(str(root / path), z if ch == 2 else z.mean(1), kbps, 'aac_at')
