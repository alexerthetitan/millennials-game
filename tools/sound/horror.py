# M-116: builds the horror sound files of shared/audio/horror and the table shared/sprites.ts from the sources Xer approved.
#   /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/sound/horror.py "<folder of the sources>"
# The sources are sound-library PREVIEWS: private play only, replace before any public release (and never copy them out of this project).
# Every take stands at -20 dBFS in its loudest 100 ms, like the rest of the game's files.
import sys, os, glob, shutil
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
H = sys.argv[1] + '/'; ROOT = os.path.join(os.path.dirname(__file__), '../../shared/'); OUT = ROOT + 'audio/horror/'
os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(23)
def one(pattern):
    found = sorted(glob.glob(H + pattern)); assert len(found) == 1, (pattern, found); return found[0]
def sound(name, a=0, b=None): x = read(one(f'sounds/*{name}.m4a')); return x[int(a * R):None if b is None else int(b * R)]
def steps(*patterns):  # one step per file, cut at its attack
    out = []
    for p in patterns:
        for f in sorted(glob.glob(f'{H}steps/foley-step-{p}.mp3')):
            x = read(f); x = x - x.mean(); e = np.abs(x); on = max(0, np.argmax(e > e.max() * .12) - int(.012 * R))
            out.append(fade(x[on:on + int(.45 * R)], .004, .12))
    assert len(out) >= 4, patterns; return out
two = lambda shoe, floor: steps(f'{shoe}-{floor}-single-left-*', f'{shoe}-{floor}-single-right-*')
stair = lambda shoe: steps(f'{shoe}-concrete-single-stair-up-*', f'{shoe}-concrete-single-stair-down-*')
P = dict(sneakerWood=two('sneaker', 'wood-parquet'), sneakerStone=two('sneaker', 'concrete'), sneakerStair=stair('sneaker'),
    leatherWood=two('leather-shoes', 'wood-parquet'), leatherStone=two('leather-shoes', 'concrete'), leatherStair=stair('leather-shoes'),
    bootWood=two('dress-boots', 'wood-parquet'), bootStone=two('dress-boots', 'concrete'), bootStair=stair('dress-boots'),
    tile=steps('tile-leather-shoes-*'), carpet=steps('carpet-leather-shoes-*'))
heavy, clap, bare = steps('soft-stomping-*'), steps('barefoot-clap-*'), [sound(f'sneak-single-{s}-0{i}') for i in (1, 2, 3) for s in ('left', 'right')]
def sebi(floor, i):  # open slides: the weight, the sole, then the sole slapping back on his heel
    y = add((at(rate(heavy[i % len(heavy)], .85), -20), 0), (at(floor[i % len(floor)], -24), .004), (at(rate(clap[i % 8], .86), -27), .02),
        (at(rate(clap[(i + 3) % 8], 1.05), -31), rng.uniform(.15, .19)))
    c = db(loud(y) + 14); return fade(np.tanh(y / c) * c, .002, .1)
for name, floor in (('Wood', 'sneakerWood'), ('Stone', 'sneakerStone'), ('Tile', 'tile'), ('Carpet', 'carpet')): P['sebi' + name] = [sebi(P[floor], i) for i in range(8)]
def plush(i):  # a felt foot: a soft thump and the cloth
    n = int(.24 * R); x = sound(f'pillow-shake-0{(1, 3, 5)[i % 3]}', .1, .75); a = band(warm(rate(x, 1.25), 3), 110)[:n]
    a = a * np.exp(-np.arange(len(a)) / R * 11); return fade(add((at(a, -20), 0), (at(bare[i % 6][:int(.45 * R)], -25), 0)), .004, .08)
P['plush'] = [plush(i) for i in range(6)]
half = read(one('ready/half-laugh.m4a')); hum = read(one('ready/hum-bathroom.m4a'))
F = dict(creak=[sound(f'wood-creak-only-0{i}') for i in (1, 2, 4, 6, 8)], bare=bare, breath=[sound('breath-male-deep-01')], gasp=[sound('breath-male-constricted-01', 0, 1.7)],
    thud=[warm(sound('impact-distant-01', .3, 4.5), 10)], slide=[sound('slide-slow-04', .2, 2.4)], chuckle=[read(one('ready/chuckle.m4a'))], halfLaugh=[half],
    hum=[hum], voices=[read(one('ready/voices-a.m4a')), read(one('ready/voices-b.m4a'))])
GUARD = .05  # silence between takes: a decoder that keeps the encoder's first 21 ms still plays the right one
def sprite(name, groups, kbps):
    y, table, t = [np.zeros(int(GUARD * R))], {}, GUARD
    for group, takes in groups.items():
        table[group] = []
        for x in takes:
            x = at(fade(x, .003, .03), -20)
            if peak(x) > -1.5: x = at(np.tanh(x / .7) * .7, -20)  # a hard click of a heel, rounded off
            assert peak(x) < 0, (group, peak(x))
            table[group].append((round(t, 4), round(len(x) / R, 3))); y += [x, np.zeros(int(GUARD * R))]; t += len(x) / R + int(GUARD * R) / R
    write(OUT + name + '.m4a', np.concatenate(y), kbps); print(name, '%.1f s' % t, os.path.getsize(OUT + name + '.m4a') // 1024, 'KB'); return table
tables = dict(steps=sprite('steps', P, 56), foley=sprite('foley', F, 56))
with open(ROOT + 'sprites.ts', 'w') as f:
    f.write('// M-116: made by tools/sound/horror.py, do not edit: where each take lies in its file, [start, length] in seconds.\n')
    for name, table in tables.items():
        f.write(f'export const {name.upper()} = {{\n')
        for group, takes in table.items(): f.write(f"  {group}: [{', '.join(f'[{a:g}, {b:g}]' for a, b in takes)}],\n")
        f.write('} as const;\n')
# The quiet under everything, from act 3 on: a stretch for shared/sound.ts's loop() (it makes the seam), -20 dBFS as a whole.
bed = read(one('ready/bed-60s*'), 2)[int(4 * R):int(42 * R)]; bed = bed * db(-20 - rms(bed)); assert peak(bed) < -1, peak(bed)
write(OUT + 'bed.m4a', bed, 64); print('bed peak %.1f' % peak(bed))
for name in ('hall', 'room', 'bathroom'): shutil.copyfile(one(f'ready/echo-{name}.m4a'), f'{OUT}echo-{name}.m4a')
hit = read(one('ready/hit-4.m4a'), 2); write(OUT + 'hit.m4a', hit, 128); print('hit loud %.1f peak %.1f' % (loud(hit), peak(hit)))
# Low sounds with overtones: a phone's speaker has nothing under about 300 Hz.
beat = read(one('ready/heartbeat-overtones.m4a')); write(OUT + 'heartbeat.m4a', at(beat, -20), 64)
for name, k in (('powerCut', 8), ('bloodHit', 8), ('redDoorHum', 10)):
    x = read(f'{ROOT}audio/sfx/{name}.m4a'); y = at(fade(warm(x, k), .001, .02), loud(x)); y = y * min(1, db(-1 - peak(y)))
    write(f'{OUT}{name}.m4a', y, 64); lo = lambda v: loud(band(v, 300, order=4)); print(name, 'over 300 Hz: %.1f -> %.1f' % (lo(x), lo(y)), 'loud %.1f' % loud(y))
