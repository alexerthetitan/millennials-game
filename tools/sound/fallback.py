# M-116: the new steps in the fallback videos of the morning and of the opening: both hold the old scene sound exactly, so the difference
# between the old one and the new one (tools/sound/film.py) goes on top. It starts from commit 7f445ea's files each time.
# (M-159: the opening's pictures are newer now, tools/sound/open-film.mjs: this would bring the old ones back.)
# Run: tools/sound/fallback.py   (Blender's Python; needs git and ffmpeg)
import subprocess, pathlib, tempfile
from lib import *
root = pathlib.Path(__file__).resolve().parents[2]
for video, sound, lag in (('host/losing/lose_cutscene.mp4', 'host/losing/audio/morning.m4a', 0), ('host/opening/intro_fallback.mp4', 'host/opening/audio/sfx.m4a', 239)):
    with tempfile.TemporaryDirectory() as t:
        def before(path, name):
            (pathlib.Path(t) / name).write_bytes(subprocess.run(['git', '-C', str(root), 'show', '7f445ea:' + path], capture_output=True, check=True).stdout)
            return f'{t}/{name}'
        film = before(video, 'film.mp4'); y, old, new = read(film, 2), read(before(sound, 'old.m4a'), 2), read(str(root / sound), 2)
        n = min(len(old), len(new), len(y) - lag); d = new[:n] - old[:n]; y = y.copy()
        # In the treble, where the song is not in the way. 1: the old steps are all there, 0: gone.
        steps = band(old[:n] - new[:n], 1500)
        there = lambda: float((band(y[lag:lag + n] - new[:n], 1500) * steps).sum() / (steps ** 2).sum())
        was = there(); y[lag:lag + n] += d
        print(video, 'the steps before %.2f, after %.2f' % (was, there()), 'peak %.1f' % peak(y))
        write(f'{t}/new.m4a', y, 160, 'aac_at')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', film, '-i', f'{t}/new.m4a', '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', str(root / video)], check=True)
