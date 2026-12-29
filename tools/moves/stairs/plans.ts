// M-166: what the two of them do on the stairs. Two shots: `first` (the lower flight and its half-landing) and `last` (the upper flight and the landing).
import { A, S, V, Q, X, type Fig, type P, type Side, type Step, type Plan, arm, leg, clamp, gait, mix, mixn, on, pos, put, reach, read, sm, spun, take } from './scene.ts'; import * as THREE from 'three';
export { A, S, V, Q, X, arm, clamp, gait, mix, mixn, on, pos, reach, sm, spun, take, type Side, type Step } from './scene.ts';
export type End = 'over' | 'taken' | 'flees' | 'kicks';
/** Seconds on the timeline of `last`: the toe catches, they are over it, or down; he has them. */
export const T = { from: -1.25, trip: .06, parts: .56, falls: .7, taken: 1.42, end: 3 } as const;
const s = (t: number, foot: Side, level: number, more: Partial<Step> = {}): Step => ({ t, foot, ...on(level), w: level < 10 ? 1 : .6, ...more }), flat = (t: number, foot: Side, z: number, more: Partial<Step> = {}, y = 0): Step => ({ t, foot, z, y, w: 0, ...more });
const twist = (F: Fig, b: string, by: number) => { const k = F.bones[b], u = k.parent.getWorldQuaternion(Q()); k.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(X, by)).multiply(u)); k.updateWorldMatrix(false, true); };
export const bow = (F: Fig, p: P, by: number): P => { if (Math.abs(by) < 1e-3) return p; put(F, p); for (const b of ['Spine', 'Chest', 'UpperChest']) twist(F, b, by / 3); return read(F); };
/** An open hand flat on the floor, the fingers ahead and a little inwards: from the hand at rest, by where its fingers and its back point. */
export const handOf = (F: Fig, side: Side) => { F.reset(); F.root.updateMatrixWorld(true); const at = (b: string) => pos(F, side + b), f = at('MiddleProximal').sub(at('Hand')).normalize(), across = at('IndexProximal').sub(at('LittleProximal')), up = side === 'Left' ? f.clone().cross(across) : across.clone().cross(f); up.normalize(); if (up.y < 0) up.negate();
  const frame = (x: THREE.Vector3, y: THREE.Vector3) => { const n = y.clone().addScaledVector(x, -y.dot(x)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, x.clone().cross(n))); }, rest = frame(f, up).invert().multiply(F.bones[side + 'Hand'].getWorldQuaternion(Q()));
  return (fingers: THREE.Vector3, back: THREE.Vector3) => frame(fingers.clone().normalize(), back).multiply(rest); };
const laidFlat = (F: Fig, side: Side) => handOf(F, side)(V(side === 'Left' ? -.3 : .3, .36, 1), V(0, 1));
const PALM = { Left: laidFlat(A, 'Left'), Right: laidFlat(A, 'Right') };
const FINGERS = (() => { A.reset(); return Object.fromEntries(Object.keys(A.bones).filter((b) => /(Left|Right)(Thumb|Index|Middle|Ring|Little)/.test(b)).map((b) => [b, A.bones[b].quaternion.clone()])); })();
function palm(F: Fig, side: Side, to: THREE.Vector3, w: number) { if (w <= 0) return; reach(F, arm(side), to, w, V(side === 'Left' ? 1 : -1, .1, -.6), .5 * w); const h = F.bones[side + 'Hand'], was = h.getWorldQuaternion(Q()).slerp(PALM[side], w); h.quaternion.copy(h.parent.getWorldQuaternion(Q()).invert().multiply(was)); for (const b in FINGERS) if (b.startsWith(side)) F.bones[b].quaternion.slerp(FINGERS[b], w * .85); h.updateWorldMatrix(false, true); }

// ── first ──
export const FIRST = { from: 0, to: 2.6 } as const;
export const alexFirst = gait(A, { x: -.13, steps: [flat(-.6, 'Right', -3.5, {}, -1.7), s(-.3, 'Left', 10), s(0, 'Right', 8), s(.3, 'Left', 6), s(.6, 'Right', 4), s(.9, 'Left', 2), s(1.2, 'Right', 0, { z: .24 }),
  flat(1.5, 'Left', .72, { w: .3, yaw: -.35, x: -.02 }), flat(1.8, 'Right', .86, { w: .3, yaw: -1, x: -.34 }), flat(2.1, 'Left', .8, { w: .3, yaw: -1.5, x: -.66, back: .1 }), flat(2.4, 'Right', .74, { w: .3, yaw: -1.7, x: -1.05, back: .1 }), flat(2.7, 'Left', .6, { w: .3, yaw: -2, x: -1.3 })] });
export const sebiFirst = gait(S, { x: .27, steps: [flat(-.54, 'Right', -5.95, {}, -1.7), flat(-.3, 'Left', -5.35, {}, -1.7), flat(-.05, 'Right', -4.7, {}, -1.7), flat(.19, 'Left', -4.05, {}, -1.7), flat(.43, 'Right', -3.4, {}, -1.7), s(.69, 'Left', 10, { w: .3 }), s(.96, 'Right', 8), s(1.23, 'Left', 6), s(1.5, 'Right', 4), s(1.77, 'Left', 2), s(2.04, 'Right', 0, { z: .24 }), flat(2.3, 'Left', .6, { w: .3 }), flat(2.6, 'Right', .8, { w: .3 })] });

// ── last ──
const LOW = { palm: V(.2, .042, .56) };
const lunge = (g: number, p: P): P => { const on = sm((g - .08) / .22) * (1 - sm((g - 1.02) / .3)); if (on <= 0) return p; const f = take(A, 'Stumble', clamp(g + .38, 0, 2.6)); return { q: mix(p, f, on).q, h: p.h }; };
const alexSteps = (): Step[] => [s(-1.5, 'Left', 10, { z: -3.1 }), s(-1.2, 'Right', 10), s(-.9, 'Left', 8), s(-.6, 'Right', 6), s(-.3, 'Left', 4), s(0, 'Right', 2, { off: .5 }),
  // The toe against the riser of the landing; then the shoe drops onto the step under it.
  { t: .2, foot: 'Left', z: -.12, y: -.085, w: 0, hip: .415, back: .2, off: .29 }, { t: .4, foot: 'Left', ...on(1), w: 0, hip: .74, back: .02, off: .8 }];
const over = gait(A, { steps: [...alexSteps(), flat(.76, 'Right', .5, { hip: .62, back: .06, off: 1.12 }), flat(1.08, 'Left', .95, { hip: .74, back: .12 }), flat(1.35, 'Right', 1.55), flat(1.6, 'Left', 2.25), flat(1.85, 'Right', 3.05), flat(2.1, 'Left', 3.9), flat(2.35, 'Right', 4.75), flat(2.6, 'Left', 5.6)],
  body: (g, p) => bow(A, lunge(g, p), 1.25 * sm((g - .3) / .3) * (1 - sm((g - .8) / .25))), hands: (g) => { const w = sm((g - .42) / .2) * (1 - sm((g - .84) / .2)); palm(A, 'Left', LOW.palm, w); } });
/** He slips off the step under it: both knees on step 1, the toes on step 2, both palms on the landing. The filmed body on hands and knees. */
/** Longer or wider shoes and backs than Alex's: that much more room between the two (metres to the side), and his arm that much higher over them. */
const ROOM = A.who === 'alex' ? 0 : .05, HIGH = { rada: .25, marica: .55 }[A.who] ?? 0, ASIDE = A.who === 'marica' ? .03 : 0;
const DOWN = { t: .78, hip: .84, back: -.35 }, SIDE = -.14, PALMS = { Left: V(.2 + SIDE, .042, .56), Right: V(-.2 + SIDE, .042, .56) };
export const nod = (F: Fig, p: P, turn: number, up: number): P => { if (Math.abs(turn) + Math.abs(up) < 1e-3) return p; put(F, p); for (const [b, k] of [['UpperChest', .2], ['Neck', .35], ['Head', .45]] as const) { const o = F.bones[b], u = o.parent!.getWorldQuaternion(Q()), t = Q().setFromAxisAngle(V(0, 1), turn * k).multiply(Q().setFromAxisAngle(X, -up * k)); o.quaternion.premultiply(u.clone().invert().multiply(t).multiply(u)); o.updateWorldMatrix(false, true); } return read(F); };
const LOOK = .8, pulse = (g: number, from: number, top: number, to: number) => sm((g - from) / (top - from)) * (1 - sm((g - top) / (to - top)));
/** His fist is closed in the shirt from here, and jerks. */
export const PULL = 1.82;
const falls = gait(A, { steps: [...alexSteps().map((k) => k.t === 0 ? { ...k, x: -.09, mid: 0, off: 1.02 } : k.t === .4 ? { ...k, off: .54 } : k), { t: DOWN.t, foot: 'Left', ...on(2), w: 0, x: .09 - ROOM + SIDE, mid: SIDE, hip: DOWN.hip, back: DOWN.back, off: 1.84 },
  // Up again: one foot under him, as filmed; then he is pulled off it.
  { t: 1.34, foot: 'Right', ...on(1), w: 0, x: -.12 + SIDE, mid: SIDE, hip: .64, back: -.13, off: 9 }, { t: 1.8, foot: 'Right', ...on(1), w: 0, x: -.12 + SIDE, mid: SIDE, hip: .7, back: -.15, off: 9 }, { t: 2.12, foot: 'Left', ...on(3), w: 0, x: .11 + SIDE, mid: SIDE - .06, hip: .95, back: -.3, off: 9 }, { t: 2.8, foot: 'Right', ...on(3), w: 0, x: -.12 + SIDE, mid: SIDE - .1, hip: .9, back: .02 }],
  body: (g, p) => { const q = bow(A, lunge(g, p), .75 * sm((g - .3) / .3)), w = sm((g - .5) / .4); if (w <= 0) return q; const rise = 2.05 + .6 * sm((g - .85) / .75), b = bow(A, { q: mix(q, take(A, 'Rise', rise), w).q, h: p.h }, .6 * sm((g - .85) / .5) - .75 * sm((g - PULL) / .2));
    return nod(A, b, LOOK * pulse(g, .92, 1.2, 1.55), .5 * sm((g - .9) / .35) + .35 * sm((g - 1.3) / .3) - .5 * pulse(g, PULL, PULL + .1, PULL + .4)); },
  // (Jerked, both palms are torn off the floor, the left one first.)
  hands: (g) => { for (const [side, from, long, torn] of [['Left', .42, .2, .02], ['Right', .55, .24, .06]] as const) palm(A, side, PALMS[side].clone().add(V(0, .3, -.12).multiplyScalar(sm((g - PULL - torn) / .24))), sm((g - from) / long)); } });
/** The second UP: off both palms and the one foot already under him, low over the edge, and he runs. Until FREE it is the fall itself. */
const FREE = 1.42;
const flees = gait(A, { steps: [...alexSteps().map((k) => k.t === 0 ? { ...k, x: -.09, mid: 0, off: 1.02 } : k.t === .4 ? { ...k, off: .54 } : k), { t: DOWN.t, foot: 'Left', ...on(2), w: 0, x: .09 - ROOM + SIDE, mid: SIDE, hip: DOWN.hip, back: DOWN.back, off: 1.44 },
  { t: 1.34, foot: 'Right', ...on(1), w: 0, x: -.12 + SIDE, mid: SIDE, hip: .64, back: -.13, off: 1.76 }, { t: 1.7, foot: 'Left', z: .34, y: 0, w: 0, x: .06 + SIDE, mid: SIDE, hip: .64, back: .06, off: 2.02 }, flat(2, 'Right', .92, { x: SIDE, hip: .76, back: .14 }), ...([[2.27, 'Left', 1.6], [2.53, 'Right', 2.36], [2.78, 'Left', 3.2], [3.03, 'Right', 4.05], [3.28, 'Left', 4.9], [3.53, 'Right', 5.75]] as const).map(([t, foot, z]) => flat(t, foot, z, { x: SIDE }))],
  body: (g, p) => { const q = bow(A, lunge(g, p), .75 * sm((g - .3) / .3) * (1 - sm((g - FREE) / .4))), w = sm((g - .5) / .4) * (1 - sm((g - FREE - .06) / .36)); const rise = 2.05 + .6 * sm((g - .85) / .75), b = w > 0 ? bow(A, { q: mix(q, take(A, 'Rise', rise), w).q, h: p.h }, .6 * sm((g - .85) / .5) * (1 - sm((g - FREE) / .4))) : q, up = 1 - sm((g - FREE) / .3);
    return nod(A, bow(A, b, .5 * sm((g - FREE - .05) / .25) * (1 - sm((g - 1.85) / .4))), LOOK * pulse(g, .92, 1.2, 1.55), (.5 * sm((g - .9) / .35) + .35 * sm((g - 1.3) / .3)) * up); },
  hands: (g) => { for (const [side, from, long, off] of [['Left', .42, .2, 1.6], ['Right', .55, .24, 1.54]] as const) palm(A, side, PALMS[side], sm((g - from) / long) * (1 - sm((g - off) / .24))); } });
/** Their right shoe with its sole towards him: from standing, a quarter turn over the toes. */
const SOLED = (() => { A.reset(); A.root.updateMatrixWorld(true); return Q().setFromAxisAngle(X, 1.35).multiply(A.bones.RightFoot.getWorldQuaternion(Q())); })();
/** M-193, KICK: down as in the fall, the palms on the landing; the right knee comes in under them, the sole goes back into his belly (KICK), and they are off
 *  as in `flees`, so much later. */
export const KICK = 1.24; const LATER = .38, SOLE = V(.14, .36, -.72), CHAMBER = V(-.14, .1, -.2);
const kicks = gait(A, { steps: [...alexSteps().map((k) => k.t === 0 ? { ...k, x: -.09, mid: 0, off: .8 } : k.t === .4 ? { ...k, off: .54 } : k), { t: DOWN.t, foot: 'Left', ...on(2), w: 0, x: .09 - ROOM + SIDE, mid: SIDE, hip: DOWN.hip, back: DOWN.back, off: 1.44 + LATER },
  { t: 1.34 + LATER, foot: 'Right', ...on(1), w: 0, x: -.12 + SIDE, mid: SIDE, hip: .64, back: -.13, off: 1.76 + LATER }, { t: 1.7 + LATER, foot: 'Left', z: .34, y: 0, w: 0, x: .06 + SIDE, mid: SIDE, hip: .64, back: .06, off: 2.02 + LATER }, flat(2 + LATER, 'Right', .92, { x: SIDE, hip: .76, back: .14 }), ...([[2.27, 'Left', 1.6], [2.53, 'Right', 2.36], [2.78, 'Left', 3.2], [3.03, 'Right', 4.05], [3.28, 'Left', 4.9]] as const).map(([t, f, z]) => flat(t + LATER, f, z, { x: SIDE }))],
  body: (g, p) => { const h = g - LATER, q = bow(A, lunge(g, p), .75 * sm((g - .3) / .3) * (1 - sm((h - FREE) / .4))), w = sm((g - .5) / .4) * (1 - sm((h - FREE - .06) / .36)); const rise = 2.05 + .3 * sm((g - .85) / .75), b = w > 0 ? bow(A, { q: mix(q, take(A, 'Rise', rise), w).q, h: p.h }, .75 * sm((g - .85) / .3) * (1 - sm((h - FREE) / .4))) : q;
    return nod(A, bow(A, b, .5 * sm((h - FREE - .05) / .25) * (1 - sm((h - 1.85) / .4))), LOOK * pulse(g, .8, 1.1, 1.6), .3 * sm((g - .9) / .35) * (1 - sm((h - FREE) / .4))); },
  hands: (g) => { for (const [side, from, long, off] of [['Left', .42, .2, 1.6], ['Right', .55, .24, 1.54]] as const) palm(A, side, PALMS[side], sm((g - from) / long) * (1 - sm((g - LATER - off) / .24)));
    const w = sm((g - .72) / .28) * (1 - sm((g - KICK - .1) / .3)); if (w <= 0) return;
    // In under the hip, and out: slow in, quick out, and a moment at the end of it.
    const out = sm((g - KICK + .16) / .16), to = CHAMBER.clone().lerp(SOLE, out), foot = A.bones.RightFoot;
    reach(A, leg('Right'), to, w, V(-.35, -1, .2).lerp(V(-.3, -1, -.1), out), 1);
    // The sole towards him, the toes down.
    const flex = SOLED.clone(); foot.quaternion.slerp(foot.parent!.getWorldQuaternion(Q()).invert().multiply(flex), w * out); foot.updateWorldMatrix(false, true); } });
export const alexLast = (g: number, end: End) => (end === 'over' ? over : end === 'flees' ? flees : end === 'kicks' ? kicks : falls).pose(g);

const round = (t: number, foot: Side, z: number, x: number, yaw: number): Step => ({ t, foot, z, y: -1.7, w: 0, x, mid: x - .1 * Math.sin(yaw), yaw, back: .1 * Math.cos(yaw) });
const sebiSteps = (): Step[] => [round(-1.78, 'Left', -2.75, -1.5, 2.9), round(-1.5, 'Right', -2.95, -1.62, 2.7), round(-1.22, 'Left', -3.3, -1.38, 2.2), round(-.95, 'Right', -3.45, -.98, 1.55), round(-.68, 'Left', -3.4, -.55, 1.1), round(-.41, 'Right', -3.22, -.2, .55), s(-.14, 'Left', 10, { x: -.02, yaw: .15, z: -2.98 }), s(.14, 'Right', 9, { w: .8, mid: .12 }), s(.41, 'Left', 7, { x: .4, mid: .32 }), s(.67, 'Right', 5, { x: .3, mid: .36 }), s(.93, 'Left', 4, { x: .38, mid: .34 })];
/** Upright while they lie before him: in the low camera his head is over their back, never beside their hips. */
const tall = (g: number) => -.3 * sm((g - .2) / .25) * (1 - sm((g - 1) / .3));
const stops = gait(S, { steps: [...sebiSteps(), s(1.19, 'Right', 2), s(1.46, 'Left', 1), s(1.76, 'Right', 0, { z: .2, hip: .9, back: .1 }), flat(2.06, 'Left', .27, { w: .5, hip: .91, back: .06 }), flat(3.2, 'Right', .2, { hip: .92, back: .02, off: 9 })], body: (g, p) => { p = bow(S, p, tall(g)); const w = sm((g - 1.6) / .5); return w > 0 ? { q: mix(p, take(S, 'Idle01', g - 1.6, true), w).q, h: p.h } : p; } });
/** Up beside them along the wall, never still; the right hand goes up, comes down on the shirt between the shoulder blades, and jerks. */
const FIST = handOf(S, 'Right'), FLAT = handOf(S, 'Left');
/** Where his left palm is on the wall (its paint is at x .745): the wrist. */
const WALL = V(.705, .87, .4);
/** The arm as filmed when it sets out for the wall: from there it only bends, whatever the climb does with it. */
const SET = ['LeftShoulder', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand'], LEANS = 1.16;
/** That spot of the shirt, on the bone under it: the fist goes with it. */
/** 5 cm over the skin of the back, whoever's it is. */
const BACK: Record<string, [number, number]> = { alex: [.635, .39], rada: [.685, .41], marica: [.707, .42], klax: [.6, .38] };
export const SPOT = V(SIDE + .08, ...BACK[A.who]), spot = (() => { falls.pose(PULL); return A.bones.UpperChest.worldToLocal(SPOT.clone()); })();
const by = (t: number, foot: Side, at: { z: number; y: number }, x: number, mid: number, hip: number, back: number): Step => ({ t, foot, ...at, w: 0, x, mid, hip, back, off: 9 });
/** The hand first comes up before his own chest, clear of them, and only then goes up at the side. */
const CHEST = V(-.1, -.3 + Math.min(HIGH, .3), .9).normalize(), RAISED = V(-.6, .3, .7).normalize(), turned = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().applyQuaternion(Q().slerp(Q().setFromUnitVectors(a, b), u));
let arms: THREE.Quaternion[] = [];
const climbs = (): Step[] => [...sebiSteps().slice(0, -1), { ...s(.98, 'Left', 4), x: .26, mid: .2 + ASIDE, off: 1.18 }, { ...s(1.32, 'Right', 2), w: .3, x: .28 + ROOM, mid: .33 + ASIDE, hip: .88, off: 9 }, by(1.68, 'Left', { z: .13, y: 0 }, .48, .42 + ASIDE, .66, .42)];
const takes = gait(S, { steps: [...climbs(), by(2.15, 'Right', on(2), .32, .45, .92, .0), by(2.8, 'Left', { z: .13, y: 0 }, .48, .46, .6, .6)],
  body: (g, p) => nod(S, bow(S, p, tall(g) + .32 * sm((g - 1.3) / .48) - .6 * sm((g - PULL) / .3)), -.35 * sm((g - 1.1) / .4), -.45 * sm((g - 1.1) / .4)),
  hands: (g) => claws(g, false) });
/** Missed, his left hand leaves the wall here, as bent as it is then. */
const AIR = V(-.5, .02 + HIGH, .7).normalize(), LETS = 1.9; let left: THREE.Quaternion[] = [];
/** `missed`: they are not under it any more: it comes down on the place, closes on nothing and goes on down with his weight behind it. */
function claws(g: number, missed: boolean) { const w = sm((g - .98) / .4); if (w <= 0 || !arms.length || missed && g > 2.62) return; const LIMBS = [...SET, 'RightUpperArm', 'RightLowerArm', 'RightHand'], filmed = LIMBS.map((b) => S.bones[b].quaternion.clone()); falls.pose(missed ? Math.min(g, 1.6) : g); const h = S.bones.RightHand, own = h.quaternion.clone(), pulled = missed ? 0 : sm((g - PULL) / .25);
    // Round his shoulder, never through it: forwards, up at the side, and down; the elbow stays open and the hand in sight.
    const from = pos(S, 'RightUpperArm'), was = pos(S, 'RightHand').sub(from), long = was.length(), way = turned(turned(was.normalize(), CHEST, sm((g - .98) / .26)), RAISED, sm((g - 1.27) / .3));
    const to = from.clone().addScaledVector(way, mixn(mixn(long, .36, sm((g - .98) / .24)), .46, sm((g - 1.27) / .3))).lerp(A.bones.UpperChest.localToWorld(spot.clone()).add(V(0, .05, -.02).multiplyScalar(pulled)), sm((g - 1.62) / .19));
    // Missed: their back is gone from there: it closes on the air behind it, at the height of the shoulders.
    if (missed) to.copy(from).addScaledVector(turned(way, AIR, sm((g - 1.76) / .26)), mixn(.46, .3, sm((g - 1.6) / .24)));
    reach(S, arm('Right'), to, 1, V(-.5, -.7, -.5), w); const fore = pos(S, 'RightHand').sub(pos(S, 'RightLowerArm')).normalize();
    h.quaternion.copy(own).slerp(h.parent!.getWorldQuaternion(Q()).invert().multiply(FIST(fore, V(0, 1, .3))), w); h.updateWorldMatrix(false, true);
    // The other hand goes to the wall beside him and he leans on it: it stays there while he comes up past it.
    const lean = sm((g - LEANS) / .28), l = S.bones.LeftHand; SET.forEach((b, i) => S.bones[b].quaternion.slerp(arms[i], sm((g - LEANS) / .1))); S.bones.LeftShoulder.updateWorldMatrix(false, true); const free = l.quaternion.clone();
    reach(S, arm('Left'), WALL, lean, V(-.45, -1, -.1), lean); l.quaternion.copy(free).slerp(l.parent!.getWorldQuaternion(Q()).invert().multiply(FLAT(V(-.12, .75, .65), V(-1, 0, -.1))), lean); l.updateWorldMatrix(false, true);
  // Missed: joint by joint back into the run.
  if (missed) { if (g > LETS && left.length) SET.forEach((b, i) => S.bones[b].quaternion.copy(left[i])); LIMBS.forEach((b, i) => S.bones[b].quaternion.slerp(filmed[i], b.startsWith('Left') ? sm((g - LETS) / .45) : sm((g - 1.96) / .5))); S.root.updateMatrixWorld(true); } }
takes.pose(LEANS); arms = SET.map((b) => S.bones[b].quaternion.clone());
/** Missed: over his own hand, a foot up onto the landing, and after them. */
const misses = gait(S, { steps: [...climbs().map((k) => k.t === 1.32 ? { ...k, off: 1.9 } : k.t === 1.68 ? { ...k, off: 2.3 } : k), { t: 2.24, foot: 'Right', z: .56, y: 0, w: 0, x: .2 + ASIDE, mid: .24 + ASIDE, hip: .74, back: .06, off: 2.62 }, flat(2.6, 'Left', 1.05, { x: .1, hip: .86, back: .16 }), flat(2.9, 'Right', 1.7, { x: 0 }), flat(3.18, 'Left', 2.45, { x: -.08 }), flat(3.45, 'Right', 3.25, { x: -.1 })],
  body: (g, p) => nod(S, bow(S, p, tall(g) + .32 * sm((g - 1.3) / .48) + .22 * sm((g - 1.76) / .2) - .54 * sm((g - 2.05) / .45)), -.35 * sm((g - 1.1) / .4) * (1 - sm((g - 1.8) / .4)), -.45 * sm((g - 1.1) / .4) + .6 * sm((g - 1.8) / .4)),
  hands: (g) => claws(g, true) });
misses.pose(LETS); left = SET.map((b) => S.bones[b].quaternion.clone());
/** M-193: up to the sole in his belly: up the middle of his side, leaning over them, the hand going up. What comes after is fall.ts. */
const kicked = gait(S, { steps: [...sebiSteps().slice(0, -1), { ...s(.92, 'Left', 4), x: .26, mid: .18, off: 1.06 }, { ...s(1.2, 'Right', 3), x: .06, mid: .12, hip: .9, off: 9 }, by(1.55, 'Left', on(2), .24, .1, .9, .2)], body: (g, p) => nod(S, bow(S, p, tall(g) + .22 * sm((g - .85) / .3)), 0, -.35 * sm((g - .9) / .3)), hands: (g) => claws(g, false) });
export const sebiLast = (g: number, end: End) => (end === 'over' ? stops : end === 'flees' ? misses : end === 'kicks' ? kicked : takes).pose(g);
