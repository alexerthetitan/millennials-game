# M-141: Xer can't stand high, squeaky sounds. The ones that measured shrill (tools/sound/shrill.ts), made again low and hoarse out of what is
# in the project; each keeps its job, its length and its loudest 100 ms. It starts from commit c274bd5's files each time.
#   /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/sound/soften.py        then tools/snatch/sound.py, then node tools/sound/shrill.ts
import pathlib, subprocess, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *
root = pathlib.Path(__file__).resolve().parents[2]; T = tempfile.TemporaryDirectory(); S = 'shared/audio/sfx/'; G = 'shared/granny/audio/'
def was(path):
    f = pathlib.Path(T.name) / path.replace('/', '_')
    f.write_bytes(subprocess.run(['git', '-C', str(root), 'show', 'c274bd5:' + path], capture_output=True, check=True).stdout); return read(str(f))
def put(path, y, long=None, end=.08, kbps=96):
    old = was(path); n = int((long or len(old) / R) * R); y = np.r_[y, np.zeros(max(0, n - len(y)))][:n]
    y = at(fade(y, .002, end), loud(old)); c = db(-1); y = y if peak(y) < -1 else np.where(np.abs(y) > c * .7, np.sign(y) * c * (.7 + .3 * np.tanh((np.abs(y) / c - .7) / .3)), y); write(str(root / path), y, kbps)
    print(f'{path}  {len(y) / R:.2f} s  {loud(old):.1f} -> {loud(y):.1f}')
def slow(x, k):  # lower by k, as long as before
    f = pathlib.Path(T.name); write(str(f / 'a.wav'), x, 0, 'pcm_f32le')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f / 'a.wav'), '-af', f'asetrate={int(R * k)},aresample={R},atempo={1 / k if 1 / k <= 2 else 2}' + ('' if 1 / k <= 2 else f',atempo={1 / k / 2}'), '-c:a', 'pcm_f32le', str(f / 'b.wav')], check=True)
    return read(str(f / 'b.wav'))
def tame(x, over=8):  # single tones above 1.4 kHz pressed down to what is beside them; the rest is left as it was
    N, H = 4096, 1024; w = np.hanning(N + 1)[:N]; p = np.r_[np.zeros(N), x, np.zeros(N)]; y = np.zeros(len(p)); lo = int(1400 * N / R)
    for i in range(0, len(p) - N, H):
        X = np.fft.rfft(p[i:i + N] * w); a = np.abs(X); wide = np.lib.stride_tricks.sliding_window_view(np.pad(a, 24, mode='edge'), 49); floor = np.median(wide, 1) * db(over)
        g = np.minimum(1, floor / (a + 1e-12)); g[:lo] = 1; y[i:i + N] += np.fft.irfft(X * g) * w
    return (y / 1.5)[N:N + len(x)]
foley = was('shared/audio/horror/foley.m4a'); cut = lambda a, n: foley[int(a * R):int((a + n) * R)]
wood = [cut(a, n) for a, n in ((.05, 1.047), (1.147, .99), (2.187, 1.254), (3.491, 1.425), (4.966, 1.401))]

# The red door: a heavy leaf that gives: slow wood, its own old creak more than two octaves down, and a groan of the frame under both.
old = was(S + 'redDoorCreak.m4a'); body = band(rate(old, .2), 60, 700, 3)[:4 * R]
grain = add((at(rate(wood[3], .5), -20), 0), (at(rate(wood[4], .55), -21), 1.35), (at(rate(wood[2], .5), -23), 2.1))
thud = was('shared/audio/sfx/dropThud.m4a')
door = add((at(band(grain, 70, 800, 3), -20), 0), (at(body, -25), 0), (at(band(rate(thud, .7), 40, 500), -22), 0))
put(S + 'redDoorCreak.m4a', band(np.tanh(at(door, -12) * 2.2), 50, 900, 3), end=.5)
# The scare's floorboard: other wood than the door now, short and low.
put(S + 'omenCreak.m4a', band(rate(wood[0], .6), 90, 900, 3), end=.3)
# The thermostat torn off: plaster and plastic an octave lower, a thud in the wall.
rip = was(S + 'thermostatRip.m4a')
put(S + 'thermostatRip.m4a', np.tanh(at(add((at(band(rate(rip, .42), 120, 2200, 2), -20), 0), (at(band(rate(thud, .85), 45, 600), -21), .02)), -10) * 1.6), long=.8, end=.25)
# Doors, the valve of a radiator, a window's old hinge: the same recordings, lower and without their edge.
put(S + 'doorOpen.m4a', band(slow(was(S + 'doorOpen.m4a'), .7), 60, 2000, 2))
put(S + 'radiatorTurn.m4a', add((at(band(slow(was(S + 'radiatorTurn.m4a'), .4), 120, 1800, 2), -20), 0), (at(band(slow(was(S + 'radiatorTurn.m4a'), .25), 80, 700, 2), -23), 0)))
put(S + 'windowOpen-1.m4a', band(tame(slow(was(S + 'windowOpen-1.m4a'), .6), 4), 50, 1500, 2))
# A ghost's ping: a low, soft knock on wood that hums on, where it was a glass bell at 3.2 kHz.
t = np.arange(int(1.1 * R)) / R
hum = sum(a * np.sin(2 * np.pi * h * t) * np.exp(-t * d) for h, a, d in ((294, 1, 4), (440, .5, 6), (147, .5, 5), (590, .15, 14)))
put(S + 'ghostPing.m4a', hum * np.minimum(1, t / .004), long=1.1, end=.2)
# Proprietara, getting up from her chair: the laughs were screams at 1 kHz. Her own laughs at the show (Xer's pick), far down in the chest.
for i, (g, k) in enumerate(((2, .56), (3, .5), (6, .53)), 1):
    x = rate(was(f'{G}giggle-{g}.m4a'), k); long = len(was(f'{G}laugh-{i}.m4a')) / R
    put(f'{G}laugh-{i}.m4a', band(np.tanh(at(band(x, 70, 1500, 3), -12) * 2.4), 70, 1900, 3), long=min(3.6, len(x) / R), end=.35)
# Only their single high tones out: the slammed door's metal, her show, two of Sebi's programmes.
for path in (G + 'slam.m4a', G + 'show.m4a', 'shared/audio/tv/sebi-tv-3.m4a', 'shared/audio/tv/sebi-tv-5.m4a'): put(path, tame(was(path), 3 if 'show' in path else 8), end=.01)
# A thin steady whine near the end of hearing, left in by a recording near a screen (14.05 kHz, 15.6 kHz): only that line is cut out, force and length stay.
for path, *lines in ((S + 'dropThud.m4a', 15615), (S + 'omenSlam.m4a', 14055), ('shared/audio/horror/hit.m4a', 14055), ('shared/adita/audio/S01_scare_hit.m4a', 14055),
                 ('shared/santas/film/sound.m4a', 15615), ('host/win/wake/audio/S03_postcredits_hit.m4a', 14055), ('host/win/win-cutscene.mp4', 14055, 15615)):
    was(path); f = pathlib.Path(T.name) / path.replace('/', '_')
    kbps = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', str(f)], capture_output=True, text=True, check=True).stdout.strip().strip(',')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-map', '0', '-c', 'copy', '-af', ','.join([f'bandreject=f={hz}:width_type=h:w=260' for hz in lines] * 3), '-c:a', 'aac', '-b:a', str(max(96000, int(kbps))), '-movflags', '+faststart', str(root / path)], check=True)
    print(path, lines, 'Hz out')
