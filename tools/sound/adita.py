# M-116 Part B: Adiță's two hits out of Xer's approved mixes, as loud as in the approved clips (loudest 100 ms). They play straight to the
# speakers at gain 1: never level them again. Run with any Python that has numpy (Blender's): tools/sound/adita.py [folder of the WAVs]
import sys, pathlib
from lib import *
src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/Volumes/Xer/Millenials/Ress/Art/Audio/Horror-M116/ready')
root = pathlib.Path(__file__).resolve().parents[2]
for name, out, level in (('hit-lift', 'shared/adita/audio/S01_scare_hit', -5.5), ('hit-after-credits', 'host/win/wake/audio/S03_postcredits_hit', -6.0)):
    x = at(read(str(src / f'{name}.wav'), 2), level)
    # Apple's encoder: ffmpeg's own goes 5 dB over the peak on these, and that crackles.
    write(str(root / f'{out}.m4a'), x, 256, 'aac_at')
    y = read(str(root / f'{out}.m4a'), 2)
    print(out, 'loud %.1f' % loud(y), 'peak %.1f' % peak(y), 'seconds %.2f' % (len(y) / R))
