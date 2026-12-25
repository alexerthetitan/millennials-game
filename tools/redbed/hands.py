"""M-117: hands and forearms out of the own thighs and belly, for each body after its motion was fitted to it. pack.py calls free().
What is inside is found on the clothes as the game draws them (worn.mjs), frame by frame; the wrist is pushed out of the thighs towards their front and out of the
belly forwards, the elbow outwards, as much as the worst point needs, spread over the pictures around it; the hand keeps to what a wrist can do."""
import json, os
import numpy as np
from g import *

GIVE = .012     # metres of a forearm that stay inside: cloth gives
LIFT = .006     # a hand lies on the cloth, this far clear of it: a palm is only 3 cm thick, and in the cloth it is loose fingers
PASSES = int(os.environ.get('PASSES', 24))
# Seated, each hand lies on its own thigh towards the knee, palm down, until it pushes off there to get up. Film seconds: goes, is there,
# goes back into the motion, is back; how far down the thigh the wrist is, how far off its bone, how far the fingers point inwards.
ON_KNEE, DOWN, OFF, INWARDS = (13.2, 14.6, 18.0, 19.1), .56, .105, .22

class Skin:
    def __init__(s, base, g):
        raw = np.fromfile(base + '.bin', np.float32); get = lambda r, w: raw[r[0]:r[0] + r[1]].reshape(-1, w)
        V, B, W, T, D, o = [], [], [], [], [], 0
        for p in json.load(open(base + '.json')):
            if any(x in p['name'] for x in ('Eyes', 'Mouth', 'Hair', 'Hat', 'Face', 'Bracelet')): continue
            v = np.c_[get(p['at'], 3), np.ones(p['at'][1] // 3)]; ib = get(p['bind'], 16).reshape(-1, 4, 4).transpose(0, 2, 1)
            j = get(p['joint'], 4).astype(int); w = get(p['weight'], 4); w = w / w.sum(1, keepdims=True); ids = np.array([g.ix[b] for b in p['bones']])
            V.append(np.einsum('vkab,vb->vka', ib[j][:, :, :3], v)); B.append(ids[j]); W.append(w); T.append(get(p['index'], 3).astype(int) + o); o += len(v)
        s.v, s.b, s.w, s.tri = np.concatenate(V), np.concatenate(B), np.concatenate(W), np.concatenate(T)
        top = s.b[np.arange(len(s.b)), s.w.argmax(1)]; s.part = np.array([part(g.name[i]) for i in top])
        # Points that lie on each other are one, for the normals.
        rest = s.at(*g.fk(), np.arange(len(s.v)))[0]; s.rest = rest
        _, s.one = np.unique(np.round(rest * 2500).astype(int), axis=0, return_inverse=True); s.one = s.one.ravel()
    def at(s, R, P, m):
        b = s.b[m]; x = qr(R[:, b], s.v[m][None]) + P[:, b]
        return (x * s.w[m][None, :, :, None]).sum(2)

def part(n):
    side = 'Left' if n.startswith('Left') else 'Right' if n.startswith('Right') else ''
    if 'LowerArm' in n: return side + 'Forearm'
    if 'Hand' in n or any(x in n for x in ('Thumb', 'Index', 'Middle', 'Ring', 'Little')): return side + 'Hand'
    if 'Arm' in n or 'Shoulder' in n: return 'Arm'
    if 'UpperLeg' in n: return side + 'Thigh'
    if 'Leg' in n or 'Foot' in n or 'Toe' in n: return 'Low'
    if n in ('Neck', 'Head', 'LeftEye', 'RightEye', 'Jaw'): return 'Head'
    return 'Trunk'

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def blur(x, s):
    k = int(3 * s) + 1; w = np.exp(-.5 * (np.arange(-k, k + 1) / s) ** 2); w /= w.sum()
    return np.convolve(np.pad(x, k, 'edge'), w, 'valid')
def spread(x, reach=2, s=1.6):
    p = np.pad(x, reach, 'edge'); return blur(np.max([p[i:i + len(x)] for i in range(2 * reach + 1)], 0), s)

def free(who, names, q, hips, skins, fps, start, say=lambda x: print(x, flush=True)):
    """q[n, bones, 4] and hips[n, 3] as they go into the film; returns q with other arms from `start` seconds on."""
    g = G(f'../../shared/players/tv/{who}.glb'); u = g.ix; skin = Skin(f'{skins}/skin-{who}', g); n = len(q); f0 = int(start * fps)
    J = [u[b] for b in names]; r = np.repeat(g.r[None], n, 0); r[:, J] = q; t = np.repeat(g.t[None], n, 0); t[:, u['Hips']] = hips
    R0, P0 = g.fk(); R0, P0 = R0[0], P0[0]; R, P = g.fk(r, t); W0R, W0P = R.copy(), P.copy()
    base = r.copy(); frames = np.arange(f0, n)
    hard = np.flatnonzero(np.isin(skin.part, ['LeftThigh', 'RightThigh', 'Trunk'])); inner = np.full(len(skin.v), -1); inner[hard] = np.arange(len(hard))
    tri = skin.tri[(inner[skin.tri] >= 0).all(1)]; tri = inner[tri]; one = skin.one[hard]
    # The clothes as the game shapes them (worn.mjs), up to 18 cm from the plain skin.
    Hx = np.fromfile(f'{skins}/worn-{who}.bin', np.float32).reshape(-1, len(skin.v), 3)[-len(frames):, hard].astype(float); N = np.zeros_like(Hx)
    fn = np.cross(Hx[:, tri[:, 1]] - Hx[:, tri[:, 0]], Hx[:, tri[:, 2]] - Hx[:, tri[:, 0]])
    for k in range(len(frames)):
        acc = np.zeros((one.max() + 1, 3))
        for c in range(3): np.add.at(acc, one[tri[:, c]], fn[k])
        N[k] = unit(acc[one])
    solid = Hx[:, tri].astype(np.float32)
    # Enough of them to know what is inside: evenly, one of each place.
    some = np.unique(one, return_index=True)[1]; some = some[np.linspace(0, len(some) - 1, min(len(some), 3000)).astype(int)]
    Hx, N = Hx[:, some].astype(np.float32), N[:, some].astype(np.float32); Hs = (Hx ** 2).sum(2); trunk = skin.part[hard][some] == 'Trunk'
    def inside(k, X):
        """Which of the points the closed skin of picture k goes around (the winding number, as the animation checker has it)."""
        v = solid[k][None] - X[:, None, None].astype(np.float32); A, B, C = v[:, :, 0], v[:, :, 1], v[:, :, 2]; a, b, c = (np.sqrt((x * x).sum(2)) for x in (A, B, C))
        up = (A * np.cross(B, C)).sum(2); return np.abs(np.arctan2(up, a * b * c + (A * B).sum(2) * c + (B * C).sum(2) * a + (C * A).sum(2) * b).sum(1) / (2 * np.pi)) >= .5
    turn = lambda b, v: qr(qm(W0R[:, u[b]], qi(R0[u[b]])[None]), v)
    front = unit(turn('LeftUpperLeg', [0, 0, 1.]) + turn('RightUpperLeg', [0, 0, 1.])); ahead = turn('Hips', [0, 0, 1.])
    for side, sign in (('Left', 1.), ('Right', -1.)):
        a, b, c = (u[side + x] for x in ('UpperArm', 'LowerArm', 'Hand')); out = turn('Hips', [sign, 0, 0]); l1 = np.linalg.norm(P0[b] - P0[a]); l2 = np.linalg.norm(P0[c] - P0[b])
        # Out of the thigh on the side where the arm came in, rather to its front.
        hip, knee = W0P[:, u[side + 'UpperLeg']], W0P[:, u[side + 'LowerLeg']]; bone = unit(knee - hip); low = .5 * W0P[:, b] + .5 * W0P[:, c] - hip
        way = unit(low - (low * bone).sum(1, keepdims=True) * bone); way = np.stack([blur(way[:, i], 2.5) for i in range(3)], 1)
        sec = np.arange(n) / fps; sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); a0, a1, a2, a3 = ON_KNEE
        rest = sm((sec - a0) / (a1 - a0)) * (1 - sm((sec - a2) / (a3 - a2)))
        way = unit(way * (1 - rest)[:, None] + front * rest[:, None])
        lap = hip + (knee - hip) * DOWN + front * OFF + out * .02; C0 = W0P[:, c] * (1 - rest)[:, None] + lap * rest[:, None] + front * (.05 * np.sin(np.pi * rest))[:, None]
        # How it lies there: the fingers down the thigh, the palm on it.
        palm0 = np.cross(unit(P0[u[side + 'MiddleProximal']] - P0[c]), P0[u[side + 'IndexProximal']] - P0[u[side + 'LittleProximal']]); f0_ = unit(P0[u[side + 'MiddleProximal']] - P0[c]); p0_ = unit(palm0 - (palm0 @ f0_) * f0_) * (1 if palm0[1] < 0 else -1)
        fT = unit(bone - INWARDS * out); up_ = unit(front - (front * fT).sum(1, keepdims=True) * fT); lies0 = qbetween(np.repeat(f0_[None], n, 0), fT); have = qr(lies0, p0_)
        ang = np.arctan2((np.cross(have, -up_) * fT).sum(1), (have * -up_).sum(1)); LIES = qm(qm(qaa(fT, ang), lies0), np.repeat(R0[c][None], n, 0))
        dl = unit(way + .3 * front + .15 * out); de = unit(out + .25 * ahead)
        mine = {k: (lambda m: m[np.linspace(0, len(m) - 1, min(len(m), 260 if k == 'Hand' else 160)).astype(int)])(np.flatnonzero(skin.part == side + k)) for k in ('Hand', 'Forearm')}
        pts = np.concatenate([mine['Hand'], mine['Forearm']]); isHand = np.arange(len(pts)) < len(mine['Hand'])
        # How far along the forearm a point is: what is near the elbow moves the elbow.
        ax = unit(P0[c] - P0[b]); along = np.clip(((skin.rest[pts] - P0[b]) @ ax) / l2, 0, 1)
        leg, belly, elbow = np.zeros(n), np.zeros(n), np.zeros(n)
        fdir0 = unit(P0[c] - P0[b])
        mid = [u[side + x] for x in ('IndexProximal', 'MiddleProximal', 'LittleProximal')]
        for step in range(PASSES + 1):
            s_leg, s_belly, s_elbow = spread(leg), spread(belly), spread(elbow)
            for s in (s_leg, s_belly, s_elbow): s[:f0] = 0; s[f0:] *= np.clip(np.arange(n - f0) / (.4 * fps), 0, 1)
            A = W0P[:, a]; E0 = W0P[:, b] + (out * .10 - ahead * .06) * rest[:, None]; C = C0 + dl * s_leg[:, None] + ahead * s_belly[:, None]; E = E0 + de * s_elbow[:, None] + dl * (.5 * s_leg)[:, None]
            v = C - A; d = np.linalg.norm(v, axis=1); dd = np.minimum(d, (l1 + l2) * .995); v = v / d[:, None]; C = A + v * dd[:, None]
            pl = E - A; pl = unit(pl - (pl * v).sum(1, keepdims=True) * v); x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd); h = np.sqrt(np.maximum(l1 * l1 - x * x, 1e-8)); B = A + v * x[:, None] + pl * h[:, None]
            q1 = qbetween(W0P[:, b] - A, B - A); Ra = qm(q1, W0R[:, a]); q2 = qbetween(qr(q1, W0P[:, c] - W0P[:, b]), C - B); Rb = qm(q2, qm(q1, W0R[:, b]))
            # The hand: half of the forearm's turn, then sideways no further than a wrist goes.
            whole = qm(q2, q1); one_ = np.tile([0, 0, 0, 1.], (n, 1)); Rc = qslerp(qm(qslerp(one_, whole, np.full(n, .5)), W0R[:, c]), LIES, rest)
            moved = np.clip((s_leg + s_belly + s_elbow + rest) / .02, 0, 1)
            rel = qm(qm(Rc, qi(R0[c])[None]), one_); fing = qr(rel, unit(P0[mid[1]] - P0[c])); thumb = qr(rel, unit(P0[mid[0]] - P0[mid[2]])); thumb = unit(thumb - (thumb * fing).sum(1, keepdims=True) * fing); palm = np.cross(fing, thumb)
            fore = unit(C - B); sidew = np.arctan2(-(fore * thumb).sum(1), (fore * fing).sum(1)); over = sidew - np.clip(sidew, -np.radians(32), np.radians(32))
            sgn = 1 if True else -1; Rc = qm(qaa(palm, -over * sgn * moved), Rc)
            r = base.copy(); r[:, a] = qm(qi(R[:, g.par[a]]), Ra); r[:, b] = qm(qi(Ra), Rb); r[:, c] = qm(qi(Rb), Rc)
            on = np.clip((s_leg + s_belly + s_elbow + rest) / .004, 0, 1); r = np.where((on > 0)[:, None, None], qslerp(base, r, np.repeat(on[:, None], r.shape[1], 1)), base)
            Rn, Pn = g.fk(r[f0:], t[f0:]); X = skin.at(Rn, Pn, pts); deep = np.zeros((len(frames), len(pts))); inT = np.zeros_like(deep, bool)
            for k in range(len(frames)):
                Y = X[k].astype(np.float32); D = Hs[k][None] - 2 * Y @ Hx[k].T; near = D.argmin(1); d2 = np.linalg.norm(Y - Hx[k][near], axis=1); s_ = -((X[k] - Hx[k][near]) * N[k][near]).sum(1)
                maybe = np.flatnonzero((s_ > np.where(isHand, 0, GIVE)) & (d2 < .13) & (isHand | (along >= .3)))
                if len(maybe): s_[maybe[~inside(k, X[k][maybe])]] = 0
                deep[k] = np.where((s_ > 0) & (d2 < .13), s_, 0); inT[k] = trunk[near]
            deep[:, ~isHand & (along < .3)] = 0; hand, arm = deep[:, isHand].max(1), deep[:, ~isHand].max(1)
            if step in (0, PASSES): say(f'{who} {side}: hand {hand.max() * 100:.1f} cm at {(f0 + hand.argmax()) / fps:.2f}, forearm {arm.max() * 100:.1f} cm at {(f0 + arm.argmax()) / fps:.2f}; pushed leg {s_leg.max():.3f} belly {s_belly.max():.3f} elbow {s_elbow.max():.3f}; sideways {np.degrees(np.abs(sidew[f0:] * 1).max()):.0f}')
            if step == PASSES:
                for nm, x in (('hand', hand), ('forearm', arm)): say('   ' + nm + ' ' + ' '.join(f'{(f0 + k) / fps:.1f}:{x[k] * 100:.0f}' for k in range(0, len(x), 4)))
                break
            need = np.where(isHand, np.where(deep > 0, deep + LIFT, 0), np.maximum(deep - GIVE, 0)); w = np.where(isHand, 1, along)
            need[:, ~isHand & (along < .3)] = 0   # there it is in the sleeve
            leg[f0:] += .5 * (need * w * ~inT).max(1); belly[f0:] += .4 * (need * w * inT).max(1); elbow[f0:] += .5 * (need * (1 - np.where(isHand, 1, along))).max(1)
            for x, most in ((leg, .36), (belly, .2), (elbow, .14)): np.minimum(x, most, out=x)
        base = r
    return base[:, J]
