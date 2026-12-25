# M-136: Xer never wants to hear Sebi's screech again. It was also inside omenHit (slowed), and from there in three finished mixes: the
# old omenHit is taken out of them and the new one (tools/scares/sounds.sh) put in its place, the picture of the film untouched.
# It starts from commit c434868's files each time. Run: tools/sound/unscreech.py   (Blender's Python; needs git and ffmpeg)
import pathlib, subprocess, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *
root = pathlib.Path(__file__).resolve().parents[2]
TAPS = 48  # how the mix has coloured it: a short filter, found by least squares
def fir(a, y):
    n, N = len(a) + TAPS, 1 << 18
    A = np.fft.rfft(a, N); r = np.fft.irfft(A * A.conj(), N)[:TAPS]; c = np.fft.irfft(np.fft.rfft(y[:n], N) * A.conj(), N)[:TAPS]
    M = r[np.abs(np.subtract.outer(np.arange(TAPS), np.arange(TAPS)))]
    return np.linalg.solve(M + np.eye(TAPS) * r[0] * 1e-4, c)
def like(a, y): return abs((a * y[:len(a)]).sum()) / np.sqrt((a ** 2).sum() * (y[:len(a)] ** 2).sum())
with tempfile.TemporaryDirectory() as t:
    def before(path):
        f = pathlib.Path(t) / path.replace('/', '_')
        f.write_bytes(subprocess.run(['git', '-C', str(root), 'show', 'c434868:' + path], capture_output=True, check=True).stdout); return str(f)
    S = 'shared/audio/sfx/'
    old, new = read(before(S + 'omenHit.m4a')), read(str(root / (S + 'omenHit.m4a')))
    # The treble of the old one is the screech and the teeth: what is left of it there says how clean the cut is.
    x = read(before(S + 'sebiScreech.m4a')); x = band(rate(x, .8), 300)[:int(.55 * R)]
    for path, kbps in (('shared/audio/horror/hit.m4a', 128), ('host/losing/audio/visit.m4a', None), ('host/losing/lose_cutscene.mp4', 160)):
        src = before(path); y = read(src, 2); ch = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=channels', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
        kbps = kbps or round(int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout) / 1000)
        m = y.mean(1); N = 1 << int(np.ceil(np.log2(len(m) + len(old))))
        c = np.fft.irfft(np.fft.rfft(m, N) * np.fft.rfft(old, N).conj(), N)[:len(m)]; i = max(0, int(np.abs(c).argmax()) - TAPS // 2)
        z = y.copy()
        for k in (0, 1):
            h = fir(old, y[i:, k]); a, b = np.convolve(old, h)[:len(y) - i], np.convolve(new, h)[:len(y) - i]
            z[i:i + len(a), k] -= a; z[i:i + len(b), k] += b
        def left(v):  # the screech's own share in it, at its best place
            w = v[max(0, i - 200):i + len(x) + 2400].mean(1); return max(like(x, w[j:]) for j in range(0, 2400))
        print(path, 'at %.2f s' % (i / R), 'screech %.2f -> %.2f' % (left(y), left(z)), 'loud %.1f -> %.1f' % (loud(y[i:i + R]), loud(z[i:i + R])), 'peak %.1f' % peak(z))
        z = z * min(1, db(-.3 - peak(z)))
        if path.endswith('.mp4'):
            write(f'{t}/new.m4a', z, kbps, 'aac_at')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-i', f'{t}/new.m4a', '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', str(root / path)], check=True)
        else: write(str(root / path), z if ch == 2 else z.mean(1), kbps)
