# M-116: the steps in the filmed scenes. The mixes were made with the first two recordings only: those are taken out of the finished file,
# and Sebi's own slides put on his feet's contacts, in the room's echo. `python film.py [check]`, from the repository's root, on files as
# they are in git before M-116 (it stops if it does not find the old steps).
import re, subprocess, sys
from lib import *
A = 'shared/audio/'
src = open('shared/sprites.ts').read()
def takes(name): return [tuple(map(float, p)) for p in re.findall(r'\[([\d.]+), ([\d.]+)\]', re.search(name + r': (\[\[.*?\]\])', src).group(1))]
sheet = read(A + 'horror/steps.m4a'); room = read(A + 'horror/echo-room.m4a', 2); room /= np.sqrt((room ** 2).sum(0).mean())
old = [read(A + f'sfx/footstep-{i}.m4a') for i in (1, 2)]
def pan(x, p): return np.stack([x * min(1, 1 - p), x * min(1, 1 + p)], 1)
def lay(b, t, x):
    i = int(round(t * R)); x = x[:len(b) - i]; b[i:i + len(x)] += x
def conv(x, ir): n = len(x) + len(ir); return np.stack([np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir[:, c], n), n) for c in (0, 1)], 1)
def swap(path, out, kbps, drive, was, new, name='sebiWood'):
    y = read(path, 2); full = 32000 / 32767
    u = np.arctanh(np.clip(y / full, -.9999, .9999)) / drive
    clean = u.copy()
    for k, (t, g, p) in enumerate(was):
        a = old[k % 2] * g; i = int(round(t * R)); hs, hu = band(a, 2000), band(u[i:i + len(a), 0], 2000)
        like = (hs * hu).sum() / np.sqrt((hs ** 2).sum() * (hu ** 2).sum())
        assert like > .1, f'{path}: no old step at {t} ({like:.2f})'
        lay(clean, t, -pan(a, p))
    b = clean.copy(); all_ = takes(name)
    for i, (t, level, p, top, wet) in enumerate(new):
        s, d = all_[i % len(all_)]; x = band(fade(sheet[int(s * R):int((s + d) * R)], .002, .03), 0, top)
        # The foot's weight lands on the contact: the takes begin .1 s of nothing at most before it.
        x = x * db(level + 20); hit = int(np.argmax(np.abs(x))) / R
        lay(b, t - hit + .02, pan(x, p)); lay(b, t - hit + .02, conv(x, room) * db(wet - 5))
    z = np.tanh(b * drive) * full
    for t, level, *_ in new: i = int((t - .06) * R); print(f'  {t:6.2f} s: was {loud(y[i:i + 12000]):.1f}, without {loud(np.tanh(clean[i:i + 12000] * drive)):.1f}, now {loud(z[i:i + 12000]):.1f} (step {level})')
    if out: write(out, z if CH[path] == 2 else z.mean(1), kbps)
MORNING, OPENING = 'host/losing/audio/morning.m4a', 'host/opening/audio/sfx.m4a'
CH = {MORNING: 2, OPENING: 1}
go = 'check' not in sys.argv
# Where the old ones are, to the millisecond, and how loud: measured in the finished files. In: from the hall into the room, then beside the bed of the sofa; out again and away. Levels, sides and walls of the clip Xer chose.
swap(MORNING, go and MORNING, 160, 1.1,
     [(t, .4 * .96, -.2) for t in (5.35, 5.72, 6.08, 6.44, 6.8)] + [(t + (-.0006 if k % 2 else .0006), (.36 - .05 * k) * .94, -.15) for k, t in enumerate((14.2, 14.56, 14.92, 15.28, 15.64))],
     [(5.35, -41, -.5, 1500, -3), (5.72, -39, -.45, 3500, -6), (6.08, -36, -.35, 12000, -12), (6.44, -35, -.2, 16000, -13), (6.8, -34, 0, 18000, -13), (7.05, -39, .05, 18000, -13),
      (14.2, -34, .3, 18000, -13), (14.56, -35, .15, 16000, -12), (14.95, -37, -.1, 9000, -10), (15.33, -40, -.2, 4000, -6), (15.7, -43, -.25, 1800, -3)])
# Three steps to the thermostat, with the camera beside it.
swap(OPENING, go and OPENING, 88, 1.15, [(8.77 + i * .36, .5 * .902, 0) for i in range(3)], [(8.82, -37, 0, 18000, -12), (9.15, -36, 0, 18000, -13), (9.48, -37, 0, 18000, -13)])
