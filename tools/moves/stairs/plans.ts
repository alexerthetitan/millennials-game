// M-166: what the two of them do on the stairs. Two shots: `first` (the lower flight and its half-landing) and `last` (the upper flight and the landing).
import { A, S, V, Q, X, type Fig, type P, type Side, type Step, type Plan, arm, clamp, gait, mix, mixn, on, pos, put, reach, read, sm, spun, take } from './scene.ts'; import * as THREE from 'three';
export type End = 'over' | 'taken';
/** Seconds on the timeline of `last`: the toe catches, they are over it, or down; he has them. */
export const T = { from: -1.25, trip: .06, parts: .56, falls: .7, taken: 1.42, end: 3 } as const;
const s = (t: number, foot: Side, level: number, more: Partial<Step> = {}): Step => ({ t, foot, ...on(level), w: level < 10 ? 1 : .6, ...more }), flat = (t: number, foot: Side, z: number, more: Partial<Step> = {}, y = 0): Step => ({ t, foot, z, y, w: 0, ...more });
const twist = (F: Fig, b: string, by: number) => { const k = F.bones[b], u = k.parent.getWorldQuaternion(Q()); k.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(X, by)).multiply(u)); k.updateWorldMatrix(false, true); };
const bow = (F: Fig, p: P, by: number): P => { if (Math.abs(by) < 1e-3) return p; put(F, p); for (const b of ['Spine', 'Chest', 'UpperChest']) twist(F, b, by / 3); return read(F); };
/** An open hand flat on the floor, the fingers ahead and a little inwards: from the hand at rest, by where its fingers and its back point. */
const handOf = (F: Fig, side: Side) => { F.reset(); F.root.updateMatrixWorld(true); const at = (b: string) => pos(F, side + b), f = at('MiddleProximal').sub(at('Hand')).normalize(), across = at('IndexProximal').sub(at('LittleProximal')), up = side === 'Left' ? f.clone().cross(across) : across.clone().cross(f); up.normalize(); if (up.y < 0) up.negate();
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
  { t: .2, foot: 'Left', z: -.12, y: -.085, w: 0, hip: .415, back: .2, off: .29 }, { t: .4, foot: 'Left', ...on(1), w: 0, hip: .74, back: .02, off: .78 }];
const over = gait(A, { steps: [...alexSteps(), flat(.76, 'Right', .5, { hip: .62, back: .06, off: 1.02 }), flat(1.02, 'Left', 1.15, { hip: .74, back: .12 }), flat(1.26, 'Right', 1.95), flat(1.49, 'Left', 2.9), flat(1.72, 'Right', 4), flat(1.95, 'Left', 5.1), flat(2.18, 'Right', 6.2), flat(2.41, 'Left', 7.3)],
  body: (g, p) => bow(A, lunge(g, p), 1.25 * sm((g - .3) / .3) * (1 - sm((g - .8) / .25))), hands: (g) => { const w = sm((g - .42) / .2) * (1 - sm((g - .84) / .2)); palm(A, 'Left', LOW.palm, w); } });
/** He slips off the step under it: both knees on step 1, the toes on step 2, both palms on the landing. The filmed body on hands and knees. */
const DOWN = { t: .78, hip: .84, back: -.35 }, PALMS = { Left: V(.2, .042, .56), Right: V(-.2, .042, .56) };
const nod = (F: Fig, p: P, turn: number, up: number): P => { if (Math.abs(turn) + Math.abs(up) < 1e-3) return p; put(F, p); for (const [b, k] of [['UpperChest', .2], ['Neck', .35], ['Head', .45]] as const) { const o = F.bones[b], u = o.parent!.getWorldQuaternion(Q()), t = Q().setFromAxisAngle(V(0, 1), turn * k).multiply(Q().setFromAxisAngle(X, -up * k)); o.quaternion.premultiply(u.clone().invert().multiply(t).multiply(u)); o.updateWorldMatrix(false, true); } return read(F); };
const pulse = (g: number, from: number, top: number, to: number) => sm((g - from) / (top - from)) * (1 - sm((g - top) / (to - top)));
/** He has him by the waist from here, and pulls. */
export const PULL = 1.78;
const falls = gait(A, { steps: [...alexSteps().map((k) => k.t === 0 ? { ...k, x: -.09, mid: 0, off: 1.02 } : k.t === .4 ? { ...k, off: .54 } : k), { t: DOWN.t, foot: 'Left', ...on(2), w: 0, x: .09, mid: 0, hip: DOWN.hip, back: DOWN.back, off: 1.84 },
  // Up again: one foot under him, as filmed; then he is pulled off it.
  { t: 1.34, foot: 'Right', ...on(1), w: 0, x: -.12, mid: 0, hip: .64, back: -.13, off: 9 }, { t: 1.74, foot: 'Right', ...on(1), w: 0, x: -.12, mid: 0, hip: .64, back: -.14, off: 9 }, { t: 2.12, foot: 'Left', ...on(3), w: 0, x: .11, mid: .02, hip: .86, back: -.42, off: 9 }, { t: 3.4, foot: 'Right', ...on(2), w: 0, x: -.12, mid: .03, hip: .7, back: .12 }],
  body: (g, p) => { const q = bow(A, lunge(g, p), .75 * sm((g - .3) / .3)), w = sm((g - .5) / .4); if (w <= 0) return q; const rise = 2.05 + .6 * sm((g - .85) / .75), b = bow(A, { q: mix(q, take(A, 'Rise', rise), w).q, h: p.h }, .6 * sm((g - .85) / .5));
    return nod(A, b, -.95 * pulse(g, .92, 1.22, 1.6) - .5 * sm((g - PULL) / .16), .45 * sm((g - .9) / .35) + .4 * pulse(g, PULL - .04, PULL + .12, PULL + .5)); },
  // (Pulled, his palms drag after him over the floor, the right one torn off it.)
  hands: (g) => { const drag = Math.min(0, falls.z(Math.max(g, PULL)) - falls.z(PULL)); palm(A, 'Left', PALMS.Left.clone().add(V(0, 0, drag)), sm((g - .42) / .2)); palm(A, 'Right', PALMS.Right.clone().add(V(-.03, .16, .04).multiplyScalar(sm((g - PULL - .02) / .2))).add(V(0, 0, drag)), sm((g - .55) / .24)); } });
/** Alex's hips on that timeline: his hands go with them. */
export const hipsOf = (g: number) => V(0, falls.y(g), falls.z(g));
export const alexLast = (g: number, end: End) => (end === 'over' ? over : falls).pose(g);

const round = (t: number, foot: Side, z: number, x: number, yaw: number): Step => ({ t, foot, z, y: -1.7, w: 0, x, mid: x - .1 * Math.sin(yaw), yaw, back: .1 * Math.cos(yaw) });
const sebiSteps = (): Step[] => [round(-1.78, 'Left', -2.75, -1.5, 2.9), round(-1.5, 'Right', -2.95, -1.62, 2.7), round(-1.22, 'Left', -3.3, -1.38, 2.2), round(-.95, 'Right', -3.45, -.98, 1.55), round(-.68, 'Left', -3.4, -.55, 1.1), round(-.41, 'Right', -3.22, -.2, .55), s(-.14, 'Left', 10, { x: -.02, yaw: .15, z: -2.98 }), s(.14, 'Right', 9, { w: .8 }), s(.41, 'Left', 7), s(.67, 'Right', 5), s(.93, 'Left', 4)];
const stops = gait(S, { steps: [...sebiSteps(), s(1.19, 'Right', 2), s(1.46, 'Left', 1), s(1.76, 'Right', 0, { z: .2, hip: .9, back: .1 }), flat(2.06, 'Left', .27, { w: .5, hip: .91, back: .06 }), flat(3.2, 'Right', .2, { hip: .92, back: .02, off: 9 })], body: (g, p) => { const w = sm((g - 1.6) / .5); return w > 0 ? { q: mix(p, take(S, 'Idle01', g - 1.6, true), w).q, h: p.h } : p; } });
/** Both hands in the shirt at the waist: the hand goes on in the forearm's line, its back outwards; the elbows hang, and his back and legs pull. */
const HAND = { Left: handOf(S, 'Left'), Right: handOf(S, 'Right') };
export const WAIST = { Left: V(.18, .08, -.07), Right: V(-.17, .075, -.05) };
/** One spot of the shirt each, on his hips as they lie when he is pulled: the fists go with it however he turns. */
const spots = (() => { falls.pose(PULL); const hips = hipsOf(PULL); return Object.fromEntries((['Left', 'Right'] as const).map((side) => [side, A.bones.Hips.worldToLocal(WAIST[side].clone().add(hips))])) as Record<Side, THREE.Vector3>; })();
const takes = gait(S, { steps: [...sebiSteps().map((k) => k.t === .93 ? { ...k, x: .2, mid: .08, off: 9 } : k), s(1.24, 'Right', 3, { w: .3, x: -.24, mid: 0, back: .22, hip: .84, off: 9 }), s(1.68, 'Left', 4, { w: 0, x: .2, mid: 0, back: -.17, hip: .95, off: 9 }), s(2.12, 'Right', 3, { w: 0, x: -.24, mid: 0, back: .29, hip: .74, off: 9 }), s(2.7, 'Left', 4, { w: 0, x: .2, mid: -.02, back: .1, hip: .87, off: 9 }), s(3.6, 'Right', 3, { w: 0, x: -.24, mid: -.03, back: .46, hip: .66, off: 9 })],
  body: (g, p) => nod(S, bow(S, p, -.1 * sm((g - 1.15) / .5) - .12 * sm((g - PULL) / .5)), 0, -.35 * sm((g - 1.15) / .4)),
  hands: (g) => { if (g <= 1) return; falls.pose(g); const spot = { Left: A.bones.Hips.localToWorld(spots.Left.clone()), Right: A.bones.Hips.localToWorld(spots.Right.clone()) };
    for (const side of ['Left', 'Right'] as const) { const from = side === 'Left' ? 1 : 1.2, w = sm((g - from) / (PULL - .04 - from)); if (w <= 0) continue; const o = side === 'Left' ? 1 : -1, h = S.bones[side + 'Hand'], own = h.quaternion.clone();
      // From above and behind, once: never past the hip and back.
      reach(S, arm(side), spot[side].add(V(.08 * o, .2, -.1).multiplyScalar(1 - w)), w, V(.35 * o, -1.2, -.3), sm((g - from) / .3));
      const fore = pos(S, side + 'Hand').sub(pos(S, side + 'LowerArm')).normalize(), to = h.parent!.getWorldQuaternion(Q()).invert().multiply(HAND[side](fore.add(V(-.2 * o, -.1, .1)), V(o, .35, 0)));
      h.quaternion.copy(own).slerp(to, w); h.updateWorldMatrix(false, true); } } });
export const sebiLast = (g: number, end: End) => (end === 'over' ? stops : takes).pose(g);
