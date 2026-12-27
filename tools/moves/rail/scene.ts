// M-168: the two of them at the banister on one timeline (g, seconds of the film; 0: his hand closes on the leg). Metres of the scene: z the way they run (down
// the last flight to the landing), x to their left (over the railing to the flight below), y up from the landing. The middle of a gap between two bars is at 0, 0.
// Filmed clips joined; the held ankle goes one given way, the leg and his arm reach to it; feet stand on the real steps. Bakes Rail* for both (bake.ts).
import { figure, draw, sheet, type Fig } from './figure.ts'; import * as THREE from 'three';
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

/** Seconds: a new picture at the cut; the choice is there; it is made; what they do begins; the press; and what comes of it. */
export const T = { from: -2.6, cut: -.866, held: 1.5, act: 1.5, strike: 2.4, fall: 3.5, second: 4.6 } as const;
export type Way = 'jump' | 'pull'; export interface Route { way: Way; missed?: boolean; /** Down, and still waiting for the second press: he does not haul yet. */ waits?: boolean; /** Seconds of the round while they choose. */ sway?: number }
export const SWAY = 1.8;
const LA = A.clips.get('Sprint').len;
/** The sprint's own moment with the left foot under the hips, down; and how high each foot goes. */
const DOWN = (() => { let best = 0, d = 9; for (let i = 0; i < 60; i++) { const t = i * LA / 60; put(A, take(A, 'Sprint', t, true)); const f = pos(A, 'LeftFoot'), h = pos(A, 'Hips'), b = pos(A, 'RightFoot'); const v = Math.abs(f.z - h.z - .03) + (f.y > b.y ? 9 : 0); if (v < d) { d = v; best = t; } } return best; })();
const FLAT = (() => { put(A, take(A, 'Sprint', DOWN, true)); return pos(A, 'LeftFoot').y; })();
/** Where the feet come down, metres from the landing's edge, the last (left, held) first, right and left in turn: two steps at a time. */
const LANDS = [1.23, 1.82, 2.38, 2.94, 3.5, 4.06, 4.62, 5.2, 5.8], LANE = -.42;
const STANCE = .055;
/** Running, `g` before the last foot is down; `lands` of its own flight. */
function run(g: number, lands: readonly number[], first: 0 | 1 = 0) {
  const half = LA / 2, n = lands.length, spot = (k: number) => k < 0 ? lands[0] + k * .56 : k >= n ? lands[n - 1] + (k - n + 1) * .56 : lands[k], k = -g / half, k0 = Math.floor(k), d = mixn(spot(k0), spot(k0 + 1), k - k0);
  const p = take(A, 'Sprint', DOWN + g + (first ? half : 0), true), line = [-.2, -.1, 0, .1, .2].reduce((s, x) => s + slope(d + x), 0) / 5;
  put(A, at(p, V(p.h.x, line + p.h.y - .05, -d)));
  for (const [s, odd] of [['Left', first], ['Right', 1 - first]] as const) {
    // This foot's last and next time on a step.
    const raw = pos(A, s + 'Foot'), lift = Math.max(0, raw.y - line + .05 - FLAT), m = Math.floor((k - odd) / 2) * 2 + odd, ta = -(m + 2) * half + STANCE, tb = -m * half - STANCE, u = clamp((g - ta) / (tb - ta)), a = spot(m + 2), b = spot(m), w = sm(u), z = mixn(a, b, w);
    // (The film's heel comes up to the seat: on the flat. Down steps the leg is never folded that far.)
    const seat = pos(A, s + 'UpperLeg').y - .56 * LEG;
    reach(A, leg(s), V(raw.x, Math.max(mixn(tread(a), tread(b), sm((u - .35) / .65)) + FLAT + Math.min(lift * Math.sin(Math.PI * u) ** .5, Math.max(0, seat - FLAT - mixn(tread(a), tread(b), sm((u - .35) / .65)))), tread(z - .1) + .06 + .06 * Math.sin(Math.PI * u), tread(z + .09) + FLAT * sm(Math.sin(Math.PI * u) * 3)), -z), 1);
  }
  return { p: read(A), d };
}
/** The held ankle. */
const HELD = V(-.15, .95, .045);
/** (Before the choice too: he is at it as soon as they are caught, on the loop's own time, so that no picture stands still.) */
const swaying = (g: number, r: Route) => r.sway ?? (g > T.held && g < T.strike ? (g - T.held) * 2 : g > .4 && g <= 1.05 ? (g - 1) * .8 : undefined);
const begins = (g: number, r: Route) => r.sway === undefined && g < 1.05 ? sm((g - .4) / .45) : 1;
const pulls = (g: number, r: Route, by = 0) => { const t = swaying(g, r); return t === undefined ? 0 : begins(g, r) * ((1 - Math.cos((t - by) * 2 * Math.PI / SWAY)) / 2 - (1 - Math.cos(-by * 2 * Math.PI / SWAY)) / 2); };
/** Side to side, a quarter behind the heaves: there is always something that moves. */
const sways = (g: number, r: Route) => { const t = swaying(g, r); return t === undefined ? 0 : begins(g, r) * Math.sin(t * 2 * Math.PI / SWAY); };
/** Down on the steps he keeps tugging, they keep kicking. */
const tugs = (g: number, r: Route) => { const e = g - T.strike; return r.missed ? Math.sin((e - .5) * 2 * Math.PI / .8) * sm((e - .45) / .3) * (r.waits ? 1 : 1 - sm((g - T.second) / .2)) : 0; };
/** A quarter behind the tugs: where one turns round, the other is quickest. */
const rocks = (g: number, r: Route) => { const e = g - T.strike; return r.missed ? Math.cos((e - .5) * 2 * Math.PI / .8) * sm((e - .45) / .3) * (r.waits ? 1 : 1 - sm((g - T.second) / .2)) : 0; };
export function ankle(g: number, r: Route) {
  const p = V(LANE + .12, tread(1.23) + FLAT, -.03).lerp(HELD, sm(g / .4)); p.y += .1 * Math.sin(Math.PI * clamp((g + .02) / .36)) ** 1.5; p.x += .05 * pulls(g, r); p.z += .02 * sways(g, r);
  if (r.missed && g > T.strike) { const e = g - T.strike; p.x += .07 * sm(e / .18) + .035 * tugs(g, r); p.y += .02 * sm(e / .3); }
  if (r.missed && !r.waits && g > T.second) { const w = hauled(g - T.second); p.x += .72 * w; p.y -= .06 * w; p.z -= .02 * w; }
  return p;
}
/** The line over the noses of the steps, and the landing: what lies on the flight lies on this. */
const nose = (z: number) => { const d = GAP - z; return d <= -.12 ? 0 : d <= 0 ? .17 * (1 + d / .12) : Math.min(1.7, .17 + .607 * d); };
/** How deep the skin of these bones is in something, now. */
const deep = (F: Fig, of: RegExp, floor: (z: number) => number) => { F.skin(); let w = 0; for (const q of F.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] < .02) w = Math.max(w, floor(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
const TRUNK = /^(Hips|Spine|Chest|UpperChest)$/;
/** How far these are over the line of the railing. */
const over = (of: RegExp) => { A.skin(); let w = -9; for (const q of A.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i])) w = Math.max(w, q.out[i * 3]); return w + .022; };
/** The left arm and the right leg stay on their side of the bars. */
function aside(k: number, only?: string) {
  for (const [l, of] of [[arm('Left'), /^Left(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/], [leg('Right'), /^Right(UpperLeg|LowerLeg|Foot|Toes)/], [leg('Left'), /^Left(LowerLeg|Foot|Toes)/]] as const) {
    if (only ? only !== l[2] : l[2] === 'LeftFoot') continue; for (let i = 0; i < 4; i++) { const o = over(of); if (o < .003) break; const h = l[2] === 'LeftHand'; reach(A, [...l], pos(A, l[2]).add(V(-o * k * 1.3, h ? .2 * o : 0, 0)), 1, h ? V(-.1, .8, -.6) : V(-1, .2, 0), h ? k : .35 * k); } }
}
/** The same, but also how far they are clear of it (below 0). */
const clear = (F: Fig, of: RegExp, floor: (z: number) => number) => { F.skin(); let w = -9; for (const q of F.parts) for (let i = 0; i < q.n; i++) if (of.test(q.dom[i]) && q.out[i * 3] < .02) w = Math.max(w, floor(q.out[i * 3 + 2]) - q.out[i * 3 + 1]); return w; };
/** Where the left elbow goes while they are hauled: out and up, the hand in front of it. */
const OUT = V(.7, .6, 0);
/** Dragged up the flight: hips and chest lie on the edges and go up a little over each one, the hands scrape along the treads. */
function dragged(k: number, held: () => void) {
  const edge = (z: number) => .028 * Math.abs(Math.sin(Math.PI * (GAP - z) / RUN)) ** 2;
  for (let i = 0; i < 3; i++) {
    const h = clear(A, /^Hips$/, nose), c = clear(A, /^(Chest|UpperChest)$/, nose), hip = pos(A, 'Hips'), way = pos(A, 'UpperChest').sub(hip).setY(0), far = Math.max(.2, way.length()), side = V(0, 1, 0).cross(way.normalize());
    twist(A, 'Hips', side, clamp((h - c + edge(hip.z) - edge(hip.z + .35)) / far, -.5, .5) * k * .9);
    A.bones.Hips.position.y += (clear(A, TRUNK, nose) + edge(pos(A, 'Hips').z)) * k; A.root.updateMatrixWorld(true); held();
  }
  for (const s of ['Left', 'Right']) for (let i = 0; i < 3; i++) { const d = clear(A, new RegExp(`^${s}(Hand|Thumb|Index|Middle|Ring|Little)`), (z) => tread(GAP - z)); reach(A, arm(s), pos(A, s + 'Hand').add(V(0, clamp(d, -.3, .3) * k, 0)), 1, s === 'Left' ? V(-.1, .8, -.6) : V(-.6, .8, -.2), .5 * k); }
}
/** Lying on the steps, by `k`: the trunk on the noses, then head, arms and the free leg out of them. */
function lies(k: number, held: () => void, hauls = 0) {
  if (k <= 0) return; const lift = deep(A, TRUNK, nose); A.bones.Hips.position.y += lift * k; A.root.updateMatrixWorld(true); held(); if (hauls > 0) dragged(hauls, held);
  // Hauled up, the held leg goes over the edges too, not through them.
  for (let i = 0; i < 2 && hauls > 0; i++) { const d = deep(A, /^Left(UpperLeg|LowerLeg)/, (z) => tread(GAP - z)); if (d < .02) break; A.bones.Hips.position.y += Math.min(.015 + .03 * sm((-pos(A, 'Hips').z + .54) / .15), d - .015) * hauls; A.root.updateMatrixWorld(true); held(); }
  for (let i = 0; i < 2; i++) { const h = deep(A, /^(Head|Neck|Jaw|.*Eye)$/, nose); if (h > .002) { twist(A, 'Neck', X, -h * 2.2 * k); twist(A, 'Head', X, -h * 1.6 * k); } }
  for (const s of ['Left', 'Right']) for (let i = 0; i < 3; i++) { const el = deep(A, new RegExp(`^${s}(LowerArm|Hand|Thumb|Index|Middle|Ring|Little)`), hauls > 0 ? (z) => mixn(nose(z), tread(GAP - z), hauls) : nose); reach(A, arm(s), pos(A, s + 'Hand').add(V(0, Math.max(0, el) * k, 0)), 1, s === 'Left' ? V(-.1, .8, -.6) : V(-.6, .8, -.2), k); }
  aside(k);
  for (let i = 0; i < 3; i++) { const d = deep(A, /^Right(UpperLeg|LowerLeg|Foot|Toes)/, nose); if (d > .003) reach(A, leg('Right'), pos(A, 'RightFoot').add(V(-.02, d * k, 0)), 1, V(-1, .3, 0), .4 * k); }
}
/** The held foot in line with the shin, as far as the step asks. */
function toes(k: number, side = 'Left') { for (let i = 0; i < 8; i++) { const d = deep(A, new RegExp(`^${side}(Foot|Toes)`), (z) => tread(GAP - z)); if (d < .004) break; twist(A, side + 'Foot', X, Math.min(.25, d * 4) * k); } }
/** The held foot no further from how a foot hangs than an ankle goes. */
function hangs(k: number) { const b = A.bones.LeftFoot, rest = REST[A.who], own = rest.LeftLowerLeg.q.clone().invert().multiply(rest.LeftFoot.q), far = b.quaternion.angleTo(own) * 57.3; if (far > 48) { b.quaternion.slerp(own, k * (1 - 48 / far)); b.updateWorldMatrix(false, true); } }
/** How far the leg has gone through the bars, 0 to 1: a heave, half a breath, and one long pull that is still going on as the picture goes black. */
const hauled = (e: number) => .3 * sm(e / .4) - .03 * sm((e - .4) / .25) + .73 * clamp((e - .65) / 1.5) ** 1.35 + .012 * Math.sin(e * 11) * sm(e / .5);
const KNEE = .32;
const front = V(-.36, tread(.42) + FLAT + .012, GAP - .4), HIPS = V(-.33, 1.1, .66);

let from0: THREE.Vector3 | undefined;
/** The right foot as the left one comes down. */
const swing = () => { if (!from0) { const was = read(A), { p } = run(0, LANDS); put(A, at(p, p.h.clone().add(V(LANE, 0, GAP)))); from0 = pos(A, 'RightFoot'); put(A, was); } return from0.clone(); };
export function alex(g: number, r: Route) {
  // The flight above, seen from the half-landing: the same run, turned round.
  if (g < T.cut) { const { p, d } = run(g - T.cut - .28 - .3, [-.3, .26, .82, 1.38, 1.94, 2.5, 3.08, 3.64, 4.2, 4.8].map((x) => x), 1); void d; const q = spun(p, Y, Math.PI); return at(q, V(.75 - p.h.x, p.h.y + 1.7, GAP - 2.8 - p.h.z)); }
  if (g <= 0) { const { p } = run(g, LANDS); put(A, at(p, p.h.clone().add(V(LANE, 0, GAP)))); for (const f of ['Left', 'Right']) toes(-1, f); return read(A); }
  const a = ankle(g, r), e = g - T.strike, down = r.missed && e > 0;
  // Held: the run goes on without that foot, the other comes down three steps lower, and the body is thrown forward over it.
  const strain = (t: number) => take(A, 'Strain', t), t = mixn(2.35, 2.75, sm(g / .8)) + 1.1 * pulls(g, r), s = strain(t);
  const go = run(Math.min(g, .2), LANDS).p, h0 = go.h.clone().add(V(LANE, 0, GAP)), u = clamp(g / .46), hips = V(mixn(h0.x, HIPS.x, sm(g / .4)), mixn(1.23 * .607 + .085 + .79, HIPS.y, sm(g / .4)) - .07 * Math.sin(Math.PI * clamp(g / .7)), mixn(-.03, HIPS.z, 1 - (1 - u) ** 2.2) + .035 * Math.sin(Math.PI * clamp((g - .3) / .5)));
  hips.add(V(0, -.05, .085).multiplyScalar(pulls(g, r, .1))).add(V(.03 * sways(g, r)));
  let p = at(mix(go, s, sm((g - .02) / .36)), hips), feet = 1, holds = 1, rail = sm((g - .12) / .22), planted = sm((g - .02) / .2);
  if (r.way === 'jump' && !down && e > -.12) {
    // Off the front foot, over the last steps: the film's own leap, straightened to the way they run.
    const v = e + .12, tv = .48 + v * 1.0, w = take(A, 'Vault', Math.min(tv, 1.95)), o = take(A, 'Vault', .64), yaw = -.36 * (1 - sm((tv - 1.35) / .5)), y = spun(w, Y, yaw), dz = w.h.z - o.h.z, lands = sm((tv - .8) / .42);
    const z = HIPS.z + .06 + dz * 1.02 + Math.max(0, tv - 1.95) * 2.6; const leap = at(y, V(HIPS.x - .16 * sm(v / .4), w.h.y + tread(.42) * (1 - lands), z));
    if (tv > 1.75) { const go2 = take(A, 'Sprint', DOWN + LA / 2 + (tv - 1.75), true), k = sm((tv - 1.75) / .2); leap.q = mix(leap, go2, k).q; leap.h.y = mixn(leap.h.y, go2.h.y, k); }
    p = mix(p, leap, sm(v / .3)); rail = 1 - sm((v - .05) / .15); holds = 1 - sm((v - .16) / .16); planted = 1 - sm((tv - .72) / .08); feet = 0;
  }
  if (down) {
    // The foot is torn back: down over the steps, hands first on the landing.
    const flop = take(A, 'Flop', mixn(1.42, 1.95, clamp(e / .5))), lie = take(A, 'Rise', .8 + .35 * sm((e - .6) / .5) - .2 * sm((e - 1.2) / .6) + .22 * tugs(g, r)), k = sm((e - .3) / .4), z = mixn(HIPS.z, .74, sm(e / .4)), pitch = .5 * sm((e - .05) / .4);
    put(A, flop); const d = pos(A, 'Head').sub(pos(A, 'Hips')), F0 = spun(flop, Y, -Math.atan2(d.x, d.z)); let q = mix(F0, lie, k);
    q = spun(q, X, pitch); const y0 = HIPS.y - 4.9 * e * e, y = Math.max(.52, y0);
    q = at(q, V(HIPS.x - .06 - .1 * sm(e / .3), y, z));
    p = mix(p, q, sm(e / .2)); p.h.y = y; p.h.z = z; rail = 1 - sm(e / .12); planted = 0; feet = 0;
    // Every tug takes the whole body along: over towards the bars and up the steps, and back.
    { const up = .025 * (1 + rocks(g, r)) * sm((e - .45) / .3); p.h.x += .02 * tugs(g, r); p.h.z -= up; p.h.y += .02 * sm((e - .45) / .3) + 1.5 * up; }
    const c = g - T.second; if (c > 0 && !r.waits) {
      // Hauled up to the bars by the leg; the arms claw at the steps.
      const w = hauled(c), claw = take(A, 'Frog', 5 + .9 * (c < 1.35 ? c : 2.7 - c)); p = mix(p, claw, .8 * sm(c / .3), /^Right(Shoulder|UpperArm|LowerArm|Hand)/);
      const turn = -.55 * w; p = at(spun(p, Y, turn), V(mixn(p.h.x, -.2, w), mixn(p.h.y, .95, w), mixn(p.h.z, .2, w)));
    }
  }
  put(A, p); const own = { Left: p.q.LeftHand.clone(), Right: p.q.RightHand.clone() };
  // Their hands claw at the step they lie on, and are dragged off it with straight arms as the long pull goes on.
  const clings = down && !r.waits ? .85 * sm((g - T.second - .25) / .3) : 0, grabs = down && !r.waits ? sm((g - T.second) / .4) : 0;
  // The chest works against the leg, the head goes with it.
  if (g > 0) { const k = sways(g, r), t = tugs(g, r); for (const b of ['Spine', 'Chest', 'UpperChest']) twist(A, b, Y, .07 * k + .1 * t); twist(A, 'Chest', X, .06 * rocks(g, r)); twist(A, 'Head', X, -.12 * rocks(g, r)); twist(A, 'Neck', Y, -.08 * k); twist(A, 'Head', Y, -.12 * k - .28 * t); twist(A, 'Head', X, .1 * pulls(g, r)); }
  // Held back by the leg, the chest stays up, off the railing: the arm has room to hold on.
  if (rail > 0 && !down) { const k = sm(g / .4) * rail; for (const b of ['Spine', 'Chest']) twist(A, b, X, -E('UP', .16) * k); twist(A, 'Spine', Z, E('AS', .12) * k); for (const b of ['Neck', 'Head']) twist(A, b, X, .15 * k); twist(A, 'RightUpperArm', Z, -.4 * k); }
  if (planted > 0) {
    // From where the run has it, under them, to three steps lower.
    const u = clamp(g / .27), to = swing().lerp(front, sm(u)); if (u < 1) { to.y += .08 * Math.sin(Math.PI * u); to.y = Math.max(to.y, tread(GAP - to.z - .1) + .07); }
    reach(A, leg('Right'), to, g < .24 ? 1 : planted);
  }
  // The left hand has the railing from above, close to its end: the palm on it, the fingers over it, the elbow back beside them.
  if (rail > 0) part(A, arm('Left'), rail, () => { const z = GAP + E('RZ', -.13); reach(A, arm('Left'), V(E('RX', -.07), .95 + .607 * (GAP - z) + E('RY', .078), z), 1, V(E('PX', -.4), E('PY', -.4), E('PZ', -.8)), 1); lays('Left', own.Left, V(-.1, .85, .5), V(.75, -.3, .55), E('RM', 35)); });
  if (holds > 0) {
    part(A, leg('Left'), holds, () => { const knee = V(0, -1, .45).lerp(V(0, 0, .8).applyQuaternion(A.bones.Hips.getWorldQuaternion(Q()).multiply(REST[A.who].Hips.q.clone().invert())).add(V(-.45, .25, 0)), down ? sm(e / .3) : 0).lerp(V(-1, .5, 0), down ? KNEE * sm((g - T.second) / .3) : 0); reach(A, leg('Left'), a, 1, knee, .8 * sm(g / .3)); if (down) lies(sm((e - .02) / .2), () => { reach(A, leg('Left'), a, 1, knee, .8); }, r.waits ? 0 : sm((g - T.second + .1) / .3)); hangs(sm(g / .15)); toes(sm(g / .15)); hangs(sm(g / .15)); });
  }
  if (r.way === 'jump' && !down && e > .1) aside(sm((e - .1) / .15), 'LeftFoot');
  // (The left hand stays on its forearm as the film has it: one that kept its own way in the room would be folded under.)
  const claws = () => lays('Left', own.Left, V(.25, .5, .8), V(-.1, -.8, .55), 25, grabs);
  if (grabs > 0) for (const [s, x, z] of [['Left', -.2, 1.16], ['Right', -.82, 1.1]] as const) {
    const to = V(x, tread(GAP - z) + .07, z), up = pos(A, s + 'UpperArm'), far = to.distanceTo(up), most = .97 * REACH; if (far > most) { to.lerp(up, 1 - most / far); to.y = Math.max(to.y, tread(GAP - to.z - .08) + .06); }
    reach(A, arm(s), to, s === 'Left' ? grabs : clings, s === 'Left' ? OUT : V(-1, .6, 0), s === 'Left' ? grabs : .5 * clings); if (s === 'Left') claws();
    for (let i = 0; i < 3; i++) { const d = clear(A, new RegExp(`^${s}(Hand|Thumb|Index|Middle|Ring|Little)`), (z) => tread(GAP - z)); if (d > .003) reach(A, arm(s), pos(A, s + 'Hand').add(V(0, d, 0)), 1); }
  }
  // Down, a hand that kept its way in the room while its arm was moved goes back towards how the film has it on its forearm.
  if (down) for (const s of ['Left', 'Right'] as const) { const b = A.bones[s + 'Hand'], far = b.quaternion.angleTo(own[s]) * 57.3; if (far > 25) { b.quaternion.slerp(own[s], (1 - 25 / far) * sm(e / .1)); b.updateWorldMatrix(false, true); } }
  void feet; folds(A, sm((g + .1) / .2)); return read(A);
}

/** Where he stands on the flight below, and how his wrist lies on the leg: from the south, over it, the palm down. */
const HIS = V(E('HX', .31), 0, E('HZ', .28)), WRIST = V(.085, .09, .035);
export function sebi(g: number, r: Route): P & { short: number; off: THREE.Vector3 } {
  // Never further back than his arm is long: the hand has to lie round the leg, a little bent at the elbow.
  const first = stands(g, r, V()); return first.off.length() > .002 ? stands(g, r, first.off) : first;
}
function stands(g: number, r: Route, nearer: THREE.Vector3) {
  const a = ankle(Math.max(0, g), r), e = g - T.strike, free = !r.missed && e > .03, c = r.missed && !r.waits ? g - T.second : -1;
  const lean = E('LEAN', 1.65) + .1 * sm((g - .1) / .4) - .28 * pulls(g, r, -.1) - .12 * tugs(g, r) - .3 * (free ? sm((e - .5) / .9) : 0) - (r.missed ? .3 * sm(e / .2) - .2 * sm((e - .5) / .5) : 0);
  const w = take(S, 'Reaches', mixn(1.2, lean, sm((g + .42) / .4))); let p = spun(w, Y, -Math.PI / 2), back = .05 * sm((g - .1) / .3) + .1 * pulls(g, r, -.05) + .08 * tugs(g, r) + (free ? .2 * sm((e - .5) / .9) : 0) + (r.missed ? .07 * sm(e / .2) : 0);
  // Crouched two steps down, under the edge of their flight, until the hand comes: then up in one go.
  const comes = sm((g + .3) / .3), d0 = mixn(1.6, GAP - HIS.z, comes);
  if (c > 0) { const k = sm(c / .3), h = spun(take(S, 'Haul', .4 + c * .9), Y, -Math.PI / 2); p = mix(p, h, .45 * k); back += .2 * sm(c / .4) + .62 * hauled(c); }
  const y = mixn(-(.607 * d0 + .085), -.57, comes), along = r.missed ? .1 * sm(e / .3) : 0;
  put(S, at(p, V(HIS.x + back + nearer.x, y + (c > 0 ? mixn(w.h.y, p.h.y, 1) : w.h.y) - .035 + (c > 0 ? .12 * sm(c / .4) : 0) - .32 * (1 - comes), GAP - d0 - along + nearer.z)));
  // The shoulder goes after the arm, the face stays with them.
  { const k = .13 * sm((g + .3) / .4) * (free ? 1 - .6 * sm((e - .1) / .4) : 1); for (const b of ['Spine', 'Chest', 'UpperChest']) twist(S, b, Y, k); twist(S, 'Head', Y, -k * 1.5 + .1 * sways(g, r) + .2 * tugs(g, r)); for (const b of ['Spine', 'Chest']) twist(S, b, X, .05 * sways(g, r) + .07 * rocks(g, r)); }
  // He leans back into it, and works from side to side.
  if (c > 0) for (const b of ['Spine', 'Chest']) { twist(S, b, Z, -.2 * sm(c / .4)); twist(S, b, Y, .06 * Math.sin(c * 7) * sm(c / .4)); }
  // Each foot on its own step: the left one higher.
  for (const [s, side] of [['Left', 1], ['Right', -1]] as const) { const d = d0 - side * .14, f = pos(S, s + 'Foot'); reach(S, leg(s), V(clamp(f.x, .3, 1.35), below(d) + .1 + (comes > 0 && comes < 1 ? .05 * Math.abs(Math.sin(comes * Math.PI * 2 + (side > 0 ? 0 : 1.5))) : 0), GAP - d), 1, V(-1, 0, 0), .5); }
  // The left hand on his own railing.
  const lh = sm((g + .3) / .3); reach(S, arm('Left'), V(LOWER + .02, .95 - .607 * .72 + .085, GAP - .72), lh, V(.3, -.2, 1), .5 * lh);
  // The arm: through the bars at the last moment.
  const out = sm((g + .3) / .28), goal = a.clone().add(WRIST), gone = free ? sm((e - .03) / .14) : 0; if (free) goal.add(V(.05, .1, .0).multiplyScalar(gone)).add(V(.36, -.05, .03).multiplyScalar(sm((e - .25) / .7))).add(V(.05, -.5, 0).multiplyScalar(sm((e - .75) / .7)));
  const pole = V(.5, -1, .5); const start = V(.3, .55, .06);
  // (Up beside the steps first, then over the edge of the one they come down on.)
  const tight = pos(S, 'RightUpperArm').sub(goal), off = tight.clone().setY(0).normalize().multiplyScalar(-Math.min(.06 + .2 * sm((g - .4) / .4), Math.max(0, tight.length() - mixn(.92, .77, sm(c / .3)) * ARM) * 1.15) * sm((g + .1) / .2) * (free ? 1 - gone : 1)); const lip = V(.16, goal.y + .09, .05), via = g < 0 ? out < .5 ? start.clone().lerp(lip, sm(out * 2)) : lip.clone().lerp(goal, sm(out * 2 - 1)) : goal; const short = reach(S, arm('Right'), via, sm((g + .5) / .25), pole, .8);
  folds(S, sm((g + .5) / .2)); return Object.assign(read(S), { short, off });
}
export const pose = (F: Fig, p: P) => { put(F, p); F.settle(); F.skin(); };
/** Boxes as something draw() takes. */
export const wood = (() => { const n = WOOD.length * 24, out = new Float32Array(n * 3), idx: number[] = []; WOOD.forEach(([c, s, t], b) => { const g = new THREE.BoxGeometry(s[0], s[1], s[2]).rotateX(t).translate(c[0], c[1], c[2]), p = g.getAttribute('position'), ix = g.index!; for (let i = 0; i < 24; i++) out.set([p.getX(i), p.getY(i), p.getZ(i)], (b * 24 + i) * 3); for (let i = 0; i < ix.count; i++) idx.push(b * 24 + ix.getX(i)); });
  return { m: { name: 'Shoe' }, n, out, idx: Uint32Array.from(idx), dom: Array(n).fill('') }; })();
/** One part of it, picture by picture. Where a bone turns more than `MOST` degrees from one to the next it is spread over its neighbours; not over the cut. */
const MOST = 19;
export function bake(F: Fig, who: (g: number, r: Route) => P, a: number, b: number, r: Route, fps = 30) {
  const f = Array.from({ length: Math.round((b - a) * fps) + 1 }, (_, i) => ({ t: a + i / fps, p: who(a + i / fps, r) })), cut = f.findIndex(({ t }) => t >= T.cut && a < T.cut), side = (i: number) => cut >= 0 && i < cut;
  for (const k of NA[F.who]) for (let turn = 0; turn < 60; turn++) {
    const far = f.map(({ p }, i) => i && side(i) === side(i - 1) ? p.q[k].angleTo(f[i - 1].p.q[k]) * 57.3 : 0); if (Math.max(...far) <= MOST) break;
    const was = f.map(({ p }) => p.q[k].clone()), near = (i: number, by: number) => { const n = clamp(i + by, 0, f.length - 1); return was[side(n) === side(i) ? n : i]; };
    f.forEach(({ p }, i) => { if (Math.max(...[-1, 0, 1, 2].map((n) => far[i + n] ?? 0)) > MOST) p.q[k].copy(near(i, -1)).slerp(near(i, 1), .5).slerp(was[i], .5); });
  }
  return f;
}
if (import.meta.main) {
  const r: Route = { way: (process.env.WAY ?? 'jump') as Way, missed: !!process.env.MISSED }, from = +(process.env.A ?? T.from), to = +(process.env.B ?? 1), cols = +(process.env.COLS ?? 6), step = +(process.env.STEP ?? .1), W = +(process.env.W ?? 300), H = W * .75, pics: Uint8Array[] = [];
  const VIEWS: Record<string, [THREE.Vector3, THREE.Vector3, number]> = { side: [V(-4.5, 1.1, .5), V(0, .8, .5), 38], over: [V(4, 1.5, .9), V(0, .7, .5), 42], tv: [V(-1.1, .55, 3.1), V(-.1, .95, .3), 46], close: [V(-.75, 1.2, .55), V(-.1, .98, 0), 42], top: [V(.01, 5, .4), V(0, .5, .4), 40] };
  for (let i = 0, n = Math.round((to - from) / step) + 1; i < n; i++) { const g = from + i * step, p = alex(g, r), q = sebi(g, r); pose(A, p); const foot = pos(A, 'LeftFoot'), hip = pos(A, 'LeftUpperLeg'); pose(S, q);
    for (const v of (process.env.VIEW ?? 'side').split(',')) { const [eye, look, fov] = VIEWS[v]; pics.push(draw({ who: 'both', parts: [wood, ...A.parts, ...S.parts] } as any, W, H, eye, look, fov)); }
    console.log(g.toFixed(2), 'ankle off', foot.distanceTo(ankle(Math.max(0, g), r)).toFixed(3), 'leg', (foot.distanceTo(hip) / LEG).toFixed(2), 'his arm short', q.short.toFixed(3), 'wrist off', pos(S, 'RightHand').distanceTo(ankle(Math.max(0, g), r).add(WRIST)).toFixed(3)); }
  sheet(import.meta.dirname + `/../../../logs/m168/out/${process.env.OUT ?? 'scene'}.jpg`, pics, W, H, cols);
}
