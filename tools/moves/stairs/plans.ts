// M-166: what the two of them do on the stairs. Two shots: `first` (the lower flight and its half-landing) and `last` (the upper flight and the landing).
import { A, S, V, Q, X, type Fig, type P, type Side, type Step, type Plan, arm, clamp, gait, mix, mixn, on, pos, put, reach, read, sm, spun, take } from './scene.ts'; import * as THREE from 'three';
export type End = 'over' | 'taken';
/** Seconds on the timeline of `last`: the toe catches, they are over it, or down; he has them. */
export const T = { from: -1.25, trip: .06, parts: .56, falls: .7, taken: 1.42, end: 3 } as const;
const s = (t: number, foot: Side, level: number, more: Partial<Step> = {}): Step => ({ t, foot, ...on(level), w: level < 10 ? 1 : .6, ...more }), flat = (t: number, foot: Side, z: number, more: Partial<Step> = {}, y = 0): Step => ({ t, foot, z, y, w: 0, ...more });
const twist = (F: Fig, b: string, by: number) => { const k = F.bones[b], u = k.parent.getWorldQuaternion(Q()); k.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(X, by)).multiply(u)); k.updateWorldMatrix(false, true); };
const bow = (F: Fig, p: P, by: number): P => { if (Math.abs(by) < 1e-3) return p; put(F, p); for (const b of ['Spine', 'Chest', 'UpperChest']) twist(F, b, by / 3); return read(F); };
/** An open hand flat on the floor, the fingers ahead and a little inwards: from the hand at rest, by where its fingers and its back point. */
const laidFlat = (F: Fig, side: Side, lift = -.36) => { F.reset(); F.root.updateMatrixWorld(true); const at = (b: string) => pos(F, side + b), f = at('MiddleProximal').sub(at('Hand')).normalize(), across = at('IndexProximal').sub(at('LittleProximal')), up = side === 'Left' ? f.clone().cross(across) : across.clone().cross(f); up.normalize(); if (up.y < 0) up.negate();
  const frame = (x: THREE.Vector3, y: THREE.Vector3) => { const n = y.clone().addScaledVector(x, -y.dot(x)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, x.clone().cross(n))); }, o = side === 'Left' ? -1 : 1;
  return frame(V(.3 * o, -lift, 1).normalize(), V(0, 1)).multiply(frame(f, up).invert()).multiply(F.bones[side + 'Hand'].getWorldQuaternion(Q())); };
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
  { t: .2, foot: 'Left', z: -.12, y: -.085, w: 0, hip: .415, back: .2, off: .29 }, { t: .4, foot: 'Left', ...on(1), w: 0, hip: .74, back: .02, off: .78 }];
const over = gait(A, { steps: [...alexSteps(), flat(.76, 'Right', .5, { hip: .62, back: .06, off: 1.02 }), flat(1.02, 'Left', 1.15, { hip: .74, back: .12 }), flat(1.26, 'Right', 1.95), flat(1.49, 'Left', 2.9), flat(1.72, 'Right', 4), flat(1.95, 'Left', 5.1), flat(2.18, 'Right', 6.2), flat(2.41, 'Left', 7.3)],
  body: (g, p) => bow(A, lunge(g, p), 1.25 * sm((g - .3) / .3) * (1 - sm((g - .8) / .25))), hands: (g) => { const w = sm((g - .42) / .2) * (1 - sm((g - .84) / .2)); palm(A, 'Left', LOW.palm, w); } });
/** He slips off the step under it: both knees on step 1, the toes on step 2, both palms on the landing. The filmed body on hands and knees. */
const DOWN = { t: .78, hip: .725, back: -.37 }, PALMS = { Left: V(.19, .042, .55), Right: V(-.2, .042, .56) };
const falls = gait(A, { steps: [...alexSteps().map((k) => k.t === 0 ? { ...k, x: -.09, mid: 0, off: 9 } : k.t === .4 ? { ...k, off: .54 } : k), { t: DOWN.t, foot: 'Left', ...on(2), w: 0, x: .09, mid: 0, hip: DOWN.hip, back: DOWN.back, off: 9 }, { t: 3.4, foot: 'Right', ...on(2), w: 0, x: -.09, mid: 0, hip: DOWN.hip, back: DOWN.back }],
  body: (g, p) => { const q = bow(A, lunge(g, p), .75 * sm((g - .3) / .3)), w = sm((g - .5) / .4); return w > 0 ? { q: mix(q, take(A, 'Rise', 2.05 + .2 * clamp((g - .5) / 2)), w).q, h: p.h } : q; },
  hands: (g) => { palm(A, 'Left', PALMS.Left, sm((g - .42) / .2)); palm(A, 'Right', PALMS.Right, sm((g - .55) / .24)); } });
export const alexLast = (g: number, end: End) => (end === 'over' ? over : falls).pose(g);

const sebiSteps = (): Step[] => [s(-.42, 'Left', 10, { z: -3.4, x: -.75, yaw: .9 }), s(-.14, 'Right', 10, { z: -3, x: -.3, yaw: .35 }), s(.14, 'Left', 10, { x: -.05 }), s(.41, 'Right', 8), s(.67, 'Left', 6), s(.93, 'Right', 4)];
const stops = gait(S, { steps: [...sebiSteps(), s(1.19, 'Left', 2), s(1.46, 'Right', 0, { z: .25 }), flat(1.76, 'Left', .72, { w: .5, hip: .9, back: .12 }), flat(2.1, 'Right', .8, { w: .5, hip: .91, back: .06 }), flat(3.2, 'Left', .72, { hip: .92, back: .02, off: 9 })], body: (g, p) => { const w = sm((g - 1.6) / .5); return w > 0 ? { q: mix(p, take(S, 'Idle01', g - 1.6, true), w).q, h: p.h } : p; } });
S.reset(); S.root.updateMatrixWorld(true); const RESTS = { Left: S.bones.LeftHand.getWorldQuaternion(Q()), Right: S.bones.RightHand.getWorldQuaternion(Q()) };
const HELD = 2.1; let laid: Record<Side, THREE.Quaternion> | undefined;
export const POLE = { y: .1, turn: 1 }, WAIST = { Left: V(.268, .48, -.12), Right: V(-.265, .48, -.1) };
const takes = gait(S, { steps: [...sebiSteps(), s(1.2, 'Left', 4, { back: .12, x: .2, mid: .02, off: 9 }), s(1.46, 'Right', 3, { w: 0, x: -.24, mid: 0, back: .32, hip: .72, off: 9 }), s(1.9, 'Left', 4, { w: 0, x: .2, mid: 0, back: .02, hip: .87, off: 9 }), s(3.6, 'Right', 3, { w: 0, x: -.24, mid: 0, back: .28, hip: .67, off: 9 })],
  body: (g, p) => { const w = .5 * sm((g - 1.2) / .55); return w > 0 ? { q: mix(p, take(S, 'Haul', .3 + .25 * clamp((g - 1.3) / 1.2)), w).q, h: p.h } : p; }, hands: (g) => { const w = sm((g - 1.3) / .6); if (w <= 0) return; const own = { Left: S.bones.LeftHand.quaternion.clone(), Right: S.bones.RightHand.quaternion.clone() }; for (const side of ['Left', 'Right'] as const) { const o = side === 'Left' ? 1 : -1; reach(S, arm(side), WAIST[side].clone().add(V(.16 * o * (1 - w), 0, -.05 * (1 - w))), w, V(o, POLE.y, -.3), w * POLE.turn); }
    // His left hand lies as the right one does, mirrored.
    if (g !== HELD) { if (!laid) { takes.pose(HELD); laid = { Left: S.bones.LeftHand.quaternion.clone(), Right: S.bones.RightHand.quaternion.clone() }; takes.pose(g); return; }
      for (const side of ['Left', 'Right'] as const) { const h = S.bones[side + 'Hand']; h.quaternion.copy(own[side]).slerp(laid[side], w); h.updateWorldMatrix(false, true); } return; }
    const l = S.bones.LeftHand, r = S.bones.RightHand.getWorldQuaternion(Q()).multiply(RESTS.Right.clone().invert()); l.quaternion.copy(l.parent!.getWorldQuaternion(Q()).invert().multiply(new THREE.Quaternion(r.x, -r.y, -r.z, r.w).multiply(RESTS.Left))); l.updateWorldMatrix(false, true); } });
export const sebiLast = (g: number, end: End) => (end === 'over' ? stops : takes).pose(g);
