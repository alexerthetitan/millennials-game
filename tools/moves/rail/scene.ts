// M-168: the two of them at the banister on one timeline for each part (seconds of the film). Xer's idea (2026-12-28): Sebi comes up the lower flight, his face to
// the camera, and puts a straight arm through the bars to trip them; they kick him in the head and jump the railing over him, or fall. Metres of the scene: z the way they
// run (down the last flight to the landing), x to their left (over the railing to the flight below), y up from the landing. Filmed clips joined; feet stand on the real steps, hands and feet reach what they touch. Bakes Rail* (bake.ts).
import { figure, draw, sheet, type Fig } from './figure.ts'; import * as THREE from 'three'; import { STANDS } from '../../../shared/act4/rail.ts';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mixn = (a: number, b: number, u: number) => a + (b - a) * u;
export const A = await figure('alex'), S = await figure('sebi');
/** A number to try another value of from outside. */
const E = (k: string, v: number) => +(process.env[k] ?? v);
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
const REACH = long(A, arm('Left'));
export const LEG = long(A, leg('Left')), ARM = long(S, arm('Right'));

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
export const HIT = { kick: .36, stomp: .18 } as const, GRABS = 2.1, /** `up`: the right hand has the thermostat. */ TAKES = .62;
/** Where each part takes over from the one before, on that one's clock. */
const FROM = { kick: .32, fall: .42, vault: .95, taken: 2.1, stomp: 1.75, up: 1.2 } as const;
const line = (t: number, ...keys: [number, ...number[]][]) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], u = sm((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, n) => mixn(v, b[n + 1], u)); };
/** Through all of them without a stop at any. */
const flow = (t: number, ...k: [number, number, number, number][]) => { const n = k.length; if (t <= k[0][0]) return at3(k[0].slice(1)); if (t >= k[n - 1][0]) return at3(k[n - 1].slice(1)); let i = 0; while (t > k[i + 1][0]) i++; const d = (j: number, c: number) => j <= 0 || j >= n - 1 ? 0 : (k[j + 1][c] - k[j - 1][c]) / (k[j + 1][0] - k[j - 1][0]), L = k[i + 1][0] - k[i][0], u = (t - k[i][0]) / L;
  return at3([1, 2, 3].map((c) => (2 * u ** 3 - 3 * u * u + 1) * k[i][c] + (u ** 3 - 2 * u * u + u) * L * d(i, c) + (3 * u * u - 2 * u ** 3) * k[i + 1][c] + (u ** 3 - u * u) * L * d(i + 1, c))); };
const at3 = (v: number[]) => V(v[0], v[1], v[2]);
/** From one part's pose into the next one's. */
const joins = (a: P, b: P, w: number) => w >= 1 ? b : mix(a, b, w);

const LA = A.clips.get('Sprint').len;
/** The sprint's own moment with the left foot under the hips, down; and how high each foot goes. */
const DOWN = (() => { let best = 0, d = 9; for (let i = 0; i < 60; i++) { const t = i * LA / 60; put(A, take(A, 'Sprint', t, true)); const f = pos(A, 'LeftFoot'), h = pos(A, 'Hips'), b = pos(A, 'RightFoot'); const v = Math.abs(f.z - h.z - .03) + (f.y > b.y ? 9 : 0); if (v < d) { d = v; best = t; } } return best; })();
const FLAT = (() => { put(A, take(A, 'Sprint', DOWN, true)); return pos(A, 'LeftFoot').y; })();
/** A foot on every step, so many a second: as fast as a person really runs down stairs. */
export const PACE = 3.5; const HALF = 1 / PACE, STANCE = .4 * HALF, LANE = -.36;
/** The treads with their edges rounded off: never under them. */
const edges = (d: number) => { const f = d / RUN, n = Math.floor(f); return d <= 0 ? 0 : Math.min(1.7, RISE * (n + 1 + sm((f - n - .84) / .16))); };
/** Where a foot is across the stairs while it is down: the sprint lets it drift, a foot on a step does not. */
const DOWN_X = Object.fromEntries((['Left', 'Right'] as const).map((s, i) => { put(A, take(A, 'Sprint', DOWN + i * LA / 2, true)); return [s, pos(A, s + 'Foot').x]; }));
/** Running down, `g` before the last foot is down, `last` metres from the landing's edge. `first` 1: the right foot is the last. */
function run(g: number, last: number, first: 0 | 1 = 0) {
  const spot = (k: number) => last + k * RUN, k = -g / HALF, d = spot(k), over = slope(d + .04);
  const p = take(A, 'Sprint', DOWN + g / HALF * LA / 2 + (first ? LA / 2 : 0), true);
  put(A, at(p, V(p.h.x, over + p.h.y - .035, -d)));
  // (On the flat a sprint leans far forward: down steps the trunk is nearly upright.)
  for (const b of ['Spine', 'Chest']) twist(A, b, X, -.09); twist(A, 'Head', X, .1);
  for (const [s, odd] of [['Left', first], ['Right', 1 - first]] as const) {
    const raw = pos(A, s + 'Foot'), m = Math.floor((k - odd) / 2) * 2 + odd, ta = -(m + 2) * HALF + STANCE, tb = -m * HALF - STANCE, u = clamp((g - ta) / (tb - ta)), a = spot(m + 2), b = spot(m), w = sm(u), z = mixn(a, b, w);
    const seat = pos(A, s + 'UpperLeg').y - .62 * LEG, lift = .17 * Math.sin(Math.PI * u), floor = mixn(tread(a), tread(b), sm((u - .4) / .6));
    reach(A, leg(s), V(mixn(DOWN_X[s], raw.x, sm(1.6 * Math.sin(Math.PI * u))), Math.max(Math.min(floor + FLAT + lift, Math.max(seat, floor + FLAT)), edges(z) + FLAT * sm(Math.sin(Math.PI * u) * 3)), -z), 1);
  }
  return { p: read(A), d };
}
/** The right foot is down here as the left shin comes against his arm; the arm: its line lies in the middle of the gap between two bars. */
const LAST = GAP - .42, ARM_AT = V(-.4, .75, .6);
const MOSTS: Record<string, number> = { LeftFoot: 52, RightFoot: 52, Neck: 34, Head: 36, LeftHand: 62, RightHand: 62 };
const REST_AT = Object.fromEntries([A, S].map((F) => { F.reset(); return [F.who, Object.fromEntries(Object.keys(MOSTS).map((b) => [b, F.bones[b].quaternion.clone()]))]; }));
/** No ankle, neck or wrist past what one gives. */
function ankles(F: Fig) { for (const [b, most] of Object.entries(MOSTS)) { const q = F.bones[b].quaternion, r0 = REST_AT[F.who][b], far = q.angleTo(r0) * 57.3; if (far > most) { q.slerp(r0, 1 - most / far); F.bones[b].updateWorldMatrix(false, true); } } }
/** The steps under a foot: turned until it is in none. */
function toes(side: string, floor = (z: number) => tread(GAP - z)) { for (let i = 0; i < 6; i++) { const d = deep(A, new RegExp(`^${side}(Foot|Toes)`), floor); if (d < .004) break; twist(A, side + 'Foot', X, -Math.min(.25, d * 4)); } }
/** Alex looks at something: the neck a third of it, the head the rest, as far as they go. */
function looks(to: THREE.Vector3, w: number) { for (const [b, k] of [['Neck', .35], ['Head', 1]] as const) { const f = V(0, 0, 1).applyQuaternion(A.bones.Head.getWorldQuaternion(Q()).multiply(REST[A.who].Head.q.clone().invert())), t = to.clone().sub(pos(A, 'Head')).normalize(); turnTo(A, b, f, f.clone().lerp(t, k * w)); A.bones[b].updateWorldMatrix(false, true); } }
const railY = (z: number) => .95 + .607 * (GAP - z);
/** The left hand on the railing from above: the palm on it, the wrist as the film has it. */
const onRail = (z: number, w: number, own: THREE.Quaternion, pole = V(-.4, -.4, -.8), along = V(.75, -.3, .55)) => { if (w > 0) part(A, arm('Left'), w, () => { reach(A, arm('Left'), V(-.07, railY(z) + .078, z), 1, pole, 1); lays('Left', own, V(-.1, .85, .5), along, 35); }); };

/** The line over the noses of the steps, and the landing: what lies on the flight lies on this. */
const nose = (z: number) => { const d = GAP - z; return d <= -.12 ? 0 : d <= 0 ? .17 * (1 + d / .12) : Math.min(1.7, .17 + .607 * d); };
/** How deep the skin of these bones is in something, now. */
const deep = (F: Fig, of: RegExp, floor: (z: number) => number) => { F.skin(); let w = 0; for (const q of F.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] < .02) w = Math.max(w, floor(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
const TRUNK = /^(Hips|Spine|Chest|UpperChest)$/;
/** The same, but also how far they are clear of it (below 0). */
const clear = (F: Fig, of: RegExp, floor: (z: number) => number) => { F.skin(); let w = -9; for (const q of F.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] < .02) w = Math.max(w, floor(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
/** Alex, by part. */
export function alex(part: Part, t: number): P {
  if (part === 'run') {
    // The flight above, seen from the half-landing: the same run, turned round.
    if (t < T.cut) { const { p } = run(t - T.cut - .15, .3, 1), q = spun(p, Y, Math.PI); return at(q, V(.72 - p.h.x, p.h.y + 1.7, GAP - 2.8 - p.h.z)); }
    const { p } = run(t + .02, LAST, 1); put(A, at(p, p.h.clone().add(V(LANE, 0, GAP)))); for (const f of ['Left', 'Right']) toes(f); ankles(A); return read(A);
  }
  if (part === 'trip') return trips(t);
  if (part === 'kick') return kicks(t);
  if (part === 'vault') return vaults(t);
  if (part === 'fall') return falls(t);
  if (part === 'up') return rises(t);
  if (part === 'stomp') return falls(FROM.stomp + t * .3, 1, t);
  return dragged(t);
}
function trips(g: number): P {
  const r = run(Math.min(g, 0) + .02, LAST, 1).p, k = sm(g / .35), p0 = at(r, r.h.clone().add(V(LANE, 0, GAP)));
  if (g <= 0) { put(A, p0); for (const f of ['Left', 'Right']) toes(f); ankles(A); return read(A); }
  // The shin stays behind on his arm, the body goes on over it.
  const go = g / (1 + g * .55), lean = take(A, 'Stumble', .25 + go * .6), p = mix(p0, lean, .55 * k);
  put(A, at(p, p0.h.clone().add(V(-.02 * k, -.02 * k - .16 * go * go, .5 * go))));
  const own = p.q.LeftHand.clone();
  twist(A, 'Hips', X, .3 * k + .2 * go); for (const b of ['Spine', 'Chest']) twist(A, b, X, .1 * k); for (const b of ['Neck', 'Head']) twist(A, b, X, -.12 * k); twist(A, 'Head', Y, .25 * k);
  twist(A, 'RightUpperArm', V(1, 0, .4), -.7 * k); twist(A, 'RightUpperArm', Z, -.35 * k);
  reach(A, leg('Right'), V(LANE - .12, tread(LAST) + FLAT + .05 * sm((go - .15) / .3), GAP - LAST + .02 * go), 1);
  const shin = V(LANE + .1, .69 + .02 * k, .5 - .07 * k); reach(A, leg('Left'), pos(A, 'LeftFoot').lerp(shin, sm(g / .13)), 1, V(0, -.2, 1), .5 * k);
  onRail(.92, sm((g - .05) / .2), own); looks(HEAD, .75 * sm((g - .06) / .25)); folds(A, k); for (const f of ['Left', 'Right']) toes(f); ankles(A); return read(A);
}
/** Where the foot meets his head, and how the ankle lies then. */
const HEAD = V(.2, .88, .6), ANKLE = V(.035, .87, .6);
function kicks(k: number): P {
  const from = trips(FROM.kick + k * .3), hit = HIT.kick;
  // Back on the standing foot, round to him, the knee up, and the sole through the gap.
  const clip = line(k, [0, .32], [hit - .12, .5], [hit, .66], [hit + .08, .69], [.62, .82], [.95, 1.0])[0], f = spun(take(A, 'Front', clip), Y, line(k, [0, .5], [hit - .1, 1.3], [1, 1.35])[0]);
  const h = at3(line(k, [0, -.4, 1.34, .66], [hit - .12, -.6, 1.36, .54], [hit, -.55, 1.33, .56], [.62, -.56, 1.38, .56], [.95, -.42, 1.34, .57]));
  put(A, joins(from, at(f, h), sm(k / .2))); const own = A.bones.LeftHand.quaternion.clone();
  twist(A, 'Hips', Z, .14 * sm((k - .1) / .2) * (1 - sm((k - .5) / .3)));
  reach(A, leg('Right'), V(-.5, .51 + FLAT, .46), 1);
  const goal = at3(line(k, [0, -.3, .69, .43], [hit - .13, -.32, .98, .52], [hit, ...ANKLE.toArray()], [hit + .07, ANKLE.x + .05, ANKLE.y, .6], [hit + .24, -.36, .95, .54], [.95, -.24, .51 + FLAT, .5]));
  reach(A, leg('Left'), goal, 1, V(.5, 1, .1), .7);
  // The sole towards him.
  { const w = sm((k - .16) / .14) * (1 - sm((k - hit - .1) / .2)), b = A.bones.LeftFoot, to = Q().setFromAxisAngle(Z, 1.25).multiply(Q().setFromAxisAngle(Y, Math.PI / 2)).multiply(REST[A.who].LeftFoot.q), l = b.parent.getWorldQuaternion(Q()).invert().multiply(to); b.quaternion.slerp(l, .75 * w); b.updateWorldMatrix(false, true); }
  onRail(.92 - .04 * sm(k / .3), 1, own, V(-.5, -.6, .4), V(.9, -.1, .2)); looks(HEAD.clone().lerp(V(.95, .1, .4), sm((k - .4) / .4)), .8); folds(A, 1); for (const f of ['Right', 'Left']) toes(f); ankles(A); return read(A);
}
/** On his flight they land here, clear of him; from there they run on down. When: the knees dip, the hips are highest, the feet are down. */
const LANDS = V(.7, below(GAP + .62), -.62), DIPS = .17, TOP = .6, HIGH = 1.66, LANDED = TOP + Math.sqrt((HIGH - LANDS.y - .8) / 4.9);
function vaults(v: number): P {
  const from = kicks(FROM.vault), u = clamp((v - DIPS) / (LANDED - DIPS)), out = clamp((v - .5) / (LANDED - .5));
  // Down in the knees, up on the hand in .43 s, and then as fast as things fall.
  const h = V(mixn(-.4, -.44, sm(v / DIPS)) + (LANDS.x + .44) * u ** 1.12, v < DIPS ? mixn(1.34, 1.19, sm(v / DIPS)) : v < TOP ? mixn(1.19, HIGH, sm((v - DIPS) / (TOP - DIPS))) : HIGH - 4.9 * (Math.min(v, LANDED) - TOP) ** 2, .57 + (LANDS.z - .57) * out ** 1.25);
  const yaw = line(v, [0, 1.35], [DIPS, 1.6], [TOP, 1.85], [LANDED, 2.95])[0], leans = sm((v - .28) / .28) * (1 - sm((v - .6) / .32));
  // The film of one who goes over a bar, a hand on it; then a landing after a jump from a height. The trunk goes over to the hand, the legs to the other side.
  const up = spun(take(A, 'Over', line(v, [0, .4], [DIPS, .55], [TOP, 1.5], [.9, 1.75])[0]), Y, yaw), low = spun(take(A, 'Drop', line(v, [TOP, .42], [LANDED, .82], [1.7, 1.1])[0]), Y, yaw);
  // (Not the arms of that jump, that hang from a bar: out to the sides, half as they run; the free arm stays down on the way up too.)
  { const own = take(A, 'Sprint', DOWN); A.reset(); for (const b in low.q) if (/Shoulder|Arm|Hand/.test(b)) { low.q[b].copy(A.bones[b].quaternion).slerp(own.q[b], .6); if (/Right/.test(b)) up.q[b].slerp(own.q[b], /Hand/.test(b) ? 1 : .8); } }
  put(A, joins(from, at(spun(mix(up, low, sm((v - TOP - .02) / .3)), X, -.6 * leans), h), sm(v / .18))); const own = A.bones.LeftHand.quaternion.clone();
  twist(A, 'Head', X, .28 * leans);
  const L = flow(v, [0, -.24, .51 + FLAT, .5], [.2, -.26, .58 + FLAT, .56], [.4, -.22, 1.36, .96], [.52, .16, 1.46, 1.02], [.72, .48, 1.1, .6], [.95, .6, .28, .05], [LANDED - .1, LANDS.x - .06, LANDS.y + FLAT + .36, LANDS.z + .1], [LANDED, LANDS.x - .08, LANDS.y + FLAT, LANDS.z]);
  const R = flow(v, [0, -.5, .51 + FLAT, .46], [.24, -.5, .51 + FLAT, .46], [.46, -.36, 1.28, .98], [.6, .06, 1.42, 1.04], [.78, .42, 1.05, .66], [1, .56, .32, .08], [LANDED - .08, LANDS.x + .02, LANDS.y + FLAT + .46, LANDS.z + .16], [LANDED + .1, LANDS.x + .08, LANDS.y + FLAT + .2, LANDS.z + .02]);
  reach(A, leg('Left'), L, 1, V(.5, .8, .2), .5 * leans); reach(A, leg('Right'), R, 1, V(.5, .8, .4), .5 * leans);
  // The free arm out to the side, for balance, no higher than the shoulder.
{ const palm = A.bones.RightHand.quaternion.clone(); reach(A, arm('Right'), h.clone().add(V(-.12, .16, .5)), sm((v - .08) / .22) * (1 - sm((v - .75) / .3)), V(-.4, -.6, .5), .8); A.bones.RightHand.quaternion.copy(palm); A.root.updateMatrixWorld(true); }
  // The left hand on the rail, the arm straight, until the hips are past it.
  onRail(mixn(.88, .46, sm(v / .15)), 1 - sm((v - TOP - .03) / .1), own, V(-.4, .1, -.9), V(.9, -.1, -.3)); folds(A, 1);
  // Down, and on at once, down his flight: the next foot comes at a run's own time.
  if (v > LANDED) { const e = v - LANDED, was = read(A), n = run(e - .06 - 3 * HALF, .14, 1), q = spun(n.p, Y, Math.PI); put(A, joins(was, at(q, V(LANDS.x - n.p.h.x, n.p.h.y - 1.87, GAP - 2.8 - n.p.h.z)), sm(e / .2)));
    // (The knees give; the feet stay where they are.)
    const f = ['Left', 'Right'].map((s) => pos(A, s + 'Foot')); A.bones.Hips.position.y -= .15 * Math.sin(Math.PI * clamp(e / .34)); A.root.updateMatrixWorld(true); ['Left', 'Right'].forEach((s, i) => reach(A, leg(s), f[i], 1)); }
  ankles(A); return read(A);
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
/** How far these are past the line of the bars. */
const over = (of: RegExp) => { A.skin(); let w = -9; for (const q of A.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i])) w = Math.max(w, q.out[i * 3]); return w + .03; };
/** Where they lie: the hips over the edge of the landing. */
const LIE = V(-.44, .16, 1.42);
/** The caught ankle as they fall (seconds into `fall`): it stays in his hand, and gives only what his arm gives. Then they tug at it. */
const held = (f: number) => flow(f, [0, -.26, .71, .43], [.25, -.27, .73, .51], [.55, -.27, .77, .67], [.85, -.26, .76, .79], [1.1, -.25, .75, .81]).add(V(0, .012 * Math.sin(f * 9), .025 * Math.sin(f * 7)).multiplyScalar(sm((f - 1.1) / .4)));
/** Which way the shin goes up from there, and where his knuckles are on it: on its front, which turns under as they go down over it. */
const shin = (f: number) => flow(f, [0, -.19, .55, .81], [.2, -.15, .37, .91], [.4, -.06, -.16, .98], [.5, .09, -.52, .85], [.7, .25, -.85, .46], [1, .05, -.76, .65], [1.3, .05, -.76, .65], [1.5, -.07, -.63, .77]).normalize();
const holds = (f: number) => { const up = shin(f); return held(f).addScaledVector(up, .07).add(V(-.012, -up.z * .052, up.y * .052)); };
/** On both hands (seconds into `fall`), then the chest. */
const LANDS_AT = .64;
function falls(f: number, stomp = 0, s = 0): P {
  // The run carries the body on over the caught foot; hands and knees first, then the chest (the filmed way up, backwards).
  const from = trips(FROM.fall + Math.min(f, .5) * .7), tips = spun(take(A, 'Dive', .02 + .2 * clamp(f / .6)), X, -.35 * (1 - sm(f / .5))), r = f < 1.1 ? line(f, [.3, 2.9], [LANDS_AT, 2.4], [1, 1.25])[0] : 1.25 + .06 * Math.sin((f - 1.1) * 5) * sm((f - 1.1) / .4), lie = spun(take(A, 'Rise', r), X, mixn(.3, .144, sm((f - .6) / .4)));
  const q = joins(joins(from, tips, sm(f / .7)), lie, sm((f - .36) / .38)), h = flow(f, [0, from.h.x, from.h.y, from.h.z], [.15, -.39, 1.32, .72], [.3, -.4, 1.19, .89], [.45, -.42, .95, 1.06], [.6, -.43, .66, 1.19], [.75, -.44, .42, 1.3], [.9, -.44, .22, 1.39], [1, LIE.x, LIE.y, LIE.z]); h.z += .05 * sm((f - 1.1) / 1);
  put(A, at(q, h)); const own = { Left: A.bones.LeftHand.quaternion.clone(), Right: A.bones.RightHand.quaternion.clone() };
  lies(sm((f - .6) / .3));
  // (Not through the bars: what flies wide of the body comes back beside it.)
  for (const [b, l] of [['LeftFoot', leg('Left')], ['LeftHand', arm('Left')]] as const) for (let i = 0; i < 3; i++) { const o = Math.max(over(b === 'LeftFoot' ? /^Left(LowerLeg|Foot|Toes)/ : /^Left(LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/), 0); if (o > .003) reach(A, [...l], pos(A, b).add(V(-1.3 * o, 0, 0)), 1); }
  // They look back at him, over the left shoulder.
  { const w = sm((f - 1.05) / .5); twist(A, 'Chest', X, -.12 * w); twist(A, 'Chest', Y, .42 * w); if (w > 0) looks(pos(A, 'Head').add(V(.95, .3, -.25)), .85 * w); }
  // The other foot tries for the next step, and its knee gives there.
  { const w = 1 - sm((f - .72) / .24); if (w > 0) { const g = flow(f, [0, -.48, .69, .43], [.22, -.5, .66, .46], [.36, -.55, .67, .64], [.5, -.58, .6, .74], [.64, -.6, .63, .79], [.8, -.61, .72, .81]); reach(A, leg('Right'), g, w, V(-.1, 0, 1), .5 * w); } }
  // The left one stays in his hand; to kick they tear it out, and through the bars.
  { const ready = held(f), g = stomp ? at3(line(s, [0, ...ready.toArray()], [.07, -.26, .6, .86], [HIT.stomp, ANKLE.x, ANKLE.y + .05, .64], [HIT.stomp + .07, ANKLE.x + .04, ANKLE.y + .05, .64], [.62, -.22, .55, .8])) : ready; reach(A, leg('Left'), g, 1, V(-.3, mixn(-.2, -1, sm(f / .8)), mixn(1, .5, sm(f / .8))), .5); }
  for (const s of ['Left', 'Right'] as const) { const b = A.bones[s + 'Hand'], far = b.quaternion.angleTo(own[s]) * 57.3; if (far > 25) { b.quaternion.slerp(own[s], (1 - 25 / far) * sm(f / .1)); b.updateWorldMatrix(false, true); } }
  // Both hands out before them, and flat on the floor from the moment they land; the left arm on this side of the post.
  for (const [s, x, z, l0] of [['Left', -.06, 1.92, [-.16, 1.2, .92]], ['Right', -.66, 1.95, [-.99, 1.53, .84]]] as const) {
    const w = sm(f / .12), g = flow(f, [0, l0[0], l0[1], l0[2]], [.2, l0[0] * .95 - .02, l0[1] - .08, l0[2] + .22], [.42, x, .72, z - .28], [LANDS_AT, x, .09, z], [1.2, x, .09, z]), flat = sm((f - .46) / .16); g.y = Math.max(g.y, .09);
    part(A, arm(s), w, () => { reach(A, arm(s), g, 1, V(s === 'Left' ? .7 : -.7, .45, -.2), 1); A.bones[s + 'Hand'].quaternion.slerp(own[s], .8 * (1 - flat)); A.bones[s + 'Hand'].updateWorldMatrix(false, true); if (flat > 0) part(A, arm(s), flat, () => lays(s, own[s], V(0, 1, 0), V(s === 'Left' ? .1 : -.2, 0, 1), 55)); });
  }
  folds(A, 1); ankles(A); return read(A);
}
/** After the kick from the ground: up from where they lie, round the end of the railing, over his feet and down his flight. Which foot is down, where, and when it is under them. */
const UP: [string, number, number, number][] = [['Right', .42, -.52, 1.5], ['Left', .7, -.2, 1.56], ['Right', 1.3, -.03, 1.84], ['Left', 1.585, .2, 1.55], ['Right', 1.87, .37, 1.3], ['Left', 2.155, .19, 1.03], ['Right', 2.44, .37, .77], ['Left', 2.725, .19, .5], ['Right', 3.03, .28, -.08], ['Left', 3.315, .24, -.34], ['Right', 3.6, .44, -.62], ['Left', 3.885, .28, -.9], ['Right', 4.17, .46, -1.18]];
/** The middle between two bodies' feet, and which way they face. */
const ROUND: [number, number, number, number][] = [[0, -.44, 0, 1.47], [.45, -.42, 0, 1.56], [.95, -.34, 0, 1.68], [1.3, -.02, 0, 1.74], [1.585, .24, 0, 1.6], [1.87, .29, 0, 1.3], [2.155, .28, 0, 1.03], [2.725, .28, 0, .5], [3.03, .29, 0, .16], [3.315, .31, 0, -.2], [3.6, .34, 0, -.52], [4.17, .37, 0, -1.08]];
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
  looks(t < 1 ? V(-.95, .05, 2.2) : V(.75, -.1, .4), .6 * (t < 1 ? sm(t / .3) * (1 - sm((t - .7) / .3)) : sm((t - 1.5) / .3) * (1 - sm((t - 2.7) / .3))));
  folds(A, 1); for (const s of ['Left', 'Right']) { const under = t > 1 ? floorOf : (z: number) => tread(GAP - z); toes(s, under); for (let i = 0; i < 2; i++) { const d = deep(A, new RegExp(`^${s}(Foot|Toes)`), under); if (d > .006) reach(A, leg(s), pos(A, s + 'Foot').add(V(0, Math.min(d, .15), 0)), 1); } } ankles(A); return read(A);
}
/** Caught: he has the ankle; what hangs on it follows it, the way a thing on a string does. */
const LONG = .86;
export function ankle(c: number) { const e = Math.max(0, c - GRABS), w = .1 * sm(e / .35) + .16 * e + .5 * sm((e - .3) / 1.1); return V(-.3 + w, .17 + .3 * sm(e / .45), 1.4 + .1 * sm(e / .8)); }
const crawl = (c: number) => .6 * sm(c / GRABS) + .05 * c;
function dragged(c: number): P {
  const from = falls(FROM.taken + Math.min(c, .4) * .4), y0 = V(LIE.x, 0, LIE.z + .05 + crawl(Math.min(c, GRABS)));
  if (c > GRABS) { const n = 40; for (let i = 1; i <= n; i++) { const a = ankle(GRABS + (c - GRABS) * i / n).setY(0), d = y0.clone().sub(a), l = d.length(); if (l > LONG) y0.copy(a).addScaledVector(d, LONG / l); } }
  // On their belly, away from him; then the arms claw at the floor.
  const p = take(A, 'Frog', 1 + c * 1.1), a = ankle(c).setY(0), way = y0.clone().sub(a), yaw = c > GRABS ? Math.atan2(way.x, way.z) * sm((c - GRABS) / .25) : 0;
  put(A, joins(from, at(spun(p, Y, yaw), V(y0.x, .2, y0.z)), sm(c / .35))); const own = { Left: A.bones.LeftHand.quaternion.clone(), Right: A.bones.RightHand.quaternion.clone() };
  lies(sm(c / .3));
  const w = sm((c - GRABS + .1) / .15); if (w > 0) reach(A, leg('Left'), ankle(c), w, V(0, -1, .1), .5 * w);
  for (const s of ['Left', 'Right'] as const) { const b = A.bones[s + 'Hand'], far = b.quaternion.angleTo(own[s]) * 57.3; if (far > 25) { b.quaternion.slerp(own[s], 1 - 25 / far); b.updateWorldMatrix(false, true); } }
  folds(A, 1); ankles(A); return read(A);
}

/** Sebi, by part. Under the edge of their flight until the arm comes; then up, his face to the camera, leaning over to the bars. */
export function sebi(part: Part, t: number): P {
  if (part === 'run' || part === 'trip') return lunges(t);
  if (part === 'kick') return struck(lunges(FROM.kick + t * .3), t - HIT.kick);
  if (part === 'vault') return struck(lunges(FROM.kick + .3), FROM.vault - HIT.kick + t);
  if (part === 'fall') return gropes(t);
  if (part === 'stomp') return struck(gropes(FROM.stomp + t * .3), t - HIT.stomp);
  if (part === 'up') return struck(gropes(FROM.stomp + .36), FROM.up - HIT.stomp + t);
  return takes(t);
}
const stairs = (z: number) => below(GAP - z);
const ground = (z: number) => z > GAP ? 0 : stairs(z);
const under = (of: RegExp) => { S.skin(); let w = 0; for (const q of S.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] > .09) w = Math.max(w, ground(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
/** His feet, lifted out of what they are in. */
function lifts() { for (const s of ['Left', 'Right']) for (let i = 0; i < 2; i++) { const d = under(new RegExp(`^${s}(Foot|Toes)`)); if (d < .006) break; reach(S, leg(s), pos(S, s + 'Foot').add(V(0, Math.min(d, .2), 0)), 1); } }
function feet(w = 1) { for (const [s, x, z] of [['Left', .5, .14], ['Right', .3, .11]] as const) reach(S, leg(s), V(x, stairs(z) + .095, z), w, V(0, -.2, 1), .4); }
function lunges(g: number, out = sm((g + .3) / .26)): P {
  const comes = sm((g + .55) / .47), lean = take(S, 'DoorGrab', .55 + .22 * sm((g + .3) / .3) + .05 * Math.sin(g * 5) * sm(g / .3)), p = spun(lean, Y, -.12);
  put(S, p); const q = V(.4, .262, .2).add(V(.02 * sm(g / .2), -.02 * sm(g / .3), .03 * sm(g / .2)));
  S.bones.Hips.position.copy(q.clone().add(V(-.02, -1.3, -1.05).multiplyScalar(1 - comes))); S.root.updateMatrixWorld(true);
  // Over to the bars with the shoulder first, the face up to them.
  for (const b of ['Spine', 'Chest', 'UpperChest']) twist(S, b, Z, .15 * out); twist(S, 'Neck', Z, -.1 * out); twist(S, 'Neck', Y, -.12); twist(S, 'Head', Y, -.2); twist(S, 'Head', X, -.36 * comes); twist(S, 'Neck', X, -.2 * comes);
  if (comes >= 1) feet(); else for (const s of ['Left', 'Right']) { const f = pos(S, s + 'Foot'), z = mixn(f.z, s === 'Left' ? .14 : .11, comes); reach(S, leg(s), V(mixn(f.x, s === 'Left' ? .5 : .3, comes), mixn(stairs(z), -.607 * (GAP - z) + .1, Math.sin(Math.PI * comes)) + .095, z), 1, V(0, -.2, 1), .4); }
  // The arm: straight, through the middle of the gap, pushed along a little by the shin.
  const own = S.bones.RightHand.quaternion.clone(), start = V(.22, .55, .58), push = V(0, .0, .05 * sm(g / .12)), goal = start.lerp(ARM_AT.clone().add(push), out);
  reach(S, arm('Right'), goal, sm((g + .5) / .15), V(.1, -1, -.2), .6); S.bones.RightHand.quaternion.slerp(own, .6); S.bones.RightHand.updateWorldMatrix(false, true);
  { const w = 1 - .75 * sm((g + .35) / .4); reach(S, arm('Left'), pos(S, 'LeftUpperArm').add(V(.02, -.42, .12)), Math.max(w, .55), V(.4, -.3, -1), .5); }
  { const w = Math.max(0, g), k = w / (1 + w * .6); twist(S, 'Chest', Y, .45 * k); twist(S, 'Spine', X, .22 * k); twist(S, 'Neck', Y, -.35 * k); twist(S, 'Head', X, -.12 * k); reach(S, arm('Right'), goal, out); }
  if (g > 0) { const w = sm(g / .15); twist(S, 'Chest', X, .035 * Math.sin(g * 15) * w); twist(S, 'Head', Z, .06 * Math.sin(g * 12) * w); twist(S, 'Head', Y, .06 * Math.sin(g * 17) * w); twist(S, 'RightHand', Z, .16 * Math.sin(g * 19) * w); }
  folds(S, 1); ankles(S); return read(S);
}
/** The foot is on his head at 0: the head goes with it, then all of him, back against the wall, and he sits on the steps. */
function struck(from: P, h: number): P {
  if (h <= 0) return from;
  const top = spun(take(S, 'Topple', Math.min(.12 + h * .85, .56) + .012 * Math.sin(h * 3)), Y, -1.25), seat = V(.84, stairs(.4) + .17, .42), u = clamp((h - .05) / .55), p = at(top, V(mixn(from.h.x, seat.x, sm(u)), mixn(from.h.y, seat.y, u * u), mixn(from.h.z, seat.z, sm(u))));
  put(S, joins(from, p, sm(h / .3)));
  const snap = sm((h - .03) / .09) * (1 - .6 * sm((h - .15) / .4)); twist(S, 'Neck', Z, -.32 * snap); twist(S, 'Head', Z, -.3 * snap); twist(S, 'Head', Y, .25 * snap); for (const b of ['Chest', 'UpperChest']) twist(S, b, Z, -.12 * snap);
  // (The arm comes back through the gap before he goes.)
  const back = 1 - sm((h - .2) / .25); if (back > 0) reach(S, arm('Right'), h < .13 ? V(mixn(-.38, .16, sm(h / .13)), .74, .62) : V(.16, .74, .62).lerp(V(.36, .8, .92), sm((h - .13) / .14)), back, V(-.05, -1, -.2), Math.max(.6, back) * back);
  // Dazed: the head sinks.
  { const w = sm((h - .6) / .8); twist(S, 'Neck', X, .1 * w); twist(S, 'Head', Z, .3 * w + .05 * Math.sin(h * 2.6) * w); }
  for (const [s, x, z] of [['Left', .52, .3], ['Right', .5, .17]] as const) reach(S, leg(s), V(x, stairs(z) + .1, z), 1, V(-.3, 1, 0), .6 * sm(h / .3));
  // His hand goes to his face, and he rocks behind it.
  { const w = sm((h - .62) / .4); if (w > 0) { twist(S, 'Chest', Z, .07 * Math.sin(h * 4.4) * w); twist(S, 'Neck', Z, (.22 + .08 * Math.sin(h * 4.4 + 1)) * w); twist(S, 'Head', Y, .16 * Math.sin(h * 3.6) * w);
    const face = V(0, 0, 1).applyQuaternion(S.bones.Head.getWorldQuaternion(Q()).multiply(REST[S.who].Head.q.clone().invert())), own = S.bones.RightHand.quaternion.clone(); reach(S, arm('Right'), pos(S, 'Head').addScaledVector(face, .17).add(V(0, -.02, 0)), w, V(-.2, -1, -.3), .6 * w); S.bones.RightHand.quaternion.slerp(own, .5); S.bones.RightHand.updateWorldMatrix(false, true); } }
  folds(S, 1); ankles(S); lifts(); return read(S);
}
/** They fall, and he keeps the ankle, through the same gap. */
function gropes(f: number): P {
  const p = lunges(FROM.fall + f * .4), w = sm(f / .3), low = sm((f - .2) / .7), down = sm((f - .95) / .65); put(S, p); const feet = { Left: pos(S, 'LeftFoot'), Right: pos(S, 'RightFoot') };
  // He crouches to the bars after the leg: his face comes down to where a foot can reach it.
  put(S, at(p, p.h.clone().add(V(-.02 * low - .08 * down, -.03 * low - .08 * down, .07 * low)))); for (const s of ['Left', 'Right'] as const) reach(S, leg(s), feet[s], 1); const own = S.bones.RightHand.quaternion.clone();
  // The knuckles to the leg, wherever the wrist then is.
  { const to = holds(f), on = sm(f / .14), goal = pos(S, 'RightHand'); for (let n = 0; n < 6; n++) { reach(S, arm('Right'), goal, 1, V(.1, mixn(-1, .4, on), mixn(-.2, -.8, on)), n ? 0 : 1); S.bones.RightHand.quaternion.copy(own); S.bones.RightHand.updateWorldMatrix(false, true); if (n < 5) goal.add(ARM_AT.clone().sub(goal).multiplyScalar(1 - on).addScaledVector(to.clone().sub(pos(S, 'RightMiddleProximal')), on)); } }
  twist(S, 'Chest', Y, .06 * Math.sin(f * 6)); twist(S, 'Chest', X, .03 * Math.sin(f * 13)); twist(S, 'Head', Y, .15 * w + .07 * Math.sin(f * 9)); folds(S, 1); ankles(S); lifts(); return read(S);
}
/** Up the last steps, round the end of the railing, down to the foot; and backwards with it. */
const LS = S.clips.get('Sprint').len, WAY: [string, number, number][] = [['Right', .3, .11], ['Left', .5, .14], ['Right', .42, .41], ['Left', .56, .69], ['Right', .42, .97], ['Left', .58, 1.32], ['Right', .5, 1.68], ['Left', .42, 1.46]];
function takes(c: number): P {
  const from = gropes(FROM.taken + Math.min(c, .3) * .4), e = c - GRABS, m = Math.min(c, GRABS) * 1.45 / GRABS + Math.max(0, c - GRABS), u = clamp(m / 1.1) * 5 + 1, i = Math.min(5, Math.floor(u)), w = sm(u - i), a = WAY[i], b = WAY[Math.min(i + 1, 7)];
  // (Which foot is on which step: each in turn over the other.)
  const foot = (s: string) => { let was = WAY.findIndex(([n]) => n === s), to = was; for (let n = 0; n < WAY.length; n++) if (WAY[n][0] === s) { if (n <= i) was = to = n; else if (n === i + 1) { to = n; break; } else break; } const A0 = WAY[was], B0 = WAY[to], v = to === was ? 0 : w; const z = mixn(A0[2], B0[2], v); return V(mixn(A0[1], B0[1], v), mixn(stairs(A0[2]), stairs(B0[2]), sm(v * 1.6)) + .1 + .1 * Math.sin(Math.PI * v), z); };
  const L = foot('Left'), R = foot('Right'), mid = L.clone().add(R).multiplyScalar(.5), climb = spun(take(S, 'Sprint', (u % 2) / 2 * LS, true), Y, line(m, [0, 0], [.75, 0], [1.2, -2])[0]);
  let p = at(climb, V(mid.x, mid.y - .1 + .84, mid.z + .04)); p = joins(from, p, sm(c / .22));
  const stoop = sm((m - 1.04) / .38);
  if (stoop > 0) { const an = ankle(c), h = spun(take(S, 'Haul', 2 + Math.max(0, e) * 1.15), Y, line(m, [1, -1.75], [2.05, -1.5])[0]), far = .74 + .08 * sm(e / .4); p = mix(p, at(h, V(Math.min(an.x + far - .1, .84), .78 - .16 * (1 - sm(e / .5)), an.z + .17)), stoop); }
  put(S, p);
  if (stoop < 1) for (const [s, f] of [['Left', L], ['Right', R]] as const) reach(S, leg(s), f, 1 - stoop, V(0, 0, 1), .3);
  if (stoop > 0) { for (const s of ['Left', 'Right']) { const low = pos(S, s + 'Foot'); if (low.y < .1) reach(S, leg(s), low.setY(.1), stoop); }
    const k = sm((c - GRABS + .3) / .3), own = S.bones.RightHand.quaternion.clone(); reach(S, arm('Right'), ankle(c).add(V(.06, .075, .0)), k, V(.3, -.3, -1), .6 * k); S.bones.RightHand.quaternion.slerp(own, .5); reach(S, arm('Left'), pos(S, 'LeftHand').add(V(.06, .02, .15)), k); }
  folds(S, 1); ankles(S); lifts(); return read(S);
}
export const pose = (F: Fig, p: P) => { put(F, p); F.settle(); F.skin(); };
/** Boxes as something draw() takes. */
export const wood = (() => { const n = WOOD.length * 24, out = new Float32Array(n * 3), idx: number[] = []; WOOD.forEach(([c, s, t], b) => { const g = new THREE.BoxGeometry(s[0], s[1], s[2]).rotateX(t).translate(c[0], c[1], c[2]), p = g.getAttribute('position'), ix = g.index!; for (let i = 0; i < 24; i++) out.set([p.getX(i), p.getY(i), p.getZ(i)], (b * 24 + i) * 3); for (let i = 0; i < ix.count; i++) idx.push(b * 24 + ix.getX(i)); });
  return { m: { name: 'Shoe' }, n, out, idx: Uint32Array.from(idx), dom: Array(n).fill('') }; })();
/** One part of it, picture by picture. Where a bone turns more than `MOST` degrees from one to the next it is spread over its neighbours; not over the cut. */
const MOST = 19;
export function bake(F: Fig, who: (part: Part, t: number) => P, part: Part, a: number, b: number, fps = 30) {
  const f = Array.from({ length: Math.round((b - a) * fps) + 1 }, (_, i) => ({ t: a + i / fps, p: who(part, a + i / fps) })), cut = f.findIndex(({ t }) => part === 'run' && t >= T.cut), side = (i: number) => cut >= 0 && i < cut;
  for (const k of NA[F.who]) for (let turn = 0; turn < 60; turn++) {
    const far = f.map(({ p }, i) => i && side(i) === side(i - 1) ? p.q[k].angleTo(f[i - 1].p.q[k]) * 57.3 : 0); if (Math.max(...far) <= MOST) break;
    const was = f.map(({ p }) => p.q[k].clone()), near = (i: number, by: number) => { const n = clamp(i + by, 0, f.length - 1); return was[side(n) === side(i) ? n : i]; };
    f.forEach(({ p }, i) => { if (Math.max(...[-1, 0, 1, 2].map((n) => far[i + n] ?? 0)) > MOST) p.q[k].copy(near(i, -1)).slerp(near(i, 1), .5).slerp(was[i], .5); });
  }
  return f;
}
import { railEye, RAIL } from '../../../shared/act4/stage.ts'; import { HZ } from '../../../shared/constants.ts';
if (import.meta.main) {
  // PART, A, B, STEP, VIEW (side, over, tv, close, top), COLS, W, OUT: grey pictures of a part.
  const part = (process.env.PART ?? 'trip') as Part, from = +(process.env.A ?? 0), to = +(process.env.B ?? 1), cols = +(process.env.COLS ?? 6), step = +(process.env.STEP ?? .1), W = +(process.env.W ?? 300), H = Math.round(W * (process.env.VIEW === 'cam' ? .46 : .75)), pics: Uint8Array[] = [];
  const VIEWS: Record<string, [THREE.Vector3, THREE.Vector3, number]> = { side: [V(-4.5, 1.1, .5), V(0, .7, .5), 38], over: [V(4, 1.5, .9), V(0, .5, .5), 42], tv: [V(-1.05, .75, 3.4), V(-.05, .95, .3), 46], close: [V(-1.1, 1.3, 1.5), V(0, .85, .5), 42], front: [V(.75, 1.25, 3.5), V(.05, .7, .3), 46], top: [V(.01, 5, .4), V(0, .5, .4), 40] };
  for (let i = 0, n = Math.round((to - from) / step) + 1; i < n; i++) { const g = from + i * step, p = alex(part, g), q = sebi(part, g); pose(A, p); pose(S, q);
    for (const v of (process.env.VIEW ?? 'side').split(',')) { const c = v === 'cam' ? railEye({ kind: 'chase', id: 'rail', part, at: 0 } as any, (g - (part === 'run' ? T.from : part === 'trip' ? T.held : 0)) * HZ) : undefined, [eye, look, fov] = c ? [V(c.z - RAIL.z, c.y, RAIL.x - c.x), V(c.tz - RAIL.z, c.ty, RAIL.x - c.tx), /* COVER: what the bars leave */ 2 * Math.atan(.817 * Math.tan(c.fov * Math.PI / 360)) * 180 / Math.PI] as const : VIEWS[v]; pics.push(draw({ who: 'both', parts: [wood, ...A.parts, ...S.parts] } as any, W, H, eye, look, fov)); } }
  sheet(import.meta.dirname + `/../../../logs/m168/out/${process.env.OUT ?? 'scene'}.jpg`, pics, W, H, cols);
}
