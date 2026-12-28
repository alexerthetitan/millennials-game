// M-168: the two of them at the banister on one timeline for each part (seconds of the film). Xer's idea (2026-12-28): Sebi comes up the lower flight, his face to
// the camera, and puts a straight arm through the bars to trip them; they kick him in the head and jump the railing over him, or fall. Metres of the scene: z the way they
// run (down the last flight to the landing), x to their left (over the railing to the flight below), y up from the landing. Filmed clips joined; feet stand on the real steps, hands and feet reach what they touch. Bakes Rail* (bake.ts).
import { figure, draw, sheet, type Fig } from './figure.ts'; import * as THREE from 'three'; import { STANDS } from '../../../shared/rail/bodies.ts';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mixn = (a: number, b: number, u: number) => a + (b - a) * u;
/** `BODY`: which of the four is chased. */
export const A = await figure(process.env.BODY ?? 'alex'), S = await figure('sebi');
export type P = { q: Record<string, THREE.Quaternion>; h: THREE.Vector3 };
const X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const names = (F: Fig) => Object.keys(F.rest).filter((b) => /^(Hips|Spine|Chest|UpperChest|Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes))$/.test(b));
const NA = { [A.who]: names(A), [S.who]: names(S) };
function take(F: Fig, clip: string, t: number, loop = false): P { F.reset(); F.play(clip, t, 1, undefined, loop); return { q: Object.fromEntries(NA[F.who].map((b) => [b, F.bones[b].quaternion.clone()])), h: F.bones.Hips.position.clone() }; }
const mix = (a: P, b: P, w: number, only?: RegExp): P => ({ q: Object.fromEntries(Object.keys(a.q).map((k) => [k, only && !only.test(k) ? a.q[k].clone() : a.q[k].clone().slerp(b.q[k], w)])), h: only ? a.h.clone() : a.h.clone().lerp(b.h, w) });
const spun = (p: P, axis: THREE.Vector3, by: number): P => ({ q: { ...p.q, Hips: Q().setFromAxisAngle(axis, by).multiply(p.q.Hips) }, h: p.h.clone() });
const at = (p: P, h: THREE.Vector3): P => ({ q: p.q, h });
const put = (F: Fig, p: P) => { F.reset(); for (const b in p.q) F.bones[b].quaternion.copy(p.q[b]); F.bones.Hips.position.copy(p.h); F.root.updateMatrixWorld(true); };
export const pos = (F: Fig, b: string) => F.bones[b].getWorldPosition(V());
const read = (F: Fig): P => ({ q: Object.fromEntries(NA[F.who].map((b) => [b, F.bones[b].quaternion.clone()])), h: F.bones.Hips.position.clone() });
const turnTo = (F: Fig, b: string, from: THREE.Vector3, to: THREE.Vector3) => { const bone = F.bones[b], w = bone.parent.getWorldQuaternion(Q()), t = Q().setFromUnitVectors(from.clone().normalize(), to.clone().normalize()); bone.quaternion.premultiply(w.clone().invert().multiply(t).multiply(w)); bone.updateWorldMatrix(false, true); };
/** Turned in the world's axes, about its own joint. */
const twist = (F: Fig, b: string, axis: THREE.Vector3, by: number) => { const k = F.bones[b], u = k.parent.getWorldQuaternion(Q()); k.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(axis, by)).multiply(u)); k.updateWorldMatrix(false, true); };
/** Two bones to a point; `pole`: the way the joint between them goes (else as it is), so much of it. Gives how much it is too short. */
export function reach(F: Fig, [u, l, e]: string[], goal: THREE.Vector3, w = 1, pole?: THREE.Vector3, turns = w) {
  if (w <= 0) return 0; const s = pos(F, u), k = pos(F, l), h = pos(F, e), to = h.clone().lerp(goal, w); if (/Leg/.test(u)) { const v = to.clone().sub(s), n = .46 * (s.distanceTo(k) + k.distanceTo(h)); if (v.length() < n) to.copy(s).addScaledVector(v.normalize(), n); }
  const a = s.distanceTo(k), b = k.distanceTo(h), d0 = s.distanceTo(to), d = clamp(d0, Math.abs(a - b) + .01, (a + b) * .994), way = to.clone().sub(s).normalize();
  const keep = F.bones[e].getWorldQuaternion(Q()), p = k.clone().sub(s), was = h.clone().sub(s).normalize(); p.addScaledVector(was, -p.dot(was)); if (p.length() < 1e-4) p.set(0, 0, 1); p.normalize().applyQuaternion(Q().setFromUnitVectors(was, way)); if (pole) p.lerp(pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), turns); p.addScaledVector(way, -p.dot(way)).normalize();
  const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), joint = s.clone().addScaledVector(way, x).addScaledVector(p, y), end = s.clone().addScaledVector(way, d);
  turnTo(F, u, k.sub(s), joint.clone().sub(s)); turnTo(F, l, pos(F, e).sub(pos(F, l)), end.sub(pos(F, l)));
  const bone = F.bones[e]; bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(keep)); bone.updateWorldMatrix(false, true); return Math.max(0, d0 - d); }
/** So much of what `does` turns in these bones. */
function part(F: Fig, bones: string[], w: number, does: () => void) {
  const own = bones.map((b) => F.bones[b].quaternion.clone()); does(); if (w >= 1) return;
  own.forEach((q, i) => { const { quaternion } = F.bones[bones[i]]; quaternion.copy(q.slerp(quaternion, w)); }); F.bones[bones[0]].updateWorldMatrix(false, true);
}
const leg = (s: string) => [s + 'UpperLeg', s + 'LowerLeg', s + 'Foot'], arm = (s: string) => [s + 'UpperArm', s + 'LowerArm', s + 'Hand'];
const long = (F: Fig, l: string[]) => { F.reset(); F.root.updateMatrixWorld(true); return pos(F, l[0]).distanceTo(pos(F, l[1])) + pos(F, l[1]).distanceTo(pos(F, l[2])); };
/** An elbow or a knee folds the way it can: the bone above rolls about itself until it does; what is below stays where it is. */
const REST = Object.fromEntries([A, S].map((F) => { F.reset(); F.root.updateMatrixWorld(true); return [F.who, Object.fromEntries(Object.keys(F.rest).map((b) => [b, { q: F.bones[b].getWorldQuaternion(Q()), p: pos(F, b) }]))]; }));
function folds(F: Fig, k = 1) {
  for (const [sd, side] of [[1, 'Left'], [-1, 'Right']] as const) for (const [u, l, e, most] of [[...arm(side), 25], [...leg(side), 22]] as [string, string, string, number][]) {
    const R = REST[F.who], elbow = u.includes('Arm'), up = pos(F, l).sub(pos(F, u)).normalize(), low = pos(F, e).sub(pos(F, l)).normalize(), bend = up.angleTo(low) * 57.3, w = k * sm((bend - 18) / 25); if (w <= 0) continue;
    // How far round the bone it folds from where the joint does: to the front of the arm as it hangs at rest, to the back of the leg.
    const turned = F.bones[u].getWorldQuaternion(Q()).multiply(R[u].q.clone().invert()), axis = R[l].p.clone().sub(R[u].p).normalize(), to = elbow ? V(sd, 0, 0).applyQuaternion(R[u].q) : V(0, 0, -1), now = low.applyQuaternion(turned.clone().invert());
    for (const v of [to, now]) v.addScaledVector(axis, -v.dot(axis)).normalize(); const off = Math.atan2(to.clone().cross(now).dot(axis), to.dot(now)) * 57.3, by = Math.sign(off) * Math.max(0, Math.abs(off) - most) * w * sm((180 - Math.abs(off)) / 70); if (Math.abs(by) < .5) continue;
    const keep = F.bones[l].getWorldQuaternion(Q()); twist(F, u, up, by / 57.3); const b = F.bones[l]; b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(keep)); b.updateWorldMatrix(false, true);
  }
}
/** How a hand lies at rest: along it, and out of its back. */
const HAND = Object.fromEntries((['Left', 'Right'] as const).map((s) => { A.reset(); A.root.updateMatrixWorld(true); const w = pos(A, s + 'Hand'), along = pos(A, s + 'MiddleProximal').sub(w).normalize(), back = pos(A, s + 'IndexProximal').sub(pos(A, s + 'LittleProximal')).cross(along).multiplyScalar(s === 'Left' ? 1 : -1).normalize(); return [s, { along, back }]; }));
/** The hand as the film has it on its forearm; the forearm rolls until the back of the hand is towards `back`; then the wrist gives, no more than `most` degrees, to lie along `along`. */
function lays(s: 'Left' | 'Right', own: THREE.Quaternion, back: THREE.Vector3, along: THREE.Vector3, most: number, k = 1) {
  const hand = A.bones[s + 'Hand'], low = A.bones[s + 'LowerArm'], R = REST[A.who][s + 'Hand'].q.clone().invert(), was = [low.quaternion.clone(), hand.quaternion.clone()] as const;
  const now = (v: THREE.Vector3) => v.clone().applyQuaternion(hand.getWorldQuaternion(Q()).multiply(R)), flat = (v: THREE.Vector3, axis: THREE.Vector3) => v.addScaledVector(axis, -v.dot(axis)).normalize();
  hand.quaternion.copy(own); hand.updateWorldMatrix(false, true);
  const axis = pos(A, s + 'Hand').sub(pos(A, s + 'LowerArm')).normalize(), a = flat(now(HAND[s].back), axis), b = flat(back.clone(), axis); twist(A, s + 'LowerArm', axis, Math.atan2(a.clone().cross(b).dot(axis), a.dot(b)));
  const to = Q().setFromRotationMatrix(frame(along, back)).multiply(Q().setFromRotationMatrix(frame(HAND[s].along, HAND[s].back)).invert()).multiply(REST[A.who][s + 'Hand'].q), goal = low.getWorldQuaternion(Q()).invert().multiply(to), far = hand.quaternion.angleTo(goal) * 57.3;
  hand.quaternion.slerp(goal, Math.min(1, most / Math.max(far, 1e-3)));
  if (k < 1) { low.quaternion.copy(was[0].slerp(low.quaternion, k)); hand.quaternion.copy(was[1].slerp(hand.quaternion, k)); } low.updateWorldMatrix(false, true);
}
const frame = (along: THREE.Vector3, back: THREE.Vector3) => { const z = along.clone().normalize(), x = back.clone().cross(z).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z); };
export const LEG = long(A, leg('Left')), ARM = long(S, arm('Left'));

/** The steps, the same as shared/stairwell.ts: `GAP` metres from the landing's edge is the middle of the gap his arm comes through. */
export const GAP = 1.2, RUN = .28, RISE = .17, LOWER = .07;
/** The tread `d` metres up the flight, and on his flight, that goes down from the landing. */
export const tread = (d: number) => d <= 0 ? 0 : Math.min(1.7, RISE * (Math.floor(d / RUN + 1e-6) + 1)), below = (d: number) => d <= 0 ? 0 : -Math.min(1.7, RISE * (Math.floor(d / RUN + 1e-6) + 1));
/** The line over the treads' middles: what a body that runs on them follows. */
const slope = (d: number) => clamp(.607 * d + .085, 0, 1.7);
/** Boxes: [middle, size, tilt about x]. */
export const WOOD: [number[], number[], number][] = (() => { const o: [number[], number[], number][] = [], ang = Math.atan2(RISE, RUN);
  for (let i = 0; i < 10; i++) { const z = GAP - RUN * (i + .5); o.push([[-.72, RISE * (i + 1) - .1, z], [1.41, .2, RUN], 0], [[.8, -RISE * (i + 1) - .1, z], [1.41, .2, RUN], 0]); }
  for (const [x, w] of [[0, 1], [LOWER, -1]]) { o.push([[x, .95 + w * .85, GAP - 1.4], [.05, .05, Math.hypot(2.8, 1.7)], w * ang]); for (let i = 0; i < 9; i++) o.push([[x, .45 + w * (.15 + i * .3) * .607, GAP - .15 - i * .3], [.025, .9, .025], 0]); }
  o.push([[LOWER / 2, .5, GAP + .02], [.07, 1, .07], 0], [[0, -.05, GAP + 1.5], [2.9, .1, 3], 0]); return o; })();

export type Part = 'run' | 'trip' | 'kick' | 'vault' | 'fall' | 'stomp' | 'up' | 'taken';
/** Seconds of the run: where it begins, the cut from the upper flight to the last one, where the next part takes over (0: the shin is on his arm). */
export const T = { from: -3.2, cut: -1.5, held: -.2 } as const;
/** Seconds into a part: the foot is on his head (kick, stomp); his hand is on the leg (taken). */
export const HIT = { kick: .36, stomp: .3 } as const, GRABS = 2.1, /** `up`: the right hand has the thermostat. */ TAKES = .62;
/** Where each part takes over from the one before, on that one's clock. */
const FROM = { kick: .72, fall: .8, vault: .95, taken: 1.68, stomp: 1.66, up: 1.2 } as const;
const line = (t: number, ...keys: [number, ...number[]][]) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], u = sm((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, n) => mixn(v, b[n + 1], u)); };
/** Through all of them without a stop at any. */
const flow = (t: number, ...k: [number, number, number, number][]) => { const n = k.length; if (t <= k[0][0]) return at3(k[0].slice(1)); if (t >= k[n - 1][0]) return at3(k[n - 1].slice(1)); let i = 0; while (t > k[i + 1][0]) i++; const d = (j: number, c: number) => j <= 0 || j >= n - 1 ? 0 : (k[j + 1][c] - k[j - 1][c]) / (k[j + 1][0] - k[j - 1][0]), L = k[i + 1][0] - k[i][0], u = (t - k[i][0]) / L;
  return at3([1, 2, 3].map((c) => (2 * u ** 3 - 3 * u * u + 1) * k[i][c] + (u ** 3 - 2 * u * u + u) * L * d(i, c) + (3 * u * u - 2 * u ** 3) * k[i + 1][c] + (u ** 3 - u * u) * L * d(i + 1, c))); };
const at3 = (v: number[]) => V(v[0], v[1], v[2]);
/** From one part's pose into the next one's. */
const joins = (a: P, b: P, w: number) => w >= 1 ? b : mix(a, b, w);

const sides = ['Left', 'Right'] as const;
type Side = typeof sides[number];
/** The ankle over a floor it stands on: by the body (Alex .104). */
const FLAT = REST[A.who].LeftFoot.p.y + .006, LANE = -.353;
export const PACE = 3.5;
const HALF = 1 / PACE, STANCE = .4 * HALF;
const LA = A.clips.get('Sprint').len;
const DOWN = (() => {
  let best = 0, d = 9;
  for (let i = 0; i < 60; i++) {
    const t = i * LA / 60; put(A, take(A, 'Sprint', t, true));
    const f = pos(A, 'LeftFoot'), h = pos(A, 'Hips'), b = pos(A, 'RightFoot');
    const v = Math.abs(f.z - h.z - .03) + (f.y > b.y ? 9 : 0);
    if (v < d) { d = v; best = t; }
  }
  return best;
})();
const MOSTS: Record<string, number> = { LeftFoot: 57, RightFoot: 52, Neck: 31, Head: 35, LeftHand: 24, RightHand: 24 };
const REST_AT = Object.fromEntries([A, S].map((F) => { F.reset(); return [F.who, Object.fromEntries(Object.keys(MOSTS).map((b) => [b, F.bones[b].quaternion.clone()]))]; }));
/** No ankle, neck or wrist past what one gives. */
function ankles(F: Fig) { for (const [b, most] of Object.entries(MOSTS)) { const q = F.bones[b].quaternion, r0 = REST_AT[F.who][b], far = q.angleTo(r0) * 57.3; if (far > most) { q.slerp(r0, 1 - most / far); F.bones[b].updateWorldMatrix(false, true); } } }
/** The steps under a foot: turned until it is in none. */
function toes(side: string, floor = (z: number) => tread(GAP - z)) { for (let i = 0; i < 6; i++) { const d = deep(A, new RegExp(`^${side}(Foot|Toes)`), floor); if (d < .004) break; twist(A, side + 'Foot', X, -Math.min(.25, d * 4)); } }
/** Alex looks at something: the neck a third of it, the head the rest, as far as they go. */
function looks(to: THREE.Vector3, w: number) { for (const [b, k] of [['Neck', .35], ['Head', 1]] as const) { const f = V(0, 0, 1).applyQuaternion(A.bones.Head.getWorldQuaternion(Q()).multiply(REST[A.who].Head.q.clone().invert())), t = to.clone().sub(pos(A, 'Head')).normalize(); turnTo(A, b, f, f.clone().lerp(t, k * w)); A.bones[b].updateWorldMatrix(false, true); } }
const railY = (z: number) => .95 + .607 * (GAP - z);
/** The left hand on the railing from above: the palm on it, the wrist as the film has it. */
const onRail = (z: number, w: number, own: THREE.Quaternion, pole = V(-.4, -.4, -.8), along = V(.75, -.3, .55)) => { if (w > 0) part(A, arm('Left'), w, () => { reach(A, arm('Left'), V(-.07, railY(z) + .135, z), 1, pole, 1); lays('Left', own, V(-.1, .85, .5), along, 35); }); };

/** The line over the noses of the steps, and the landing: what lies on the flight lies on this. */
const nose = (z: number) => { const d = GAP - z; return d <= -.12 ? 0 : d <= 0 ? .17 * (1 + d / .12) : Math.min(1.7, .17 + .607 * d); };
/** How deep the skin of these bones is in something, now. */
const deep = (F: Fig, of: RegExp, floor: (z: number) => number) => { F.skin(); let w = 0; for (const q of F.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] < .02) w = Math.max(w, floor(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
const TRUNK = /^(Hips|Spine|Chest|UpperChest)$/;
/** The same, but also how far they are clear of it (below 0). */
const clear = (F: Fig, of: RegExp, floor: (z: number) => number) => { F.skin(); let w = -9; for (const q of F.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] < .02) w = Math.max(w, floor(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
/** Alex, by part. */
export function alex(part: Part, t: number): P {
  if (part === 'run') return t < T.cut ? descent(t, true) : trips(t);
  if (part === 'trip') return trips(t);
  if (part === 'kick') return kicks(t);
  if (part === 'vault') return vaults(t);
  if (part === 'fall') return falls(t);
  if (part === 'up') return rises(t);
  if (part === 'stomp') return stomps(t);
  return dragged(t);
}
// The direction of the gaze follows a contact, within the neck's range.
function gaze(F: Fig, target: THREE.Vector3, weight: number) {
  for (const [b, share] of [['Neck', .43], ['Head', 1]] as const) {
    const front = Z.clone().applyQuaternion(F.bones.Head.getWorldQuaternion(Q()).multiply(REST[F.who].Head.q.clone().invert()));
    turnTo(F, b, front, front.clone().lerp(target.clone().sub(pos(F, 'Head')).normalize(), weight * share));
    // Keep the horizon in view without rolling the neck with the shoulder.
    const delta = F.bones.Head.getWorldQuaternion(Q()).multiply(REST[F.who].Head.q.clone().invert());
    const axis = Z.clone().applyQuaternion(delta), up = Y.clone().applyQuaternion(delta);
    const level = Y.clone().addScaledVector(axis, -axis.y).normalize();
    twist(F, b, axis, Math.atan2(up.clone().cross(level).dot(axis), up.dot(level)) * weight * share);
  }
}
// Keep the box against the ribs. Follow the filmed swing inside that envelope.
function carry(w = 1, swing = .083) {
  const centre = pos(A, 'Spine'), hand = pos(A, 'RightHand'), front = pos(A, 'LeftUpperArm').sub(pos(A, 'RightUpperArm')).cross(Y).normalize();
  const side = front.clone().cross(Y);
  const target = centre.addScaledVector(front, .247).addScaledVector(side, .185);
  reach(A, arm('Right'), hand.clone().sub(target).clampLength(0, swing).add(target), w, side.add(V(0, -1, 0)).addScaledVector(front, -.65), .84 * w);
}
function plant(F: Fig, s: Side, goal: THREE.Vector3, yaw: number, weight = 1) {
  reach(F, leg(s), goal, 1, V(Math.sin(yaw), .15, Math.cos(yaw)), .8 * weight);
  const foot = F.bones[s + 'Foot'];
  const flat = Q().setFromAxisAngle(Y, yaw).multiply(REST[F.who][s + 'Foot'].q);
  foot.quaternion.slerp(foot.parent.getWorldQuaternion(Q()).invert().multiply(flat), weight);
  foot.updateWorldMatrix(false, true);
}
const UPPER = /^(Spine|Chest|UpperChest|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand))$/;
/** The man in the film goes down real stairs, one foot to a step: seconds into `Down` at which the right foot, the left and the right again
 *  touch their steps. One uncut take; the building's steps are nearly his. */
const TOUCH = [.57, 1.4, 2.0] as const, LOOP = TOUCH[2] - TOUCH[0], BEAT = 2.75;
interface Going { p: P; /** Hips and ankles over (y) and ahead of (z) the right foot's step at its touch, the building's grade put in. */ hips: THREE.Vector3; Left: THREE.Vector3; Right: THREE.Vector3; pitch: Record<Side, THREE.Quaternion> }
const stairAt = (u: number): Going => { const p = take(A, 'Down', u); put(A, p); return { p, hips: p.h.clone(), Left: pos(A, 'LeftFoot'), Right: pos(A, 'RightFoot'), pitch: { Left: A.bones.LeftFoot.getWorldQuaternion(Q()), Right: A.bones.RightFoot.getWorldQuaternion(Q()) } }; };
const FIRST = stairAt(TOUCH[0]), LAST = stairAt(TOUCH[2]), GOES = LAST.hips.clone().sub(FIRST.hips);
/** By steps since a touch of the right foot, over and over. The end of the round goes over into what came before its beginning. */
function going(beat: number): Going {
  const n = Math.floor(beat / 2), k = beat - 2 * n, u = k < 1 ? mixn(TOUCH[0], TOUCH[1], k) : mixn(TOUCH[1], TOUCH[2], k - 1);
  const one = (u: number, back: number): Going => { const s = stairAt(u), r = (u - TOUCH[0]) / LOOP, ground = FIRST.Right, on = (v: THREE.Vector3) => V(v.x - FIRST.hips.x, v.y - ground.y - GOES.y * r - RISE * 2 * (r + back), v.z - ground.z - GOES.z * r + RUN * 2 * (r + back)); return { p: s.p, hips: on(s.hips), Left: on(s.Left), Right: on(s.Right), pitch: s.pitch }; };
  let g = one(u, 0); const over = sm((u - TOUCH[2] + .3) / .3);
  if (over > 0) { const b = one(u - LOOP, 1), v = (x: 'hips' | Side) => g[x].clone().lerp(b[x], over); g = { p: mix(g.p, b.p, over), hips: v('hips'), Left: v('Left'), Right: v('Right'), pitch: { Left: g.pitch.Left.clone().slerp(b.pitch.Left, over), Right: g.pitch.Right.clone().slerp(b.pitch.Right, over) } }; }
  const down = V(0, -2 * RISE * n, 2 * RUN * n); for (const x of ['hips', 'Left', 'Right'] as const) g[x].add(down); return g;
}
/** Down a flight, `count` steps on: `step(n)` is where the n-th one is stood on (the ankle), `odd` the one the right foot takes. The feet are the
 *  film's; each is moved by the few centimetres its step lies elsewhere, while it stands and on the way from one to the next. */
function walks(count: number, odd: number, lane: number, step: (n: number) => THREE.Vector3, floor: (z: number) => number) {
  const beat = count - odd, g = going(beat), base = step(odd).setX(lane), h = g.hips.clone().add(base);
  const feet = sides.map((s) => {
    const mine = odd + (s === 'Right' ? 0 : 1), last = mine + 2 * Math.floor((count - mine) / 2), to = (n: number) => step(n).setX(lane + (s === 'Left' ? .096 : -.096));
    // How far the film's foot is from the step when it touches it, there and at the next one.
    const off = (n: number) => to(n).sub(going(n - odd + .12)[s].clone().add(base)), swing = sm((count - last - .8) / 1.1);
    const goal = g[s].clone().add(base).add(off(last).lerp(off(last + 2), swing)), rests = sm((count - last) / .1) * (1 - sm((count - last - .5) / .35));
    goal.lerp(to(last), rests); goal.y = Math.max(goal.y, floor(goal.z - .095) + FLAT);
    return { s, goal, last, rests };
  });
  put(A, at(g.p, h));
  for (const { s, goal, last, rests } of feet) {
    reach(A, leg(s), goal, 1, V(0, .15, 1), .25);
    const foot = A.bones[s + 'Foot'], flat = REST[A.who][s + 'Foot'].q, want = g.pitch[s].clone().slerp(flat, Math.max(rests, sm((count - last - 1.85) / .15)));
    foot.quaternion.copy(foot.parent.getWorldQuaternion(Q()).invert().multiply(want)); foot.updateWorldMatrix(false, true);
  }
  return h;
}
function descent(t: number, upper: boolean) {
  const count = upper ? (t - T.from) * BEAT + 1.3 : (t + .08) * BEAT + 4, start = upper ? 2.37 : 1.856;
  const h = walks(count, upper ? 1 : 0, upper ? -.72 : LANE, (n) => { const d = start - n * RUN - (!upper && start - n * RUN < .76 ? 0 : .04); return V(0, tread(d) + FLAT, GAP - d); }, (z) => tread(GAP - z));
  const own = A.bones.LeftHand.quaternion.clone();
  carry(1, .1);
  // On the last flight the left hand runs along the railing.
  if (!upper) onRail(h.z + .3, sm((t + 1.42) / .3), own, V(-.2, -.6, -.7));
  looks(h.clone().add(V(0, -.5, 1.6)), .45);
  folds(A); ankles(A);
  const q = read(A);
  return upper ? at(spun(q, Y, Math.PI), V(-h.x, h.y + 1.7, 2 * GAP - 2.8 - h.z)) : q;
}
/** On down Sebi's flight, away from the camera of the landing: worked out the other way round, then turned. `n`: the step from the landing (0: the first). */
function away(count: number, odd: number, lane: number): P {
  const h = walks(count, odd, -lane, (n) => V(0, -RISE * (n + 1) + FLAT, .14 + n * RUN), (z) => z < 0 ? 0 : -RISE * (Math.floor(z / RUN) + 1));
  carry(1, .1);
  looks(h.clone().add(V(0, -.5, 1.6)), .45);
  folds(A); ankles(A);
  return at(spun(read(A), Y, Math.PI), V(-h.x, h.y, GAP - h.z));
}
const HEAD = V(.19, .88, .6), BLOCK = V(-.23, .72, .447);
const support = V(-.49, .51 + FLAT, .505);
const pressure = (t: number) => sm(t / .23);
/** The way the chest looks in a pose. */
const headed = (p: P) => { put(A, p); const v = pos(A, 'LeftUpperArm').sub(pos(A, 'RightUpperArm')).cross(Y); return Math.atan2(v.x, v.z); };
/** Second in the film of the pull, by the scene's: he goes up on it, hops, and folds forward over the leg that is held. The hop is under the slowest part of the ring, so the film runs faster there. */
const pull = (t: number) => line(t, [.2, .2], [.42, .33], [.6, .47], [.9, .62])[0];
/** How far the pull has taken the hips up from where the lurch left them: read off the film once, a value for every hundredth of a second. */
const HEAVES = (() => { const y = (t: number) => take(A, 'Yank', pull(t)).h.y, y0 = y(.2); return Array.from({ length: 91 }, (_, i) => (y(i / 100) - y0) * sm((i / 100 - .2) / .16)); })();
const heave = (t: number) => { const i = clamp(t * 100, 0, 90), n = Math.min(89, Math.floor(i)); return mixn(HEAVES[n], HEAVES[n + 1], i - n); };
/** What it does to the ankle, and to the hand that has it. */
export const tug = (t: number) => V(-.012, .045, .055).multiplyScalar(clamp(heave(t) / .08, -.3, 1));
function trips(t: number): P {
  const base = descent(Math.min(0, t), false);
  if (t <= -.09) return base;
  // The lurch: he lands on the right, and the next step cannot finish. The left foot and Sebi's arm yield together.
  const p = take(A, 'Pitch', .155 + Math.min(.41, t + .09) * .79), d = p.h.clone().sub(take(A, 'Pitch', .226).h);
  const start = descent(0, false).h, w = sm((t + .09) / .31);
  let body = at(p, start.add(d.multiply(V(.55, .81, .94))));
  // Then he pulls at the leg, hops on the other, and tips further with every moment.
  const k = sm((t - .2) / .24);
  if (k > 0) {
    const film = take(A, 'Yank', pull(t)), tips = sm((t - .4) / .46), turned = spun(film, Y, .12 - headed(film));
    body = mix(body, at(spun(turned, X, .16 + .42 * tips), body.h.clone().add(V(.02 * k, heave(t) * .9 - .07 * tips, .05 * k + .15 * tips))), k);
  }
  put(A, joins(base, body, w));
  const lands = sm((t - .025) / .21);
  const right = V(LANE - .096, .51 + FLAT, .464).lerp(support, lands);
  right.y += Math.max(0, pos(A, 'RightFoot').y - right.y) * Math.sin(Math.PI * lands) * +(t < .235) + Math.max(0, heave(t) - .015) * 1.5;
  plant(A, 'Right', right, .2 * lands);
  reach(A, leg('Left'), BLOCK.clone().add(V(.016, .025, .04).multiplyScalar(pressure(t))).add(tug(t)), sm((t + .09) / .14), Z, .94);
  // The hand slides down the railing with him.
  onRail(.88 + .16 * sm((t - .3) / .5), sm((t + .025) / .19), p.q.LeftHand, V(.15, -.4, -.8));
  carry(1 - .62 * w, .083 + .1 * k);
  looks(HEAD, .63 * w * (1 - .5 * k)); folds(A); ankles(A);
  return read(A);
}

// The ball kick drives through the shin gap at 1.50 in the source.
// Retain the planted foot, crop the backswing against the blocking arm.
function kicks(k: number): P {
  const from = trips(FROM.kick);
  const t = k <= HIT.kick ? .147 + .253 * k / HIT.kick : .4 + (k - HIT.kick) * 1.53;
  const p = take(A, 'Snap', t), pivot = take(A, 'Snap', .4).h;
  const h = p.h.clone().sub(pivot).multiply(V(.55, 1, .61)).applyAxisAngle(Y, 1.51).add(V(-.54, 1.335, .57));
  const w = sm(k / .245);
  put(A, joins(from, at(spun(p, Y, 1.51), h), w));
  plant(A, 'Right', support, .2 + w * .98);
  const foot = pos(A, 'LeftFoot'), out = sm((k - .218) / .148), back = sm((k - .366) / .205);
  const target = V(-.214, .745, .487).lerp(V(-.026, .91, .6), out).lerp(V(-.259, FLAT + .51, .51), back);
  target.y += .48 * Math.max(0, foot.y - target.y) * (1 - out + back) * (1 - back);
  plant(A, 'Left', target, 1.46, .74 * back);
  onRail(mixn(1.03, .352, w), 1, p.q.LeftHand, V(-.4, -.4, -.8).lerp(V(-.3, -.65, .32), w));
  carry(.77 * w);
  looks(HEAD.clone().lerp(V(.8, -.2, -.55), sm((k - .5) / .37)), .76);
  folds(A); ankles(A); return read(A);
}

// CMU 127_26, mirrored. One take from the step into the jump through
// the run-out. Scale the descent about the measured apex for the extra
// storey drop. Stretch time by the square root of the vertical scale.
function vaults(v: number): P {
  const top = .718, land = 1.133, apex = .592, stretch = 2.018;
  const t = v < apex ? top + (v - apex) * .87 : top + (v - apex) / stretch;
  const time = t <= land ? t : land + (t - land) * 1.59;
  const p = take(A, 'Hurdle', time), peak = take(A, 'Hurdle', top).h;
  const d = p.h.clone().sub(peak), runout = Math.max(0, p.h.z - take(A, 'Hurdle', land).h.z);
  const h = V(.084 + .683 * (d.z - runout) + d.x, 1.89 + d.y * (time <= top ? 1.202 : stretch ** 2) - runout * .69,
    .505 - (d.z < 0 ? .34 : .88) * d.z - .14 * d.x);
  const w = sm(v / .189), yaw = 1.918 + 1.175 * sm((time - .68) / .47);
  put(A, joins(kicks(FROM.vault), at(spun(p, Y, yaw), h), w));
  const own = A.bones.LeftHand.quaternion.clone();
  onRail(.352, 1 - sm((time - .503) / .148), own, V(-.4, .1, -.9), V(.9, -.1, -.3));
  carry(.76 * w);
  // Clear the trailing hand before the drop beside the upper flight.
  const clearHand = sm((time - .72) / .2) * (1 - sm((time - 1.04) / .16));
  const hand = pos(A, 'LeftHand');
  hand.x = Math.max(.285, hand.x);
  reach(A, arm('Left'), hand, clearHand, V(-.2, .4, -.4), .85);
  for (const s of sides) {
    const left = s === 'Left', foot = pos(A, s + 'Foot');
    const launch = left ? V(-.259, FLAT + .51, .51) : support;
    const approach = sm((time - (left ? .404 : .224)) / .226);
    const goal = launch.clone().lerp(foot, approach);
    if (time < .52) plant(A, s, goal, 1.38, 1 - approach);
    // Keep the shoes on the approach side until they clear the timber.
    const clear = sm((time - (left ? .56 : .465)) / .145);
    if (time < .97) {
      goal.x = Math.min(goal.x, -.19 + clear * 1.28);
      goal.z = Math.max(goal.z, mixn(left ? .72 : .85, -.45, sm((time - .715) / .31)) * approach + launch.z * (1 - approach));
      if (goal.x < .32 && goal.x > -.505 && approach > .15) {
        const meet = sm((goal.x + .505) / .29) * sm((.32 - goal.x) / .155);
        goal.y = Math.max(goal.y, mixn(goal.y, railY(goal.z) + .324, meet * sm((approach - .15) / .576)));
      }
    }
    const landing = sm((time - .895) / .179);
    const next = sm((time - (left ? 1.195 : 1.378)) / .37);
    const z = (left ? -.335 : -.364) - next * .56;
    const level = below(GAP - z - .084);
    const down = V(left ? .628 : .866, level + FLAT + .19 * Math.sin(Math.PI * next), z);
    goal.lerp(down, landing);
    reach(A, leg(s), goal, 1, V(.93, .88, .18), .91 * approach * (1 - landing));
    if (landing > 0) plant(A, s, goal, Math.PI, landing);
  }
  folds(A); ankles(A);
  // Down on both feet, he goes on from there: the left one first, on the next step.
  const lands = read(A), on = sm((v - 1.45) / .3); return on > 0 ? joins(lands, away(6 + (v - 1.86) * BEAT, 7, .747), on) : lands;
}
/** Lying on the last steps and the landing, by `k`: the trunk on them, then head, arms and legs out of them. */
function lies(k: number) {
  if (k <= 0) return; const lift = clear(A, TRUNK, nose); A.bones.Hips.position.y += (lift > 0 ? lift : lift * .8) * k; A.root.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) { const h = deep(A, /^(Head|Neck|Jaw|.*Eye)$/, nose); if (h > .002) { twist(A, 'Neck', X, -Math.min(.14, h * 2.2) * k); twist(A, 'Head', X, -Math.min(.12, h * 1.6) * k); } }
  for (const s of ['Left', 'Right']) {
    for (let i = 0; i < 3; i++) { const el = deep(A, new RegExp(`^${s}(LowerArm|Hand|Thumb|Index|Middle|Ring|Little)`), nose); if (el > .002) reach(A, arm(s), pos(A, s + 'Hand').add(V(0, el * k, 0)), 1, s === 'Left' ? V(.4, .8, -.4) : V(-.6, .8, -.2), .5 * k); }
    for (let i = 0; i < 3; i++) { const d = deep(A, new RegExp(`^${s}(UpperLeg|LowerLeg|Foot|Toes)`), nose); if (d > .003) reach(A, leg(s), pos(A, s + 'Foot').add(V(0, d * k, 0)), 1); }
  }
}
// The hand follows the actual ankle. Its travel is limited by the bars and
// the reach of the tripping arm, even while the body rolls over the foot.
const LIE = V(-.416, .336, 1.244);
function fallSample(f: number) {
  const t = .072 + f * .626;
  const p = take(A, 'Prone', t);
  const a = take(A, 'Prone', .072).h, b = take(A, 'Prone', .60).h;
  const d = p.h.clone().sub(a);
  // Project the sideways drift and downward travel of the tumbling
  // performer along the grade. The tiny rebound is still in the track.
  const forward = .48 * d.x / (b.x - a.x) + .52 * d.y / (b.y - a.y);
  const h = V(LIE.x - .36 * (p.h.z - b.z), LIE.y + (p.h.y - b.y) * (t < .60 ? .68 : .24), mixn(.668, LIE.z, forward));
  return { p: at(spun(p, X, Math.atan2(RISE, RUN) * .502), h), forward };
}
function held(f: number) {
  const original = read(A), u = fallSample(f).forward;
  put(A, original);
  return V(-.214, .745, .487).add(tug(FROM.fall)).lerp(V(-.192, .782, .694), u).add(V(.008, .035, .06).multiplyScalar(strain(f)));
}
/** On the ground he pushes himself up and forward against the hand that has him: how much. */
const strain = (f: number) => sm((f - .92) / .3) * (1 - .8 * sm((f - 1.18) / .12)) + .8 * sm((f - 1.31) / .16) * (1 - .7 * sm((f - 1.48) / .1)) + .56 * .8 * sm((f - 1.59) / .14);
function falls(f: number): P {
  const { p, forward } = fallSample(f), from = trips(FROM.fall);
  const left = held(f), push = sm((f - .86) / .3), up = take(A, 'Rise', line(f, [.86, .95], [1.22, 1.78], [1.33, 1.58], [1.48, 1.98], [1.58, 1.8], [1.74, 2.15])[0]);
  const w = sm(f / .57);
  put(A, joins(from, p, w));
  if (push > 0) { const now = read(A), on = strain(f); put(A, mix(now, at(spun(up, X, .2), now.h.clone().add(V(.01 * on, .13 * on, .17 * on))), push * .9)); }
  const own = { Left: A.bones.LeftHand.quaternion.clone(), Right: A.bones.RightHand.quaternion.clone() };
  const supported = sm((f - .5) / .24);
  if (f > .78) looks(pos(A, 'Head').add(V(.8, -.2, .5)), .56 * sm((f - .78) / .2) * (1 - sm((f - 1.1) / .2)));
  // Leave the rail, break the fall on the landing. The hands stay put
  // while the filmed shoulders continue down and the elbows fold.
  for (const side of sides) {
    const left = side === 'Left', hand = pos(A, side + 'Hand');
    // Pushed up, the hands come nearer to the chest, one after the other.
    const nearer = sm((f - (left ? .9 : 1.02)) / .2), goal = V(left ? -.17 : mixn(-.751, -.7, nearer), .125 + .09 * Math.sin(Math.PI * nearer), (left ? 1.94 : 1.97) - .13 * nearer);
    const contact = sm(f / (left ? .667 : .616));
    hand.x = Math.min(hand.x, -.14);
    hand.lerp(goal, contact); hand.y = Math.max(goal.y, hand.y);
    reach(A, arm(side), hand, sm(f / .145), V(left ? mixn(-.55, .8, supported) : -.8, .48, -.35), .95);
    if (supported > 0) lays(side, own[side], Y, V(left ? .1 : -.2, 0, 1), 52, supported);
  }
  const free = pos(A, 'RightFoot');
  // The unrestrained foot clears the riser and comes to rest one step
  // below the caught ankle. Keep the two shoes apart on the narrow stair.
  const right = support.clone().lerp(V(-.845, .51 + FLAT + .023, .56), sm(forward));
  right.y = Math.max(right.y, mixn(right.y, free.y, .63), tread(GAP - right.z + .08) + FLAT);
  reach(A, leg('Right'), right, 1, V(-1, .18, .45), w);
  reach(A, leg('Left'), left, 1, V(-.36, -.57, .94), .95 * sm(f / .55));
  folds(A); ankles(A); return read(A);
}
/** Turned over on the back, propped on the arms, as whoever is held by one foot kicks with the other: a filmed front kick, laid down. The sole goes through the gap into his face. */
const FACE = V(.205, .885, .575), UPWARD = V(-.3, .42, .86).normalize(), CHEST = V(.42, .8, -.25).addScaledVector(UPWARD, -V(.42, .8, -.25).dot(UPWARD)).normalize();
function stomps(s: number): P {
  const film = line(s, [0, .2], [HIT.stomp, .43], [HIT.stomp + .5, .72])[0], p = take(A, 'SnapR', film), back = sm((s - HIT.stomp - .03) / .3), out = sm((s - .12) / (HIT.stomp - .12));
  const lain = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(UPWARD, CHEST), UPWARD, CHEST));
  const thrust = sm(s / HIT.stomp) * (1 - back);
  put(A, { q: { ...p.q, Hips: lain.multiply(p.q.Hips) }, h: V(-.37 + .11 * thrust, .35 + .07 * thrust, 1.13 - .1 * thrust) });
  for (const side of sides) { const left = side === 'Left', own = A.bones[side + 'Hand'].quaternion.clone(); reach(A, arm(side), V(left ? -.13 : -.82, .11, left ? 1.62 : 1.5), 1, V(left ? .6 : -.7, .3, .6), .9); lays(side, own, Y, V(left ? .3 : -.3, 0, 1), 52); }
  // Knee to the chest, then out; hit, it comes back the same way.
  const drawn = V(-.3, .74, .84), to = drawn.clone().lerp(FACE, out * (1 - back)), foot = held(FROM.stomp).add(V(-.03, .02, .03).multiplyScalar(back));
  reach(A, leg('Right'), to, 1, V(-.35, .8, .35), .9);
  { const sole = pos(A, 'RightToes').sub(pos(A, 'RightFoot')); turnTo(A, 'RightFoot', sole, V(.12, .96, .1)); }
  if (back > 0) foot.lerp(V(-.27, .62, .78), back);
  reach(A, leg('Left'), foot, 1, V(-.3, .8, .3), .9);
  looks(V(.4, .9, .55), .8);
  folds(A); ankles(A); return read(A);
}
/** After the kick from the ground: up from where they lie, round the end of the railing, over his feet and down his flight. Which foot is down, where, and when it is under them. */
const UP: [string, number, number, number][] = [['Right', .42, -.52, 1.5], ['Left', .7, -.2, 1.56], ['Right', 1.3, -.03, 1.84], ['Left', 1.585, .2, 1.55], ['Right', 1.87, .47, 1.3], ['Left', 2.155, .36, 1.06], ['Right', 2.519, .55, .78], ['Left', 2.882, .36, .5], ['Right', 3.246, .55, .22], ['Left', 3.61, .36, -.06], ['Right', 3.973, .55, -.34], ['Left', 4.337, .36, -.62]];
/** The middle between two bodies' feet, and which way they face. */
const ROUND: [number, number, number, number][] = [[0, -.44, 0, 1.47], [.45, -.42, 0, 1.56], [.95, -.34, 0, 1.68], [1.3, -.02, 0, 1.74], [1.585, .24, 0, 1.6], [1.87, .44, 0, 1.3], [2.155, .45, 0, 1.1], [2.519, .455, 0, .84], [2.882, .455, 0, .56], [3.246, .455, 0, .28], [3.61, .455, 0, 0], [3.973, .455, 0, -.28], [4.337, .455, 0, -.56]];
const floorOf = (z: number) => z > GAP ? 0 : below(GAP - z), mean = (z: number) => -.607 * Math.max(0, GAP - z) - .085 * sm((GAP - z + .1) / .2);
export const SHORT = { box: 0 };
/** The right hand turned as it holds the box where that stands. */
function holdsBox() {
  const h = pos(A, 'RightHand'), along = pos(A, 'RightMiddleProximal').sub(h).normalize(), out = pos(A, 'RightIndexProximal').sub(pos(A, 'RightLittleProximal')).cross(along).normalize(), now = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(along, out), along, out));
  const b = A.bones.RightHand, to = STANDS.hand.clone().multiply(now.invert()).multiply(b.getWorldQuaternion(Q())); b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(to)); b.updateWorldMatrix(false, true);
}
function rises(t: number): P {
  const c = flow(t, ...ROUND), yaw = line(t, [.8, 0], [1.3, 1.15], [1.75, 2.75], [2.05, Math.PI])[0], x = V(Math.cos(yaw), 0, -Math.sin(yaw)), go = sm((t - .85) / .4);
  // The film: on the hands, the knees under them, up. Then the run, turned the way they go.
  const r = Math.min(3.75, 2.05 + t * 1.4), film = take(A, 'Rise', r), gets = at(spun(film, Y, yaw), V(c.x, film.h.y + .08 * (1 - sm((r - 2) / 1.3)), c.z));
  let i = 2; while (i < UP.length - 1 && t > UP[i][1]) i++; const beat = i - 1 + (t - UP[i - 1][1]) / (UP[i][1] - UP[i - 1][1]), runs = take(A, 'Sprint', DOWN + (beat - 1) * LA / 2 + 10 * LA, true);
  put(A, joins(gets, at(spun(runs, Y, yaw), V(c.x, mean(c.z) + runs.h.y - .045, c.z)), go));
  const bows = sm((t - .26) / .3) * (1 - sm((t - TAKES - .1) / .28)); for (const b of ['Spine', 'Chest']) twist(A, b, x, .13 * bows - .09 * go); twist(A, 'Head', x, .1 * go); const own = { Left: A.bones.LeftHand.quaternion.clone(), Right: A.bones.RightHand.quaternion.clone() };
  for (const [s, x0, z0] of [['Left', -.24, .82], ['Right', -.6, .74]] as const) {
    const mine = UP.filter(([n]) => n === s), n = mine.findIndex(([, w]) => t < w - STANCE), b = mine[n < 0 ? mine.length - 1 : n], a = n > 0 ? mine[n - 1] : undefined;
    const from = a ? V(a[2], floorOf(a[3]) + FLAT, a[3]) : V(x0, tread(GAP - z0) + .09, z0), to = V(b[2], floorOf(b[3]) + FLAT, b[3]), ta = a ? a[1] + STANCE : b[1] - STANCE - .3, u = n < 0 ? 1 : clamp((t - ta) / (b[1] - STANCE - ta)), w = sm(u);
    const raise = (Math.abs(b[3] + .08) < .01 ? .4 : a ? .15 : .1) * Math.sin(Math.PI * u), goal = from.clone().lerp(to, w); goal.y = mixn(from.y, to.y, sm((u - .35) / .65)) + raise;
    const fwd = V(Math.sin(yaw), .15, Math.cos(yaw)); reach(A, leg(s), goal, 1, fwd.lerp(V(0, -1, .5), 1 - sm(t / .5)), .5);
  }
  // Both hands on the floor until the feet are under them; the right one takes the thermostat along.
  { const w = 1 - sm((t - .42) / .22); if (w > 0) part(A, arm('Left'), w, () => { reach(A, arm('Left'), V(-.12, .08, 1.95), 1, V(.7, .4, -.3), 1); lays('Left', own.Left, V(0, 1, 0), V(.1, 0, 1), 55); }); }
  // It goes up from the floor (the chest down after it), comes down over the box, and closes; only then does it lift it.
  { const w = 1 - sm((t - TAKES - .2) / .26), g = sm((t - .2) / (TAKES - .2)); if (w > 0) part(A, arm('Right'), w, () => {
    reach(A, arm('Right'), V(-.62, .08, 1.95), 1, V(-.7, .4, -.3), 1); lays('Right', own.Right, V(0, 1, 0), V(-.2, 0, 1), 55);
    if (g > 0) part(A, arm('Right'), g, () => { const far = pos(A, 'RightHand').distanceTo(pos(A, 'RightMiddleProximal')), to = V(0, 1, 0).applyQuaternion(STANDS.hand).multiplyScalar(-far).add(STANDS.palm); to.y += .24 * Math.sin(Math.PI * g ** .8) + .16 * sm((t - TAKES - .1) / .24); SHORT.box = reach(A, arm('Right'), to, 1, V(-.7, .4, -.3), 1); holdsBox(); }); }); }
  carry(sm((t - .95) / .33));
  // The free arm swings short beside the ribs: the railing and the flight above are next to it.
  { const w = sm((t - 1.05) / .3), front = V(Math.sin(yaw), 0, Math.cos(yaw)), out = V(front.z, 0, -front.x);
    const rest = pos(A, 'Spine').addScaledVector(front, .2).addScaledVector(out, .19).add(V(0, .02, 0));
    const hand = pos(A, 'LeftHand').sub(rest).clampLength(0, .13).add(rest);
    if (w > 0) reach(A, arm('Left'), hand, w, front.clone().multiplyScalar(-1).add(V(0, -.7, 0)).addScaledVector(out, .1), .85 * w); }
  looks(t < 1 ? V(-.95, .05, 2.2) : V(.75, -.1, .4), .6 * (t < 1 ? sm(t / .3) * (1 - sm((t - .7) / .3)) : sm((t - 1.5) / .3) * (1 - sm((t - 2.7) / .3))));
  folds(A, 1); for (const s of ['Left', 'Right']) { const under = t > 1 ? floorOf : (z: number) => tread(GAP - z); toes(s, under); for (let i = 0; i < 2; i++) { const d = deep(A, new RegExp(`^${s}(Foot|Toes)`), under); if (d > .006) reach(A, leg(s), pos(A, s + 'Foot').add(V(0, Math.min(d, .15), 0)), 1); } } ankles(A);
  // On the steps it is the same film as on the way down before.
  const run = read(A), w = sm((t - 1.98) / .26); return w > 0 ? joins(run, away((t - 2.155) * BEAT, 1, .455), w) : run;
}
/** Caught: from `GRABS` on he has the ankle and hauls it back to himself; the body hangs on it. */
const LONG = .68, CRAWLS = 2.15;
/** Where the ankle is as his hand closes, and where he pulls it: up, and to his side of the stairs' end. */
export function ankle(c: number) { const e = Math.max(0, c - GRABS); return V(-.2, .23, 1.64).lerp(V(.6, .52, 1.6), .38 * sm(e / .35) + .3 * sm((e - .35) / .4) + .32 * sm((e - .8) / .5)).add(V(0, .13 * sm(e / .35) * (1 - .6 * sm((e - .5) / .7)), 0)); }
/** The hips on all fours, over the floor. */
const crawled = (c: number) => { const p = take(A, 'Crawl', .1 + Math.max(0, c - .12) * CRAWLS), z = take(A, 'Crawl', .1).h; return { p, d: p.h.clone().sub(z) }; };
function dragged(c: number): P {
  const from = falls(FROM.taken + Math.min(c, .3) * .3), g = Math.min(c, GRABS), { p, d } = crawled(g), w = sm(c / .32);
  // Free, he goes on hands and knees, hand after hand, as in the film. Then the leg is pulled from under him: flat on the chest, and back.
  const flat = sm((c - GRABS - .04) / .42), on = V(LIE.x + .02 + d.x * .5, .4 + (p.h.y - .4), LIE.z + .13 + d.z * 1.12);
  put(A, joins(from, at(p, on), w));
  if (flat > 0) {
    const a = ankle(c), hips = on.clone(), n = 30;
    for (let i = 1; i <= n; i++) { const b = ankle(GRABS + (c - GRABS) * i / n), v = hips.clone().sub(b).setY(0), l = v.length(); if (l > LONG) hips.copy(b).addScaledVector(v, LONG / l); }
    hips.y = .19; const way = hips.clone().sub(a), yaw = Math.atan2(way.x, way.z) * sm((c - GRABS - .05) / 1.25);
    const lain = take(A, 'Prone', .072 + 2.1 * .626), claws = take(A, 'Scramble', .635 + (c - GRABS) * .5);
    put(A, joins(at(p, on), at(spun(mix(lain, claws, .8, UPPER), Y, yaw), hips), flat));
  }
  const own = { Left: A.bones.LeftHand.quaternion.clone(), Right: A.bones.RightHand.quaternion.clone() };
  if (flat > 0) lies(flat);
  for (const side of sides) {
    const left = side === 'Left', hand = pos(A, side + 'Hand'), foot = pos(A, side + 'Foot'), knee = pos(A, side + 'LowerLeg');
    if (flat > 0) { hand.lerp(V(pos(A, 'Hips').x + (left ? .16 : -.22), .13, pos(A, 'Hips').z + .78), flat * .8); }
    hand.y = Math.max(.125, hand.y); reach(A, arm(side), hand, w, V(left ? .7 : -.7, .5, -.3), .6 * w);
    // Knees and feet on what is under them: the last step, then the floor.
    const over = nose(knee.z) + .075 - knee.y; if (over > 0) A.bones.Hips.position.y += over * w * .5; A.root.updateMatrixWorld(true);
    foot.y = Math.max(foot.y, nose(foot.z) + .1); reach(A, leg(side), foot, w, V(0, -1, .5), .4 * w);
  }
  const knock = sm((c - 1.32) / .41) * (1 - sm((c - 1.75) / .3));
  if (knock) reach(A, arm('Right'), STANDS.at.clone().add(V(.026, .057, 0)), knock, V(-.7, .35, -.4));
  const caught = sm((c - GRABS + .22) / .22); if (caught > 0) reach(A, leg('Left'), ankle(c), caught, V(.75 * flat, .35 * flat - 1 + flat, .2), mixn(.5, .85, flat) * caught);
  for (const s of sides) { lays(s, own[s], Y, V(s === 'Left' ? .1 : -.1, 0, 1), 60, w * (s === 'Right' ? 1 - knock : 1)); }
  looks(c < GRABS ? V(-.5, .2, 4) : V(.5, .9, 1.4), .55 * (c < GRABS ? w * (1 - sm((c - GRABS + .15) / .15)) : sm((c - GRABS - .1) / .35)));
  folds(A, 1); ankles(A); return read(A);
}

const stairs = (z: number) => below(GAP - z);
const ground = (z: number) => z > GAP ? 0 : stairs(z);
const feetAt = { Left: V(.319, -.34 + .12, .711), Right: V(.627, -.51 + .127, .41) };
// His approach up the other flight. The cut is shared with Alex's.
function climbs(t: number) {
  const p = take(S, 'Climb', clamp(3.21 + (t + .25) * 2.93, 0, 3.27));
  const z = .35 + (p.h.z - 1.48) * 1.14;
  const h = V(.696 + p.h.x, p.h.y - .335 + .43 * (z - 1.5), z);
  put(S, at(p, h));
  for (const s of sides) {
    const foot = pos(S, s + 'Foot');
    foot.y = Math.max(ground(foot.z + .17) + .11, foot.y);
    plant(S, s, foot, 0, .66);
  }
  ankles(S); return read(S);
}
function brace(t: number, fall?: number): P {
  if (t <= -.56) return climbs(t);
  // He is pulled to and fro with the leg.
  const u = Math.min(4.21, .71 + 1.12 * t + (fall ?? 0) * .54), sways = fall === undefined ? tug(t) : V(-.01, .02, .05).multiplyScalar(strain(fall));
  const p = take(S, 'Brace', u);
  const yaw = -1.132;
  const d = p.h.clone().sub(take(S, 'Brace', .71).h).applyAxisAngle(Y, yaw);
  // With the ankle in his hand he leans away from it: the arm is long, the elbow is not before his face.
  const h = V(.351 + .13 * sm((fall ?? 0) / .4), .428, .285).add(d.multiply(V(.718, .34, .2))).addScaledVector(sways, .6);
  const w = sm((t + .56) / .38);
  put(S, joins(climbs(Math.min(t, -.18)), at(spun(spun(p, Y, yaw), Z, -.8 * Math.atan2(RISE, RUN)), h), w));
  for (const s of sides) {
    const foot = pos(S, s + 'Foot').lerp(feetAt[s], w);
    plant(S, s, foot, -.94 * w, w);
  }
  // Opposite palm against the lower rail and both legs taking his weight.
  reach(S, arm('Right'), V(.223, .423, .186), sm((t + .566) / .249), V(.4, -.35, -.9), .87);
  gaze(S, V(-.47, 1.05, 3.4), w);
  const out = sm((t + .306) / .275), give = pressure(t);
  const armEnd = V(-.286, .834, .629 + .033 * give).add(tug(t));
  const target = V(.194, .81, .646).lerp(armEnd, out);
  if (fall !== undefined) {
    const foot = held(fall);
    target.lerp(foot.add(V(.088, .078, -.012)), sm(fall / .16));
  }
  // The elbow hangs low all the way: raised, it was before his mouth.
  reach(S, arm('Left'), target, sm((t + .5) / .18), V(.25, -.75, -.35), .91);
  folds(S); ankles(S); return read(S);
}
/** On the step he comes down on: seat, back to the wall, half turned down the flight; his feet one step lower. */
const SEAT = V(1.2, 0, .47), SITS = -2.15, SOLES = { Left: V(.86, -.68 + .125, .24), Right: V(1.13, -.68 + .125, .16) };
const seated = (h: number): P => {
  // His hands go to his face; then he leans forward and pushes himself up, and it does not hold him yet: twice.
  const sits = take(S, 'Sits', 1 + h * .8), holds = take(S, 'Weeps', 1 + h * .7), tries = [2.1, 4.1].reduce((m, a) => Math.max(m, sm((h - a) / .5) * (1 - sm((h - a - .55) / .4))), 0);
  const p = mix(sits, holds, .85 * sm((h - .55) / .4) * (1 - .6 * tries), /^(Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand))$/), rises = take(S, 'Leans', .8 + .62 * tries);
  const q = mix(p, rises, tries, /^(Hips|Spine|Chest|UpperChest|(Left|Right)UpperLeg)$/);
  return at(spun(q, Y, SITS), SEAT.clone().add(V(-.1 * tries, Math.max(0, rises.h.y - .69) * tries, -.05 * tries)));
};
/** The height at which that seat touches the step. */
SEAT.y = (() => { put(S, seated(1.3)); S.skin(); let low = 9; for (const q of S.parts) for (let i = 0; i < q.n; i++) if (/^Hips$/.test(q.dom[i])) low = Math.min(low, q.out[i * 3 + 1]); return -.51 - low + .004; })();
// Start the reaction on the contact picture. Advance the head, torso and
// seat on the same captured fall, staggered by their distance from the hit.
function struck(from: P, h: number, free = false): P {
  if (h <= 0) return from;
  const time = .228 + Math.min(h, .9) * .873;
  const down = sm((h - .3) / .42), turned = mixn(-1.43, SITS, down);
  const back = (t: number) => spun(take(S, 'Knock', t), Y, turned);
  const q = back(time), ref = back(.228), head = back(time + .127);
  const u = clamp((ref.h.y - q.h.y) / .72);
  const p = mix(mix(from, q, sm(h / .245)), head, sm(h / .081), /^(Head|Neck)$/);
  const where = from.h.clone().lerp(SEAT, u * .5 + .5 * sm(h / .72));
  put(S, joins(at(p, where), seated(h), sm((h - .42) / .4)));
  // The wall stops the backward fall at the shoulder blades.
  const up = pos(S, 'Head').sub(pos(S, 'Hips'));
  if (up.x > .17) turnTo(S, 'Hips', up, V(.17, Math.sqrt(Math.max(.01, up.lengthSq() - .17 ** 2 - up.z ** 2)), up.z));
  // The hand that was hit comes straight back to him, the elbow low.
  if (!free) {
    const gone = sm(h / .15), hand = V(-.1, .86, .68).add(V(.008, .035, .06).multiplyScalar(strain(FROM.stomp))).lerp(V(.5, .72, .56), gone);
    reach(S, arm('Left'), hand, 1 - sm((h - .12) / .26), V(.25, -.95, -.2), .95);
  }
  // The other one catches him on the step beside him, and stays: he pushes himself up on it.
  const props = sm((h - .3) / .3);
  reach(S, arm('Right'), V(1.36, -.68 + .1, .2), props, V(.5, .3, -.8), .8);
  for (const s of sides) {
    const foot = feetAt[s].clone().lerp(SOLES[s], down);
    foot.y = Math.max(foot.y + .05 * Math.sin(Math.PI * down), ground(foot.z + .078) + .115);
    plant(S, s, foot, mixn(-.94, SITS + (s === 'Left' ? .15 : -.1), down));
  }
  folds(S); ankles(S); return read(S);
}
function gropes(f: number) { return brace(FROM.fall, f); }
export function sebi(part: Part, t: number): P {
  if (part === 'run' || part === 'trip') return brace(t);
  if (part === 'kick' || part === 'vault') {
    const k = part === 'kick' ? t : FROM.vault + t;
    // The leg comes free on the backswing. Make room for it through
    // the same slot instead of kicking through the blocking arm.
    const block = brace(FROM.kick);
    put(S, block);
    reach(S, arm('Left'), V(.192, .823, .6), sm((k - .039) / .208), V(.3, -.75, -.3), .97);
    folds(S); ankles(S);
    return struck(read(S), k - HIT.kick, true);
  }
  if (part === 'fall') return gropes(t);
  if (part === 'stomp' || part === 'up') return struck(gropes(FROM.stomp), t + (part === 'up' ? FROM.up : 0) - HIT.stomp);
  return takes(t);
}
const under = (of: RegExp) => { S.skin(); let w = 0; for (const q of S.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] > .09) w = Math.max(w, ground(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
/** His feet, lifted out of what they are in. */
function lifts() { for (const s of ['Left', 'Right']) for (let i = 0; i < 2; i++) { const d = under(new RegExp(`^${s}(Foot|Toes)`)); if (d < .006) break; reach(S, leg(s), pos(S, s + 'Foot').add(V(0, Math.min(d, .2), 0)), 1); } }
/** Up the last steps, round the end of the railing, down to the foot; and backwards with it. */
const LS = S.clips.get('Sprint').len, WAY: [string, number, number][] = [['Right', .3, .11], ['Left', .5, .14], ['Right', .42, .41], ['Left', .56, .69], ['Right', .42, .97], ['Left', .58, 1.32], ['Right', .5, 1.68], ['Left', .42, 1.46]];
function takes(c: number): P {
  const from = gropes(FROM.taken + Math.min(c, .3) * .4), e = c - GRABS, m = Math.min(c, GRABS) * 1.45 / GRABS + Math.max(0, c - GRABS), u = clamp(m / 1.1) * 5 + 1, i = Math.min(5, Math.floor(u)), w = sm(u - i), a = WAY[i], b = WAY[Math.min(i + 1, 7)];
  // (Which foot is on which step: each in turn over the other.)
  const foot = (s: string) => { let was = WAY.findIndex(([n]) => n === s), to = was; for (let n = 0; n < WAY.length; n++) if (WAY[n][0] === s) { if (n <= i) was = to = n; else if (n === i + 1) { to = n; break; } else break; } const A0 = WAY[was], B0 = WAY[to], v = to === was ? 0 : w; const z = mixn(A0[2], B0[2], v); return V(mixn(A0[1], B0[1], v), mixn(stairs(A0[2]), stairs(B0[2]), sm(v * 1.6)) + .1 + .1 * Math.sin(Math.PI * v), z); };
  const L = foot('Left'), R = foot('Right'), mid = L.clone().add(R).multiplyScalar(.5), climb = spun(take(S, 'Sprint', (u % 2) / 2 * LS, true), Y, line(m, [0, 0], [.92, 0], [1.33, -1.6])[0]);
  let p = at(climb, V(mid.x, mid.y - .1 + .84, mid.z + .04)); p = joins(from, p, sm(c / .355));
  const stoop = sm((m - 1.04) / .38);
  if (stoop > 0) { const an = ankle(c), h = spun(take(S, 'Haul', 2 + Math.max(0, e) * 1.15), Y, line(m, [1, -1.75], [2.05, -1.5])[0]), far = .74 + .08 * sm(e / .4); p = mix(p, at(h, V(Math.min(an.x + far - .16 - .12 * sm(e / .3), 1.2), .78 - .24 * (1 - .6 * sm(e / 1.3)), an.z + .3 - .1 * sm(e / .3))), stoop); }
  put(S, p);
  if (c < 1.91) { const r = pos(S, 'RightHand'); r.x = Math.max(.32, r.x); r.z = Math.max(r.z, c > 1.26 ? 1.485 : r.z); reach(S, arm('Right'), r, sm(c / .14) * (1 - sm((c - 1.53) / .38)), V(.4, -.4, .44), .89); }
  if (c < .36) reach(S, arm('Left'), V(.29, .843, .6), sm(c / .146) * (1 - sm((c - .16) / .19)), V(.25, -.75, -.35));
  if (stoop < 1) for (const [s, f] of [['Left', L], ['Right', R]] as const) reach(S, leg(s), f, (1 - stoop) * sm(c / .37), V(0, 0, 1), .3);
  if (stoop > 0) { for (const s of ['Left', 'Right']) { const low = pos(S, s + 'Foot'); if (low.y < .1) reach(S, leg(s), low.setY(.1), stoop); }
    const k = sm((c - GRABS + .3) / .3); reach(S, arm('Left'), ankle(c).add(V(.06, .075, 0)), k, V(.3, -.3, 1), .6 * k); }
  folds(S, 1); ankles(S); lifts(); return read(S);
}
export const pose = (F: Fig, p: P) => { put(F, p); F.settle(); F.skin(); };
/** Boxes as something draw() takes. */
export const wood = (() => { const n = WOOD.length * 24, out = new Float32Array(n * 3), idx: number[] = []; WOOD.forEach(([c, s, t], b) => { const g = new THREE.BoxGeometry(s[0], s[1], s[2]).rotateX(t).translate(c[0], c[1], c[2]), p = g.getAttribute('position'), ix = g.index!; for (let i = 0; i < 24; i++) out.set([p.getX(i), p.getY(i), p.getZ(i)], (b * 24 + i) * 3); for (let i = 0; i < ix.count; i++) idx.push(b * 24 + ix.getX(i)); });
  return { m: { name: 'Shoe' }, n, out, idx: Uint32Array.from(idx), dom: Array(n).fill('') }; })();
/** One part of it, picture by picture. Where a bone turns more than `MOST` degrees from one to the next it is spread over its neighbours; not over the cut. */
// Retargeting can put the elbow on the wrong side of an otherwise correct
// wrist contact. Search around the line to the contact, keeping both lengths
// and the hand/foot fixed. Penalise side bend, twist and knees in the stairs.
function fitJoint(F: Fig, s: Side, elbow: boolean, part: Part) {
  const [u, l, e] = elbow ? arm(s) : leg(s), base = elbow ? 'UpperChest' : 'Hips';
  const rest = REST[F.who], sign = s === 'Left' ? 1 : -1;
  const start = pos(F, u), joint = pos(F, l), end = pos(F, e);
  const a = joint.clone().sub(start), b = end.clone().sub(joint);
  const bend = a.angleTo(b);
  if (bend < .245) return;
  const axis = end.clone().sub(start).normalize(), parent = F.bones[base].getWorldQuaternion(Q()).multiply(rest[base].q.clone().invert());
  const home = rest[l].p.clone().sub(rest[u].p).normalize();
  const fold = elbow ? V(sign, 0, 0).applyQuaternion(rest[u].q) : V(0, 0, -1);
  fold.addScaledVector(home, -home.dot(fold)).normalize();
  const inv = parent.clone().invert(), limit = (elbow ? 99 : 44) / 57.3;
  const excess = (n: number) => Math.max(0, n) ** 2;
  const prone = F === A && (part === 'fall' || part === 'stomp' || part === 'taken');
  let score = Infinity, best = 0, roll = 0;
  for (let i = 0; i <= 90; i++) {
    const angle = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI / 45;
    const v = a.clone().applyAxisAngle(axis, angle), dir = v.clone().normalize().applyQuaternion(inv);
    const lower = b.clone().applyAxisAngle(axis, angle).normalize().applyQuaternion(inv);
    lower.addScaledVector(dir, -lower.dot(dir)).normalize();
    const neutral = fold.clone().applyQuaternion(Q().setFromUnitVectors(home, dir));
    const turn = Math.atan2(neutral.clone().cross(lower).dot(dir), neutral.dot(lower));
    const out = dir.x * sign;
    let cost = .018 * angle ** 2 + excess(Math.abs(turn) - limit - .32) * 2;
    if (elbow) {
      cost += 20 * (excess(-.81 - out) + excess(-.84 - dir.z));
    } else {
      const forward = Math.atan2(dir.z, -dir.y);
      cost += 12 * (excess(-.47 - out) + excess(out - .79) + excess(-.68 - forward) + excess(forward - 2.16));
    }
    const mid = start.clone().add(v);
    if (prone && !elbow) {
      cost += 400 * (excess(tread(GAP - mid.z) + .09 - mid.y) + excess(mid.x + .124));
      for (let j = 1; j <= 4; j++) {
        const sample = mid.clone().lerp(end, j / 5);
        cost += 140 * excess(tread(GAP - sample.z + .052) + .082 - sample.y);
      }
    }
    if (F === A && part === 'vault' && start.y > .68) {
      // A shin can straddle the rail even when both its ends are clear.
      for (const point of [start, end]) for (let j = 0; j < 5; j++) {
        const sample = mid.clone().lerp(point, j / 5);
        const edge = Math.abs(sample.x) - (elbow ? .1 : .123);
        if (edge < 0) cost += 860 * excess(Math.min(-edge, railY(sample.z) + .125 - sample.y));
      }
    }
    if (F === S && elbow && end.x < .1) cost += 250 * sm((.13 - mid.x) / .09) * (excess(Math.abs(mid.z - .607) - .064) + excess(.69 - mid.y)); // (Between the bars only once it is there.)
    if (cost < score) { score = cost; best = angle; roll = turn; }
    if (score <= .018 * angle ** 2) break;
  }
  const old = F.bones[u].getWorldQuaternion(Q()), keep = F.bones[e].getWorldQuaternion(Q());
  const dir = a.clone().applyAxisAngle(axis, best).normalize().applyQuaternion(inv);
  const goal = parent.multiply(Q().setFromUnitVectors(home, dir)).multiply(Q().setFromAxisAngle(home, clamp(roll, -limit, limit))).multiply(rest[u].q);
  const weight = sm((bend - .245) / .4);
  const set = (name: string, q: THREE.Quaternion) => {
    const bone = F.bones[name];
    bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(q));
    bone.updateWorldMatrix(false, true);
  };
  set(u, old.slerp(goal, weight));
  turnTo(F, l, pos(F, e).sub(pos(F, l)), end.clone().sub(pos(F, l)));
  set(e, keep);
}

// Use the measured skin after angular filtering. In particular a toe cap
// and curled fingers extend beyond the end of the skeleton.
function contacts(F: Fig, part: Part, t: number, p: P) {
  put(F, p);
  const upper = part === 'run' && t < T.cut;
  const footFloor = (x: number, z: number) => upper && F === A ? 1.7 + tread(z - GAP + 2.8)
    : x < 0 ? tread(GAP - z) : ground(z);
  const prone = F === A && (part === 'fall' || part === 'stomp' || part === 'taken' || part === 'up');
  const atRail = F === A && (part === 'trip' || part === 'kick' || part === 'vault' && t < .87);
  for (let pass = 0; pass < 3; pass++) {
    F.skin();
    const foot = [0, 0], palm = [0, 0];
    for (const q of F.parts) for (let i = 0; i < q.n; i++) {
      const b = q.dom[i], j = +(b[0] === 'R'), x = q.out[3 * i], y = q.out[3 * i + 1], z = q.out[3 * i + 2];
      if (/Foot|Toes/.test(b)) foot[j] = Math.max(foot[j], footFloor(x, z) - y + .003);
      if ((prone || atRail) && /Hand|Thumb|Index|Middle|Ring|Little/.test(b)) {
        if (prone && z > GAP) palm[j] = Math.max(palm[j], .003 - y);
        if (atRail && !j && Math.abs(x) < .034 && z <= GAP) palm[j] = Math.max(palm[j], railY(z) + .038 - y);
      }
    }
    if (Math.max(...foot, ...palm) < .002) break;
    for (const [j, s] of sides.entries()) {
      if (foot[j] > .002) reach(F, leg(s), pos(F, s + 'Foot').addScaledVector(Y, Math.min(foot[j], .16)));
      if (palm[j] > .002) reach(F, arm(s), pos(F, s + 'Hand').addScaledVector(Y, Math.min(palm[j], .12)));
    }
    ankles(F);
  }
  return read(F);
}
const MOST = 23;
export function bake(F: Fig, who: (part: Part, t: number) => P, part: Part, a: number, b: number, fps = 30) {
  const f = Array.from({ length: Math.round((b - a) * fps) + 1 }, (_, i) => {
    const t = (a * fps + i) / fps;
    return { t, p: who(part, t) };
  }), cut = f.findIndex(({ t }) => part === 'run' && t >= T.cut), side = (i: number) => cut >= 0 && i < cut;
  for (const frame of f) {
    put(F, frame.p);
    for (const s of sides) {
      fitJoint(F, s, true, part);
      fitJoint(F, s, false, part);
    }
    ankles(F); frame.p = read(F);
  }
  for (const k of NA[F.who]) for (let turn = 0; turn < 60; turn++) {
    const far = f.map(({ p }, i) => i && side(i) === side(i - 1) ? p.q[k].angleTo(f[i - 1].p.q[k]) * 57.3 : 0); if (Math.max(...far) <= MOST) break;
    const was = f.map(({ p }) => p.q[k].clone()), near = (i: number, by: number) => { const n = clamp(i + by, 0, f.length - 1); return was[side(n) === side(i) ? n : i]; };
    f.forEach(({ p }, i) => { if (Math.max(...[-1, 0, 1, 2].map((n) => far[i + n] ?? 0)) > MOST) p.q[k].copy(near(i, -1)).slerp(near(i, 1), .5).slerp(was[i], .5); });
  }
  // Restore contacts lost when smoothing the large rotations at the
  // obstacle. The handrail clearance is smaller than the width of a shoe.
  for (const frame of f) {
    if (F === A && (part === 'stomp' || part === 'vault' && frame.t < .84)) {
      const raw = who(part, frame.t);
      for (const side of sides) {
        put(F, raw);
        const point = pos(F, side + 'Foot');
        put(F, frame.p);
        reach(F, leg(side), point);
        fitJoint(F, side, false, part);
        ankles(F); frame.p = read(F);
      }
    }
  }
  // No foot or knee goes further between two pictures than a fast leg can swing it: the way over the railing is spread over its neighbours.
  if (F === A && part === 'vault') for (const s of sides) {
    const [foot, knee] = ([['Foot', .2], ['LowerLeg', .15]] as const).map(([bone, most]) => {
      const way = f.map(({ p }) => { put(F, p); return pos(F, s + bone); });
      for (let turn = 0; turn < 160; turn++) {
        const far = way.map((v, i) => i ? v.distanceTo(way[i - 1]) : 0); if (Math.max(...far) <= most) break;
        const old = way.map((v) => v.clone());
        way.forEach((v, i) => { if (i && i < way.length - 1 && Math.max(far[i - 1], far[i], far[i + 1], far[i + 2] ?? 0) > most) v.copy(old[i - 1]).lerp(old[i + 1], .5).lerp(old[i], .5); });
      }
      return way;
    });
    f.forEach((frame, i) => {
      put(F, frame.p); if (foot[i].distanceTo(pos(F, s + 'Foot')) < .004 && knee[i].distanceTo(pos(F, s + 'LowerLeg')) < .004) return;
      reach(F, leg(s), foot[i], 1, knee[i].clone().sub(pos(F, s + 'UpperLeg').lerp(foot[i], .5)), 1); ankles(F); frame.p = read(F);
    });
  }
  for (const frame of f) frame.p = contacts(F, part, frame.t, frame.p);
  return f;
}
import { railEye, RAIL } from '../../../shared/rail/stage.ts'; import { HZ } from '../../../shared/constants.ts';
if (import.meta.main) {
  // MOMENTS=trip:.3,kick:.36: those only, else
  // PART, A, B, STEP, VIEW (side, over, tv, close, top), COLS, W, OUT: grey pictures of a part.
  const part = (process.env.PART ?? 'trip') as Part, from = +(process.env.A ?? 0), to = +(process.env.B ?? 1), cols = +(process.env.COLS ?? 6), step = +(process.env.STEP ?? .1), W = +(process.env.W ?? 300), H = Math.round(W * (process.env.VIEW === 'cam' ? .46 : .75)), pics: Uint8Array[] = [];
  const VIEWS: Record<string, [THREE.Vector3, THREE.Vector3, number]> = { side: [V(-4.5, 1.1, .5), V(0, .7, .5), 38], over: [V(4, 1.5, .9), V(0, .5, .5), 42], tv: [V(-1.05, .75, 3.4), V(-.05, .95, .3), 46], close: [V(-1.1, 1.3, 1.5), V(0, .85, .5), 42], front: [V(.75, 1.25, 3.5), V(.05, .7, .3), 46], top: [V(.01, 5, .4), V(0, .5, .4), 40] };
  const list: [Part, number][] = process.env.MOMENTS ? process.env.MOMENTS.split(',').map((m) => { const [a, b] = m.split(':'); return [a as Part, +b]; }) : Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => [part, from + i * step]);
  for (const [part, g] of list) { const p = alex(part, g), q = sebi(part, g); pose(A, p); pose(S, q);
    for (const v of (process.env.VIEW ?? 'side').split(',')) { const c = v === 'cam' ? railEye({ kind: 'chase', id: 'rail', part, at: 0 } as any, (g - (part === 'run' ? T.from : part === 'trip' ? T.held : 0)) * HZ) : undefined, [eye, look, fov] = c ? [V(c.z - RAIL.z, c.y, RAIL.x - c.x), V(c.tz - RAIL.z, c.ty, RAIL.x - c.tx), /* COVER: what the bars leave */ 2 * Math.atan(.817 * Math.tan(c.fov * Math.PI / 360)) * 180 / Math.PI] as const : VIEWS[v]; pics.push(draw({ who: 'both', parts: [wood, ...A.parts, ...S.parts] } as any, W, H, eye, look, fov)); } }
  sheet(import.meta.dirname + `/../../../logs/m168/out/${process.env.OUT ?? 'scene'}.jpg`, pics, W, H, cols);
}
