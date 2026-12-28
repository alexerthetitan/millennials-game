// M-167: the tall man made of cockroaches. His joints are filmed (tools/moves/roachman: a walk from the CMU archive on Sebi's bones), drawn half
// as tall again; every cockroach has a place on him, and everything it does follows from the scene's clock: out of the cracks and up his legs until
// he stands, crawling on him, falling as he breaks, along the floor to where he gathers again. So every screen sees the same one.
import * as THREE from 'three';
import joints from './joints.json' with { type: 'json' };
import type { Character } from '../constants.ts';
import { poseAt } from '../real/models.ts';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const J = Object.fromEntries(joints.joints.map((name, i) => [name, i])) as Record<string, number>, N = joints.joints.length;
/** How much larger than the one who was filmed; and his flesh, thinner than it would be then. */
export const TALL = 1.36;
const THIN = .92;
/** A piece of him: from joint to joint, how thick at each end (metres, before THIN * TALL), which piece it hangs on (-1: the floor). */
interface Limb { a: number; b: number; ra: number; rb: number; on: number; past?: number }
const LIMBS: Limb[] = [];
const limb = (a: string, b: string, ra: number, rb: number, on: number, past = 0) => LIMBS.push({ a: J[a], b: J[b], ra, rb, on, past }) - 1;
const LEGS = ['Left', 'Right'].map((s) => { const foot = limb(`${s}Toes`, `${s}Foot`, .034, .042, -1), calf = limb(`${s}Foot`, `${s}LowerLeg`, .04, .055, foot), thigh = limb(`${s}LowerLeg`, `${s}UpperLeg`, .055, .083, calf); return limb(`${s}UpperLeg`, 'Hips', .088, .1, thigh); });
const BELLY = limb('Hips', 'Spine', .115, .11, LEGS[0]), CHEST = limb('Spine', 'UpperChest', .115, .135, BELLY), NECK = limb('UpperChest', 'Neck', .12, .055, CHEST);
limb('Neck', 'Head', .05, .062, NECK);
/** Past the last joint, along the same line: the skull. */
limb('Neck', 'Head', .082, .07, LIMBS.length - 1, 1);
for (const s of ['Left', 'Right']) { const shoulder = limb('UpperChest', `${s}UpperArm`, .1, .066, CHEST), upper = limb(`${s}UpperArm`, `${s}LowerArm`, .056, .044, shoulder), fore = limb(`${s}LowerArm`, `${s}Hand`, .043, .031, upper); limb(`${s}Hand`, `${s}MiddleDistal`, .034, .016, fore); }

// ── His walk: turned to look straight on, and the way he has made ──────────────────────────────────────────────────────
const FRAMES = joints.zombie.length, FPS = joints.fps, still = new Float32Array(FRAMES * N * 3), gone = new Float32Array(FRAMES);
{
  const yaws = joints.zombie.map((f) => { const [l, r] = [J.LeftUpperArm, J.RightUpperArm], [p, q] = [J.LeftUpperLeg, J.RightUpperLeg]; return Math.atan2(-(f[l * 3 + 2] - f[r * 3 + 2] + f[p * 3 + 2] - f[q * 3 + 2]), f[l * 3] - f[r * 3] + f[p * 3] - f[q * 3]); });
  for (let i = 1; i < FRAMES; i++) yaws[i] = yaws[i - 1] + Math.atan2(Math.sin(yaws[i] - yaws[i - 1]), Math.cos(yaws[i] - yaws[i - 1]));
  const even = (list: number[], w: number) => list.map((_, i) => { let s = 0, n = 0; for (let k = -w; k <= w; k++) { const v = list[clamp(i + k, 0, FRAMES - 1)]; s += v; n++; } return s / n; });
  const yaw = even(yaws, 8);
  joints.zombie.forEach((f, i) => {
    const c = Math.cos(-yaw[i]), s = Math.sin(-yaw[i]);
    for (let j = 0; j < N; j++) { const x = (f[j * 3] - f[0]) / 1000, z = (f[j * 3 + 2] - f[2]) / 1000; still.set([x * c + z * s, f[j * 3 + 1] / 1000, z * c - x * s], (i * N + j) * 3); }
    if (i) { const p = joints.zombie[i - 1]; gone[i] = gone[i - 1] + Math.hypot(f[0] - p[0], f[2] - p[2]) / 1000; }
  });
}
export const WALKS = (FRAMES - 1) / FPS;
/** How far he has walked `t` seconds into his film (metres, at his size). */
export function walked(t: number) { const x = clamp(t * FPS, 0, FRAMES - 1.001), i = Math.floor(x); return mix(gone[i], gone[i + 1], x - i) * TALL; }
/** Where he stands (`z`: his hips), which way he looks (0: to +z), and the second of his film. */
export interface Stance { x: number; z: number; yaw: number; t: number; /** Bent forward from the hips (radians). */ lean?: number; /** 0: his arms hang as at the start of his film, 1: as he has them in it. */ reach?: number }
const ARM = /(Left|Right)(LowerArm|Hand|MiddleDistal)/, FORE = 1.16;
/** His joints there, into `to`. */
export function stands(to: Float32Array, { x, z, yaw, t, lean = 0, reach = 0 }: Stance) {
  const at = clamp(t * FPS, 0, FRAMES - 1.001), i = Math.floor(at), k = at - i, c = Math.cos(yaw), s = Math.sin(yaw), hip = mix(still[i * N * 3 + 1], still[(i + 1) * N * 3 + 1], k) * TALL, cl = Math.cos(lean), sl = Math.sin(lean);
  for (let j = 0; j < N; j++) {
    const o = (i * N + j) * 3, p = o + N * 3; let px = mix(still[o], still[p], k) * TALL, py = mix(still[o + 1], still[p + 1], k) * TALL, pz = mix(still[o + 2], still[p + 2], k) * TALL;
    if (ARM.test(joints.joints[j])) {
      // From his shoulder; and his forearms longer than anybody's.
      const s = joints.joints[j].startsWith('Left') ? J.LeftUpperArm : J.RightUpperArm, a = (i * N + s) * 3, b = a + N * 3, own = (n: number) => { const sh = mix(still[a + n], still[b + n], k); return (sh + mix(still[j * 3 + n] - still[s * 3 + n], mix(still[o + n], still[p + n], k) - sh, reach) * FORE) * TALL; };
      px = own(0); py = own(1); pz = own(2);
    }
    if (lean && !/Leg|Foot|Toes|Hips/.test(joints.joints[j])) { const h = py - hip; py = hip + h * cl - pz * sl; pz = h * sl + pz * cl; }
    to[j * 3] = x + px * c + pz * s; to[j * 3 + 1] = py; to[j * 3 + 2] = z + pz * c - px * s;
  }
}
/** The player on the floor under him, `t` seconds into going down, in the same joints. */
export function lies(to: Float32Array, who: Character, { x, z, yaw, t }: Stance) {
  const { down: all, skull } = joints.of[who], at = clamp(t * FPS, 0, all.length - 1.001), i = Math.floor(at), k = at - i, c = Math.cos(yaw), s = Math.sin(yaw);
  for (let j = 0; j < N; j++) { const px = mix(all[i][j * 3], all[i + 1][j * 3], k) / 1000, py = mix(all[i][j * 3 + 1], all[i + 1][j * 3 + 1], k) / 1000, pz = mix(all[i][j * 3 + 2], all[i + 1][j * 3 + 2], k) / 1000; to[j * 3] = x + px * c + pz * s; to[j * 3 + 1] = Math.max(.03, py); to[j * 3 + 2] = z + pz * c - px * s; }
  // The skull after them: its middle, then its half sides.
  for (let n = 0; n < 4; n++) { const [px, py, pz] = [0, 1, 2].map((d) => mix(skull[i][n * 3 + d], skull[i + 1][n * 3 + d], k) / 1000), o = (N + n) * 3; to[o] = px * c + pz * s + (n ? 0 : x); to[o + 1] = py; to[o + 2] = pz * c - px * s + (n ? 0 : z); }
}
/** The middle of his chest. */
export const chest = (body: Float32Array, to: THREE.Vector3) => to.fromArray(body, J.UpperChest * 3);
export const newBody = () => new Float32Array((N + 4) * 3);

// ── The cockroaches ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** The hall he stands in: its walls, the cabinets along one, the front door's wall. */
const HALL = { left: 7.58, right: 8.33, front: 10.22, back: 4.85 } as const;
/** None of them falls onto the lens at the door. */
const LANDS = 9.75;
/** On the wall they keep over the radiator and under the ceiling. */
const SILL = .8, CEILING = 2.4;
/** Back from a wall by a part of what it went too far. */
const back = (v: number, a: number, b: number, k: number) => v < a ? Math.min(b, a + (a - v) * k) : v > b ? Math.max(a, b - (v - b) * k) : v;
/** There and back between two walls. */
const fold = (v: number, a: number, b: number) => { const w = b - a, u = (((v - a) % (2 * w)) + 2 * w) % (2 * w); return a + (u < w ? u : 2 * w - u); };
/** The way up him: the pieces from a foot to where one belongs. */
const chains = LIMBS.map((_, i) => { const list: number[] = []; for (let k = i; k >= 0; k = LIMBS[k].on) list.unshift(k); return list; });
interface Bug { limb: number; u: number; turn: number; out: number; size: number; /** What it comes out of: the wall (its height) or the floor's edge. */ wall: number; side: number; from: number; late: number; pace: number; phase: number; way: number; toss: [number, number, number]; chain: number[]; /** Where on somebody he pours over it goes: some of those off his legs over their head, or it stays bare. */ over: number; /** On the floor round his feet: never on him. */ low: boolean }
function hatch(count: number): Bug[] {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, F = joints.zombie[0];
  // As many on a piece as it has skin.
  const skin = LIMBS.map((l) => { const at = (j: number, i: number) => F[j * 3 + i] / 1000, long = l.past ? .17 : Math.hypot(at(l.a, 0) - at(l.b, 0), at(l.a, 1) - at(l.b, 1), at(l.a, 2) - at(l.b, 2)); return (long + .03) * (l.ra + l.rb); }), all = skin.reduce((a, b) => a + b, 0);
  const ends: number[] = []; let sum = 0; for (const s of skin) ends.push(sum += s / all);
  return Array.from({ length: count }, (_, i) => {
    const share = (i + .5) / count, on = Math.min(LIMBS.length - 1, ends.findIndex((e) => share <= e)), low = i % 12 === 7, second = random() < .5;
    let chain = chains[on];
    // Half of them come up the other leg.
    if (chain.includes(LEGS[0]) && chain.length > 4 && second) chain = [...chains[LEGS[1]], ...chain.slice(chain.indexOf(BELLY))];
    return { limb: on, u: random(), turn: random() * Math.PI * 2, out: random(), size: mix(1.75, 3, random() ** 1.6), wall: random() < .45 ? random() * 2.3 : 0, side: random(), from: random(), late: random(), pace: mix(2.2, 3.4, random()), phase: random() * 20, way: random() * Math.PI * 2,
      toss: [(random() - .5) * 2, random(), (random() - .5) * 2], chain, over: i % 4 === 2 && /Leg|Foot/.test(joints.joints[LIMBS[on].b]) ? NECK + 2 : on, low };
  });
}

/** What he does now. `clock`: seconds since he began to gather there; Infinity: he stands. */
export interface Doing {
  body: Float32Array;
  /** Seconds since the first came out for this standing. */
  gathers: number;
  /** He broke: so long ago, out of this body, thrown by this much more (metres a second). */
  broke?: { ago: number; body: Float32Array; push: readonly [number, number, number]; /** He does not stand up again: they keep running. */ over?: boolean };
  /** They go over onto somebody: 0 none, 1 all of them. */
  onto?: { body: Float32Array; much: number };
  /** A torch on him: from where to where, and how bright; only those in its beam are lit. */
  beam?: { x: number; z: number; to: THREE.Vector3; level: number };
}
/** The torch: how high it is held, how much brighter those in the middle of its beam are, and how wide it is there and per metre. */
const LAMP = { y: 1.45, gain: 1.4, wide: .1, grows: .15 } as const;
/** Seconds: how long after he breaks the first of them set off for the next place. */
const REST = .75, WHITE = new THREE.Color(1, 1, 1), TINT = new THREE.Color();
const O = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), A = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), W = new THREE.Vector3(), M = new THREE.Matrix4();
/** One of them, worked out: its place, its back, where its head points, and its step. */
const one = { at: new THREE.Vector3(), up: new THREE.Vector3(), ahead: new THREE.Vector3(), moving: true, gone: 0, size: 1 };
/** How high on the wall the last one worked out by falls() is; 0: it is on the floor. */
let high = 0;
const REF = new THREE.Vector3(.31, .12, .94).normalize();

/** A place on a piece of him, into `one`. `fat`: how thick he is there yet. */
function onLimb(body: Float32Array, l: Limb, u: number, turn: number, out: number, wide = 1) {
  P.fromArray(body, l.a * 3); Q.fromArray(body, l.b * 3); A.copy(Q).sub(P);
  if (l.past) { A.setLength(.17 * TALL); P.copy(Q); }
  one.at.copy(P).addScaledVector(A, u);
  if (A.lengthSq() < 1e-8) A.set(0, 1, 0); A.normalize();
  X.crossVectors(A, REF).normalize(); Y.crossVectors(A, X);
  const r = mix(l.ra, l.rb, u) * (l.past ? Math.sqrt(Math.max(.2, 1 - (Math.max(0, u - .35) / .75) ** 2)) : 1) * THIN * TALL * wide;
  one.up.copy(X).multiplyScalar(Math.cos(turn)).addScaledVector(Y, Math.sin(turn));
  one.at.addScaledVector(one.up, r + out);
  return r;
}
const long = (body: Float32Array, l: Limb) => l.past ? .17 * TALL : Math.hypot(body[l.a * 3] - body[l.b * 3], body[l.a * 3 + 1] - body[l.b * 3 + 1], body[l.a * 3 + 2] - body[l.b * 3 + 2]);
/** Its home on him, crawling about there. */
function home(body: Float32Array, bug: Bug, t: number, wide = 1, on = bug.limb) {
  const l = LIMBS[on], w = t * .9 * (.6 + bug.late) + bug.phase, still = Math.sin(t * .8 + bug.phase * 3) < -.35, r = Math.max(.03, l.ra * TALL);
  onLimb(body, l, clamp(bug.u + Math.cos(w) * .09), bug.turn + Math.sin(w * 1.3) * .035 / r, bug.out * .016, wide);
  one.ahead.copy(A).multiplyScalar(-Math.sin(w) * .09).addScaledVector(Z.crossVectors(one.up, A), Math.cos(w * 1.3) * .06);
  one.moving = !still; one.gone = w * .1 / bug.size; one.size = bug.size;
}
/** All over their head, wherever it looks. */
function onSkull(body: Float32Array, bug: Bug, t: number) {
  const w = t * .9 * (.6 + bug.late) + bug.phase, y = 2 * ((bug.u + bug.phase * 7.3) % 1) - 1, a = bug.turn + Math.sin(w) * .25, r = Math.sqrt(1 - y * y), o = N * 3;
  X.fromArray(body, o + 3); Y.fromArray(body, o + 6); Z.fromArray(body, o + 9);
  one.at.copy(X).multiplyScalar(Math.cos(a) * r).addScaledVector(Y, y).addScaledVector(Z, Math.sin(a) * r);
  one.up.copy(X).multiplyScalar(Math.cos(a) * r / X.lengthSq()).addScaledVector(Y, y / Y.lengthSq()).addScaledVector(Z, Math.sin(a) * r / Z.lengthSq()).normalize();
  one.at.add(P.fromArray(body, o)).addScaledVector(one.up, .004 + bug.out * .012);
  one.ahead.copy(X).multiplyScalar(-Math.sin(a)).addScaledVector(Z, Math.cos(a)).multiplyScalar(Math.cos(w) < 0 ? -1 : 1); one.moving = Math.abs(Math.cos(w)) > .3; one.gone = Math.sin(w) * .03 / bug.size; one.size = bug.size;
}
/** On the floor round his feet: they run about there. */
function round(body: Float32Array, bug: Bug, t: number) {
  const w = t * 1.1 * (bug.late + .4) + bug.phase, far = .22 + .75 * bug.u, h = J.Hips * 3, a = bug.turn + Math.sin(w) * .5;
  one.at.set(clamp(body[h] + Math.cos(a) * far, HALL.left, HALL.right), .002, Math.min(HALL.front, body[h + 2] + Math.sin(a) * far));
  one.up.set(0, 1, 0); one.ahead.set(-Math.sin(a) * Math.cos(w), 0, Math.cos(a) * Math.cos(w)); one.moving = Math.abs(Math.cos(w)) > .3; one.gone = Math.sin(w) * far * .5 / bug.size; one.size = bug.size;
}
/** `s` metres of its way done, from `from` on the floor (or a wall above it) to its home. False: it is there. */
function comes(body: Float32Array, bug: Bug, from: THREE.Vector3, wall: number, s: number, t: number, grown: number) {
  one.moving = true; one.size = bug.size; one.gone = s / bug.size;
  if (s < wall) { const right = bug.side < .7; one.at.copy(from); one.at.y = wall - s; one.up.set(right ? -1 : 0, 0, right ? 0 : -1); one.ahead.set(0, -1, 0); return true; }
  s -= wall;
  const foot = bug.low ? undefined : LIMBS[bug.chain[0]];
  if (foot) W.fromArray(body, foot.a * 3); else W.fromArray(body, 0);
  W.y = 0; Q.copy(W).sub(from).setY(0);
  const way = Q.length();
  if (bug.low) { if (s >= way - .3) { round(body, bug, t); return false; } } else if (s >= way) {
    // No higher than he has grown: they carry each other.
    s = Math.min(s - way, Math.max(0, grown - bug.late * .22) + Math.sin(t * 5 + bug.phase) * .02 + .02);
    // Up him, round and round a little.
    for (const i of bug.chain) {
      const l = LIMBS[i], far = i === bug.limb ? long(body, l) * bug.u : long(body, l);
      if (s < far) { onLimb(body, l, clamp(s / Math.max(.01, long(body, l))), bug.turn + Math.sin(s * 6 + bug.phase) * .5, .004 + bug.out * .03); one.ahead.copy(A); return true; }
      s -= far;
    }
    home(body, bug, t); return false;
  }
  Q.normalize(); const sway = Math.sin(s * 7 + bug.phase) * .05 * Math.min(1, (way - s) * 3, s * 3);
  one.at.copy(from).addScaledVector(Q, s); one.at.x += Q.z * sway; one.at.z -= Q.x * sway; one.at.y = .002 + bug.out * .02 * (s / way); one.up.set(0, 1, 0); one.ahead.copy(Q); return true;
}

/** Room for those that are somewhere else than on him. */
const MORE = 48;
/** `count` of them; `geometries`: their poses (shared/real/models.ts); `material`: what they shine with. */
export function createMan(count: number, geometries: readonly THREE.BufferGeometry[], material: THREE.Material, inside: THREE.Material) {
  const bugs = hatch(count), group = new THREE.Group(), meshes = geometries.map((g) => { const m = new THREE.InstancedMesh(g, material, count + MORE); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, WHITE); m.instanceColor!.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; });
  let beam: Doing['beam'];
  // The dark in him: without it one looks through between them.
  const flesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7, 1), inside, LIMBS.length), balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), inside, LIMBS.length);
  for (const m of [flesh, balls]) { m.frustumCulled = false; m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; group.add(m); }
  group.name = 'roachman';
  const there = new Float32Array(LIMBS.length), all = new Float32Array(LIMBS.length); for (const b of bugs) if (!b.low) all[b.limb]++;
  function put() {
    const { at, up, ahead, size } = one; ahead.addScaledVector(up, -ahead.dot(up)); if (ahead.lengthSq() < 1e-9) ahead.set(up.y, up.z, up.x).addScaledVector(up, -(up.y * up.x + up.z * up.y + up.x * up.z)); ahead.normalize(); X.crossVectors(up, ahead);
    const m = meshes[poseAt('roach', { moving: one.moving, gone: one.gone, time: one.gone * 9 })]; if (!m || m.count >= count + MORE) return;
    let lit = 1; if (beam) { A.set(beam.to.x - beam.x, beam.to.y - LAMP.y, beam.to.z - beam.z).normalize(); W.set(at.x - beam.x, at.y - LAMP.y, at.z - beam.z); const far = W.dot(A), off = W.addScaledVector(A, -far).length() / (LAMP.wide + LAMP.grows * Math.max(0, far)); if (far > 0) lit += LAMP.gain * beam.level * Math.exp(-off * off); }
    m.setColorAt(m.count, TINT.setScalar(lit)); m.setMatrixAt(m.count++, M.makeBasis(X.multiplyScalar(size), Y.copy(up).multiplyScalar(size), Z.copy(ahead).multiplyScalar(size)).setPosition(at));
  }
  /** Where this one came down after he broke, into O; and into `one` while it falls. True: it still falls. */
  function falls(bug: Bug, { ago, body, push, over }: NonNullable<Doing['broke']>) {
    high = 0;
    if (bug.low) { round(body, bug, 0); O.copy(one.at); return ago < 0; }
    home(body, bug, 0);
    const wait = bug.late * .16, t = ago - wait, g = 9.8, v = W.copy(one.up).multiplyScalar(.5 + bug.toss[1] * 1.3); v.x += bug.toss[0] * .7 + push[0]; v.y += .3 + bug.toss[1] * 1.2 + push[1]; v.z += bug.toss[2] * .8 + push[2] * (.4 + bug.from);
    const down = (v.y + Math.sqrt(v.y * v.y + 2 * g * one.at.y)) / g, u = clamp(t, 0, down);
    const rests = over ? Infinity : REST + bug.late * .5 - wait;
    // A third of them hit the wall beside him, over the radiator, and run off along it.
    const hits = .16 + bug.late * .26, y = one.at.y + v.y * hits - g * hits * hits / 2;
    if (bug.side < .35 && y > SILL && hits < down) {
      if (t < hits) { if (t > 0) { one.at.set(mix(one.at.x, HALL.right, t / hits), one.at.y + v.y * t - g * t * t / 2, clamp(one.at.z + v.z * t, HALL.back, LANDS)); one.up.lerp(P.set(-1, 0, 0), t / hits).normalize(); one.moving = true; one.gone = t * .6; } return true; }
      const far = Math.min(t - hits, Math.max(0, rests - hits)) * (.7 + bug.pace * .35), a = Math.sin(bug.way) * .6, on = Math.cos(bug.way) < 0 ? -1 : 1, z = clamp(one.at.z + v.z * hits, HALL.back, LANDS) + Math.cos(a) * far * on, up = Math.min(y, CEILING) + Math.sin(a) * far;
      O.set(HALL.right, 0, fold(z, HALL.back, LANDS)); high = fold(up, SILL, CEILING); W.set(0, Math.sin(a) * (Math.abs(fold(up + .001, SILL, CEILING) - high - .001) < 1e-4 ? 1 : -1), Math.cos(a) * on * (Math.abs(fold(z + .001, HALL.back, LANDS) - O.z - .001) < 1e-4 ? 1 : -1));
      return false;
    }
    // It comes down somewhere on the free floor and flies straight there: held at a wall, they would hang in one upright line.
    O.set(back(one.at.x + v.x * down, HALL.left, HALL.right, .2 + bug.from * .7), .002, back(one.at.z + v.z * down, HALL.back, LANDS, .3 + bug.side * .6));
    if (t >= down) {
      // And runs, until it sets off for where he stands up again.
      const far = Math.min(t - down, Math.max(0, rests - down)) * (.5 + bug.pace * .4), a = bug.way, x = O.x + Math.cos(a) * far, z = O.z + Math.sin(a) * far;
      O.x = fold(x, HALL.left, HALL.right); O.z = fold(z, HALL.back, LANDS); W.set(Math.cos(a) * (Math.abs(fold(x + .001, HALL.left, HALL.right) - O.x - .001) < 1e-4 ? 1 : -1), 0, Math.sin(a) * (Math.abs(fold(z + .001, HALL.back, LANDS) - O.z - .001) < 1e-4 ? 1 : -1));
      return false;
    }
    if (t > 0) { one.at.set(mix(one.at.x, O.x, u / down), Math.max(.002, one.at.y + v.y * u - g * u * u / 2), mix(one.at.z, O.z, u / down)); const spin = u * (6 + bug.toss[1] * 14); one.up.applyAxisAngle(A.set(bug.toss[2], .2, bug.toss[0]).normalize(), spin); one.ahead.applyAxisAngle(A, spin); one.moving = true; one.gone = u * .6; }
    return true;
  }
  return {
    group, count,
    /** Draws him as he is. `t`: the scene's clock, for the crawling. */
    update({ body, gathers, broke, onto, beam: torch }: Doing, t: number) {
      beam = torch && torch.level > 0 ? torch : undefined;
      for (const m of meshes) m.count = 0; there.fill(0);
      for (const bug of bugs) {
        let settled = false;
        if (broke && falls(bug, broke)) { put(); continue; }
        if (broke) {
          // Down: off along the floor for a moment, then to where he stands up again.
          const since = broke.over ? -1 : broke.ago - REST - bug.late * .5, s = Math.max(0, since) * bug.pace * 1.25;
          if (since <= 0) { one.at.copy(O).setY(high || O.y); if (high) one.up.set(-1, 0, 0); else one.up.set(0, 1, 0); if (bug.low) one.ahead.set(Math.cos(bug.way), 0, Math.sin(bug.way)); else one.ahead.copy(W); one.moving = true; one.gone = broke.ago * bug.pace * .4 / bug.size; one.size = bug.size; } else settled = !comes(body, bug, O, high, s, t, (broke.ago - REST - .5) * 3);
        } else if (gathers === Infinity) { if (bug.low) round(body, bug, t); else home(body, bug, t); settled = true; } else {
          const s = (gathers - bug.late * .75) * bug.pace; if (s < 0) continue;
          // Out of the wall beside him or over the door, or from under the cabinets.
          const right = bug.side < .7; if (bug.wall) O.set(right ? HALL.right + .02 : mix(HALL.left, HALL.right, bug.from), 0, right ? mix(7.1, 8.5, bug.from) : HALL.front); else O.set(bug.side < .6 ? HALL.left - .02 : HALL.right, 0, mix(7.2, HALL.front - .2, bug.from));
          settled = !comes(body, bug, O, bug.wall, s, t, (gathers - .8) * 2.7);
        }
        if (onto && onto.much > 0 && !bug.low) {
          // The highest first: he pours down over them.
          const head = bug.over > NECK && bug.over <= NECK + 2, k = smooth((onto.much * 1.6 - (1 - clamp(one.at.y / 2.3)) * .5 - bug.late * .1 - (head ? .25 : 0)) / (head ? .8 : 1));
          if (k > 0) { O.copy(one.at); W.copy(one.up); if (bug.over === NECK + 2) onSkull(onto.body, bug, t); else home(onto.body, bug, t, head ? 1.2 : 1.12, bug.over); one.at.lerpVectors(O, P.copy(one.at), k); one.at.y += Math.sin(k * Math.PI) * .12; one.up.lerpVectors(W, P.copy(one.up), k).normalize(); if (k > .5) settled = false; }
        }
        if (settled && !bug.low) there[bug.limb]++;
        put();
      }
      let n = 0;
      LIMBS.forEach((l, i) => {
        const full = smooth(((there[i] / Math.max(1, all[i])) - .35) / .5); if (full <= 0) return;
        P.fromArray(body, l.a * 3); Q.fromArray(body, l.b * 3); if (l.past) { A.copy(Q).sub(P).setLength(.14 * TALL); P.copy(Q); Q.add(A); }
        A.copy(Q).sub(P); const far = A.length() || .01, r = Math.min(l.ra, l.rb) * THIN * TALL * .93 * full; A.divideScalar(far); X.crossVectors(A, REF).normalize(); Z.crossVectors(X, A);
        flesh.setMatrixAt(n, M.makeBasis(X.clone().multiplyScalar(r), W.copy(A).multiplyScalar(far), Z.multiplyScalar(r)).setPosition(P.clone().addScaledVector(A, far / 2)));
        const big = l.ra > l.rb ? P : Q, br = Math.max(l.ra, l.rb) * THIN * TALL * .93 * full; balls.setMatrixAt(n++, M.makeScale(br, br, br).setPosition(big));
      });
      flesh.count = balls.count = n; flesh.instanceMatrix.needsUpdate = balls.instanceMatrix.needsUpdate = true; flesh.visible = balls.visible = n > 0;
      for (const m of meshes) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = m.visible; }
    },
    /** One more, on somebody's skin: after update(), then sent(). */
    more(at: THREE.Vector3, up: THREE.Vector3, ahead: THREE.Vector3, size: number, s: number) { one.at.copy(at); one.up.copy(up).normalize(); one.ahead.copy(ahead); one.size = size; one.moving = Math.cos(s * 3) > -.6; one.gone = s * .12; put(); },
    sent() { for (const m of meshes) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = m.visible; } },
    /** One of each, wherever `group` is: so that nothing of him is built when he is first seen. */
    first() { for (const m of [...meshes, flesh, balls]) { m.setMatrixAt(0, M.identity()); m.count = 1; m.visible = m.instanceMatrix.needsUpdate = true; } },
    clear() { for (const m of [...meshes, flesh, balls]) { m.count = 0; m.visible = false; } },
    dispose() { for (const m of [...meshes, flesh, balls]) { m.geometry.dispose(); m.dispose(); } },
  };
}
