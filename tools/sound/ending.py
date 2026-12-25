# M-116: the winning scene's films out of the approved master, with the live scene's sound: his face at his second step, the new steps, the new hit.
#   host/win/win-cutscene.mp4 (the TV's fallback), client/film/win.mp4 and win.m4a (the players' pages)
# Run: tools/sound/ending.py MASTER.mp4 PATCH.png LIVE.wav   (Blender's Python; needs ffmpeg)
#   MASTER: ending_full_v9.mp4 (81.1 s). PATCH: 230x60 of the master at 20,640 without its key hint (M-114). LIVE: the TV page's sound from
#   before the scene to its end, recorded without the hit (four players); it is laid on the master by its song.
import sys, os, subprocess, pathlib, tempfile
from lib import *
master, patch, live = sys.argv[1:4]
root = pathlib.Path(__file__).resolve().parents[2]
CUT, TO, FRAMES, HIT = 2032, 2082, 2433, 26.4 + 26.5 + 14.83  # frames of the master, 30 a second (host/win/timeline.ts, wake/data.ts)
seconds = (FRAMES - (TO - CUT)) / 30
old, x = read(master, 2), read(live, 2)
# Where the scene begins in the recording: both have the same song.
a, b = 3 * R, 8 * R; ref = old[a:b].mean(1); hay = x[:20 * R].mean(1); n = len(ref) + len(hay)
c = np.fft.irfft(np.fft.rfft(hay, n) * np.conj(np.fft.rfft(ref, n)), n)[:len(hay) - len(ref)]
start = int(np.argmax(np.abs(c))) - a
part = hay[start + a:start + b]; same = float((part * ref).sum() / np.sqrt((part ** 2).sum() * (ref ** 2).sum()))
print('scene begins at %.3f s, likeness %.3f' % (start / R, same)); assert same > .8
y = np.zeros((round(seconds * R), 2)); got = x[max(0, start):max(0, start) + len(y) - max(0, -start)]; y[max(0, -start):max(0, -start) + len(got)] = got
# The pages play the film at MIX.film, after the live master (.9): so everything is as loud as in the scene.
y /= .7
y = fade(y, .005, .3)
# The files cannot go as far over it all as the live hit does: from his waking up on, everything else is a little softer, evenly.
w = round(52.9 * R); y[w:] *= db(-2.6)
i = round(HIT * R); hit = read(str(root / 'host/win/wake/audio/S03_postcredits_hit.m4a'), 2)
before = loud(y[i - 2 * R:i - 480]); y[i:i + len(hit)] += hit[:len(y) - i]
top = np.abs(y); y = np.where(top > .8, np.sign(y) * (.8 + .12 * np.tanh((top - .8) / .12)), y)
print('hit %.1f, loudest of the 2 s before it %.1f, peak %.1f' % (loud(y[i:i + R]), before, peak(y)))
def run(*args): subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, args)], check=True)
film = root / 'client/film'
with tempfile.TemporaryDirectory() as t:
    sound = os.path.join(t, 'win.m4a'); write(sound, y, 192, 'aac_at'); write(str(film / 'win.m4a'), y, 72, 'aac_at')
    print('phones: peak %.1f' % peak(read(str(film / 'win.m4a'), 2)), 'TV: peak %.1f' % peak(read(sound, 2)))
    keep = f"select='lt(n,{CUT})+gte(n,{TO})',setpts=N/30/TB"
    x264 = ['-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-r', 30, '-g', 60]
    run('-i', master, '-i', sound, '-filter_complex', f'[0:v]{keep}[v]', '-map', '[v]', '-map', '1:a', *x264, '-crf', 22, '-c:a', 'copy', root / 'host/win/win-cutscene.mp4')
    run('-i', master, '-loop', 1, '-i', patch, '-filter_complex', f"[0:v][1:v]overlay=20:640:enable='between(n,852,1602)':shortest=1,{keep},scale=960:540[v]", '-map', '[v]', *x264, '-an', '-crf', 28, film / 'win.mp4')
