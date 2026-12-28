"""M-163: a take (take.py, extract.py: numbers of a real face) solved onto one of our faces, whose shapes measure.py has measured one by one.
Run in MAIN/logs/m163: act.py <spec> [...]. Writes act-<spec>.json for pack-take.mjs. Units: distances between the outer eye corners."""
import json, sys
from pathlib import Path
import numpy as np
from scipy.optimize import lsq_linear
from scipy.signal import savgol_filter, medfilt

FPS = 30
# What each actor's face is at rest: read from his quiet pictures.
PRICE = dict(inner=.155, outer=.17, corner=-.80, width=.55, gap=.005, chin=-1.27, open=.31)
PLAYER_MOUTH = ['scared_mouth', 'viseme_D', 'viseme_B', 'frown_mouth']
# take, from (seconds into it), length, rest (None: its own first pictures), gains, caps of the shapes, `least`: set by hand, never less than this.
SPECS = {
    'cry': dict(who='sebi', take='cry2.json', start=1.12, seconds=4.15, rest=PRICE,
                brows=(['brows_scared', 'brows_up'], dict(inner=2.2, outer=1.2), [1.25, .8]),
                mouth=(['scared_mouth', 'viseme_D', 'viseme_B', 'frown'], dict(gap=.8, width=.8, corner=1., chin=.4), [.6, .6, .3, .6]),
                sag=-.075, least=dict(brows_scared=1.15, brows_up=.45, frown=.35), lid='left', shut=.12, heavy=.3),
}
for who, take, start in [('rada', 'fr2.json', .14), ('klax', 'fr2.json', .5), ('marica', '../m174/lift.json', .3), ('alex', '../m174/lift.json', .55)]:
    SPECS[f'cold-{who}'] = dict(who=who, take=take, start=start, seconds=1.63, rest=dict(PRICE, inner=.145, outer=.155) if 'fr2' in take else None,
                                brows=(['brows_scared', 'brows_up'], dict(inner=2.2, outer=1.5), [1.2, .8]),
                                mouth=(PLAYER_MOUTH, dict(gap=.9, width=.8, corner=1., chin=.4), [.35, .3, .3, .6]),
                                sag=-.01, least=dict(brows_scared=.95, eyes_wide=.6, frown_mouth=.3), lid='both', shut=.1)


def solve(name):
    c = SPECS[name]
    response = json.loads(Path(f'response-{c["who"]}.json').read_text())
    take = json.loads(Path(c['take']).read_text())
    rows, fps = take['rows'], take['fps']
    at = np.array([i for i, r in enumerate(rows) if r])
    times = (c['start'] + np.arange(round(c['seconds']*FPS))/FPS)*fps
    assert times[0] >= at[0] and times[-1] <= at[-1], (name, times[0], times[-1], at[0], at[-1])
    every = np.arange(len(rows))
    curve = lambda key: np.interp(every, at, [rows[i][key] for i in at])
    sample = lambda v: np.interp(times, every, v)
    effect = lambda shape, key: response[shape][key] - response['neutral'][key]
    rest = c['rest'] or {k: float(np.median(curve(k)[at[0]:at[0]+4])) for k in ('inner', 'outer', 'corner', 'width', 'gap', 'chin')}
    weight = dict(inner=30, outer=22, gap=28, width=9, corner=14, chin=4)

    def fit(shapes, gains, caps):
        A = [[effect(s, k)*weight[k] for s in shapes] for k in gains]
        T = np.array([sample(savgol_filter(medfilt(curve(k), 3), 7, 2) - rest[k] + (c['sag'] if k == 'corner' else 0))*g*weight[k] for k, g in gains.items()])
        A = np.vstack([A, .3*np.eye(len(shapes))])
        w = np.array([lsq_linear(A, np.r_[d, np.zeros(len(shapes))], bounds=(0, caps)).x for d in T.T])
        return dict(zip(shapes, np.clip(savgol_filter(w, 5, 1, axis=0), 0, caps).T))

    out = {**fit(*c['brows']), **fit(*c['mouth'])}
    gap = curve('left') if c['lid'] == 'left' else (curve('left')+curve('right'))/2
    wide = rest.get('open', float(np.median(gap[at[0]:at[0]+8])))
    # Lids: how far they are down against his open eye. Below .12 it is noise. A blink is stretched to fully shut.
    down = np.clip((wide - gap)/(wide - c['shut']), 0, 1)
    down = sample(np.where(down < .12, 0, down))
    if c['lid'] == 'both' and down.max() > .45:
        down = np.clip(down/down.max(), 0, 1)**1.4
    # Raised brows pull his lids apart, so the squeeze goes past 1; `heavy`: set by hand, never opener than this.
    if c['lid'] == 'left': down = np.maximum(c['heavy'], savgol_filter(down, 5, 1)*1.2).clip(0, 1.2)
    out['blink_L'] = out['blink_R'] = down*(1 if c['who'] == 'sebi' else 1.5)
    out['eyes_wide'] = np.clip(sample(savgol_filter(gap - wide, 7, 1))*9, 0, .95)
    for shape, least in c['least'].items(): out[shape] = np.maximum(out[shape], least)
    out['eyes_wide'] = out['eyes_wide']*(1-np.minimum(1, down))
    # The head: only how it shakes and nods, against its own slow way; where it points is the scene's.
    def shake(key):
        v = savgol_filter(medfilt(curve(key), 3), 7, 2)
        return sample(v - savgol_filter(v, min(41, len(v)//2*2-1), 1))
    head = [np.clip(shake(k)*.6, -5, 5) for k in ('pitch', 'yaw', 'roll')]
    frames = [dict(head=[round(float(h[i]), 2) for h in head], eye=[0, 0], s={k: round(float(v[i]), 3) for k, v in out.items()}) for i in range(len(times))]
    Path(f'act-{name}.json').write_text(json.dumps(dict(fps=FPS, frames=frames)))
    print(name, len(frames)); [print('  ', k.ljust(13), np.round(v[::6], 2)) for k, v in [*out.items(), ('nod', head[0])] if k != 'blink_R']


for name in sys.argv[1:] or SPECS: solve(name)
