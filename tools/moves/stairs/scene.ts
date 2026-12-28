// M-166: the two of them on the stairs, on one timeline (seconds of the film, 0: Alex's right foot is on the last step but one). Metres; model
// space, both look along +z, up the flight; z 0 is the edge of the landing, y 0 its floor, the steps go down behind it. Where each shoe comes down
// is planned, step by step; the body between is filmed (Climb, Sprint, Stumble, Rise, Haul), and a shoe that is down stays where it is.
import { figure, draw, sheet, type Fig } from './figure.ts'; import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mixn = (a: number, b: number, u: number) => a + (b - a) * u;
export const A = await figure(process.env.WHO ?? 'alex'), S = await figure('sebi');
export type P = { q: Record<string, THREE.Quaternion>; h: THREE.Vector3 };
export type Side = 'Left' | 'Right'; export const SIDES = ['Left', 'Right'] as const, X = V(1), Y = V(0, 1);
const NA = Object.fromEntries([A, S].map((F) => [F.who, Object.keys(F.rest).filter((b) => /^(Hips|Spine|Chest|UpperChest|Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes))$/.test(b))]));
export const read = (F: Fig): P => ({ q: Object.fromEntries(NA[F.who].map((b) => [b, F.bones[b].quaternion.clone()])), h: F.bones.Hips.position.clone() });
export const take = (F: Fig, clip: string, t: number, loop = false): P => { F.reset(); F.play(clip, t, 1, undefined, loop); return read(F); };
export const mix = (a: P, b: P, w: number, only?: RegExp): P => w <= 0 ? a : ({ q: Object.fromEntries(Object.keys(a.q).map((k) => [k, only && !only.test(k) ? a.q[k].clone() : a.q[k].clone().slerp(b.q[k], w)])), h: only ? a.h.clone() : a.h.clone().lerp(b.h, w) });
export const spun = (p: P, axis: THREE.Vector3, by: number): P => ({ q: { ...p.q, Hips: Q().setFromAxisAngle(axis, by).multiply(p.q.Hips) }, h: p.h.clone() });
export const put = (F: Fig, p: P) => { F.reset(); for (const b in p.q) F.bones[b].quaternion.copy(p.q[b]); F.bones.Hips.position.copy(p.h); F.root.updateMatrixWorld(true); };
export const pos = (F: Fig, b: string) => F.bones[b].getWorldPosition(V());
const turnTo = (F: Fig, b: string, from: THREE.Vector3, to: THREE.Vector3) => { const bone = F.bones[b], w = bone.parent.getWorldQuaternion(Q()), t = Q().setFromUnitVectors(from.clone().normalize(), to.clone().normalize()); bone.quaternion.premultiply(w.clone().invert().multiply(t).multiply(w)); bone.updateWorldMatrix(false, true); };
/** Two bones to a point (M-165's): the joint between stays on the side it is on, or goes to `pole`. */
export function reach(F: Fig, [u, l, e]: string[], goal: THREE.Vector3, w = 1, pole?: THREE.Vector3, turns = 1) {
  if (w <= 0) return 0; const s = pos(F, u), k = pos(F, l), h = pos(F, e), to = h.clone().lerp(goal, w), a = s.distanceTo(k), b = k.distanceTo(h), d0 = s.distanceTo(to), d = clamp(d0, Math.abs(a - b) + .01, (a + b) * .995), way = to.clone().sub(s).normalize();
  const keep = F.bones[e].getWorldQuaternion(Q()), p = k.clone().sub(s), was = h.clone().sub(s).normalize(); p.addScaledVector(was, -p.dot(was)); if (p.length() < 1e-4) p.set(0, 0, 1); p.normalize().applyQuaternion(Q().setFromUnitVectors(was, way)); if (pole) p.lerp(pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), turns); p.addScaledVector(way, -p.dot(way)).normalize();
  const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), joint = s.clone().addScaledVector(way, x).addScaledVector(p, y), end = s.clone().addScaledVector(way, d);
  turnTo(F, u, k.sub(s), joint.clone().sub(s)); turnTo(F, l, pos(F, e).sub(pos(F, l)), end.sub(pos(F, l)));
  const bone = F.bones[e]; bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(keep)); bone.updateWorldMatrix(false, true); return Math.max(0, d0 - d); }
/** Where a knee points for a leg that goes that way: turned with the leg from standing, so it never flips. */
const kneeTo = (side: Side, way: THREE.Vector3, spin: THREE.Quaternion) => V(side === 'Left' ? .1 : -.1, 0, 1).applyQuaternion(spin).applyQuaternion(Q().setFromUnitVectors(V(0, -1, 0), way));
export const leg = (s: string) => [s + 'UpperLeg', s + 'LowerLeg', s + 'Foot'], arm = (s: string) => [s + 'UpperArm', s + 'LowerArm', s + 'Hand'];

// ── The steps ────────────────────────────────────────────────────────────────────────────────────
export const RUN = .28, RISE = .17, STEPS = 10, BALL = .15;
/** The floor under a point: the landing, the steps, the floor below them. */
export const ground = (z: number) => z >= 0 ? 0 : -RISE * Math.min(STEPS, Math.floor(-z / RUN + 1e-6) + 1);
/** Where the ball of a shoe goes on the step so many under the landing. */
export const on = (level: number) => ({ z: -RUN * level + BALL, y: -RISE * level });

// ── The shoes: rest shape, the ball and the lowest points of each ──
interface Shoe { flat: THREE.Quaternion; toes: THREE.Quaternion; /** Ankle and toe tip and heel from the ball, standing. */ ankle: THREE.Vector3; tip: number; heel: number; high: number; x: number }
const SHOES = Object.fromEntries([A, S].map((F) => { F.reset(); F.root.updateMatrixWorld(true); return [F.who, Object.fromEntries(SIDES.map((s) => { const b = pos(F, s + 'Toes'), a = pos(F, s + 'Foot'); return [s, { flat: F.bones[s + 'Foot'].getWorldQuaternion(Q()), toes: F.bones[s + 'Toes'].getWorldQuaternion(Q()), ankle: a.sub(b), tip: .112, heel: -.2, high: b.y - .001, x: b.x }]; }))]; })) as Record<string, Record<Side, Shoe>>;
/** Radians the heel is up (a shoe turned about its ball), as the pose has it. */
const FWD = V(), pitchOf = (F: Fig, s: Side, yaw = 0) => { const q = F.bones[s + 'Foot'].getWorldQuaternion(Q()).multiply(SHOES[F.who][s].flat.clone().invert()); FWD.set(0, 0, 1).applyQuaternion(q); const a = Math.atan2(-FWD.y, FWD.x * Math.sin(yaw) + FWD.z * Math.cos(yaw)); return a < -2 ? a + 2 * Math.PI : a; };

// ── The gait: contacts, and the filmed body between them ──
export interface Step { /** A short step on the flat, in any direction: low over the ground, not the sprinter's swing. */ low?: true;  t: number; foot: Side; z: number; y: number; /** 1: steps, 0: flat ground. */ w: number; x?: number; yaw?: number; /** When it leaves the ground (else: as in the film). */ off?: number; /** The hips over the ground there, and before (−) the ball. */ hip?: number; back?: number; /** The hips sideways, if not over that shoe. */ mid?: number }
const CLIMB = { Left: .33, Right: 1.13, long: 1.67 };
const climbing = (F: Fig, t: number) => { const u = ((t - CLIMB.Left) % CLIMB.long + CLIMB.long) % CLIMB.long + CLIMB.Left; const p = take(F, 'Climb', u), over = sm((u - 1.68) / .32); return over > 0 ? mix(p, take(F, 'Climb', u - CLIMB.long), over) : p; };
/** When each shoe of the filmed sprint comes down, and how fast the ground goes under it. */
const cycle = (F: Fig, clip: string) => { const L = F.clips.get(clip).len, N = 92, y: Record<Side, number[]> = { Left: [], Right: [] }, z: Record<Side, number[]> = { Left: [], Right: [] }; for (let i = 0; i < N; i++) { put(F, take(F, clip, i * L / N, true)); for (const s of SIDES) { const p = pos(F, s + 'Toes'); y[s].push(p.y); z[s].push(p.z - pos(F, 'Hips').z); } }
  const o: any = { long: L }; let v = 0; for (const s of SIDES) { const lo = Math.min(...y[s]), i = y[s].findIndex((h, k) => h < lo + .025 && y[s][(k + N - 1) % N] >= lo + .025); o[s] = i * L / N; o[s + 'Ahead'] = z[s][i]; let k = i; while (y[s][k % N] < lo + .03 && k < i + N) k++; o[s + 'Down'] = (k - i) * L / N; v += (z[s][i] - z[s][(k - 1) % N]) / ((k - 1 - i) * L / N) / 2; } o.v = v; put(F, take(F, clip, 0)); let h = 0; for (let i = 0; i < 20; i++) h += take(F, clip, i * L / 20, true).h.y / 20; o.high = h; return o; };
export const SPRINT = Object.fromEntries([A, S].map((F) => [F.who, cycle(F, 'Sprint')]));
const phase = (from: Side, u: number, C: { Left: number; Right: number; long: number }) => { const a = C[from], b = C[from === 'Left' ? 'Right' : 'Left'], d = ((b - a) % C.long + C.long) % C.long; return a + d * u; };
/** A smooth line through points that never overshoots. */
export function line(ts: number[], vs: number[]) { const n = ts.length, d = ts.slice(1).map((t, i) => (vs[i + 1] - vs[i]) / (t - ts[i])), m = vs.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return (t: number) => { if (t <= ts[0]) return vs[0] + m[0] * (t - ts[0]); if (t >= ts[n - 1]) return vs[n - 1]; let i = 0; while (t > ts[i + 1]) i++; const h = ts[i + 1] - ts[i], u = (t - ts[i]) / h; return vs[i] * (1 + 2 * u) * (1 - u) ** 2 + m[i] * h * u * (1 - u) ** 2 + vs[i + 1] * u * u * (3 - 2 * u) + m[i + 1] * h * u * u * (u - 1); }; }
export const HIP = .905;
/** The plans are Alex's: how much longer another one's legs are. */
export const TALL = Object.fromEntries([A, S].map((F) => { F.reset(); F.root.updateMatrixWorld(true); return [F.who, F.who === 'alex' || F.who === 'sebi' ? 1 : (pos(F, 'LeftUpperLeg').distanceTo(pos(F, 'LeftLowerLeg')) + pos(F, 'LeftLowerLeg').distanceTo(pos(F, 'LeftFoot')) + pos(F, 'LeftFoot').y) / .913]; })) as Record<string, number>;
export interface Plan { steps: Step[]; /** The film over it: another body from some moment on. */ body?: (g: number, p: P) => P; /** The floor's height in this shot. */ x?: number; hands?: (g: number) => void; /** No planned shoes from here on. */ until?: number; /** From then on (over so long) it is this filmed walk instead of the sprint. */ walk?: { clip: string; from: number; over: number } }
export function gait(F: Fig, plan: Plan) {
  const st = plan.steps, sp = SPRINT[F.who], ts = st.map((s) => s.t), lane = plan.x ?? 0, k = TALL[F.who], wk = plan.walk && cycle(F, plan.walk.clip);
  const back = (s: Step) => s.back ?? mixn(sp[s.foot + 'Ahead'], .3, s.w), z = line(ts, st.map((s) => s.z - back(s))), yaw = line(ts, st.map((s) => s.yaw ?? 0)), xs = line(ts, st.map((s) => s.mid ?? s.x ?? 0));
  const y = line(ts, st.map((s, i) => { const under = i ? st[i - 1].y : s.y - (st[1].y - s.y); return (s.w ? mixn(s.y, under, s.w) : s.y) + (s.hip !== undefined ? s.hip * k : mixn(sp.high, HIP * k, s.w)); }));
  const at = (g: number) => { let i = 0; while (i < st.length - 2 && g >= ts[i + 1]) i++; return { i, u: (g - ts[i]) / (ts[i + 1] - ts[i]) }; };
  /** The body as filmed, on its way. */
  const raw = (g: number): P => { const { i, u } = at(g), c = clamp(u, -1, 1), w = mixn(st[i].w, st[i + 1].w, sm(u)), slow = wk ? sm((g - plan.walk!.from) / plan.walk!.over) : 0, fast = take(F, 'Sprint', phase(st[i].foot, c, sp), true), run = slow > 0 ? mix(fast, take(F, plan.walk!.clip, phase(st[i].foot, c, wk), true), slow) : fast, high = slow > 0 ? mixn(sp.high, wk.high, slow) : sp.high; let p = run;
    if (w > 0) { const up = climbing(F, phase(st[i].foot, c, CLIMB)); p = mix(mix(run, up, w), run, 1 - w * .35, /Spine|Chest|Neck|Head|Shoulder|Arm|Hand/); }
    const bob = (run.h.y - high) * (1 - w); p = { q: p.q, h: V(xs(g) + lane + p.h.x * .6, y(g) + bob, z(g)) }; const turn = yaw(g); if (turn) p = spun(p, Y, turn); return plan.body ? plan.body(g, p) : p; };
  const has = new Map<number, Record<Side, { ball: THREE.Vector3; pitch: number }>>(), film = (g: number) => { const k = Math.round(g * 1e4); let r = has.get(k); if (!r) { put(F, raw(g)); r = Object.fromEntries(SIDES.map((s) => [s, { ball: pos(F, s + 'Toes'), pitch: pitchOf(F, s, yaw(g)) }])) as any; has.set(k, r!); } return r!; };
  const off = (n: number) => { const s = st[n]; if (s.off !== undefined) return s.off; const next = st[n + 1]; return next ? mixn(s.t + Math.min(sp[s.foot + 'Down'], (next.t - s.t) * .8), next.t + .015, s.w) : 99; };
  const where = (s: Step, side: Side) => V(lane + (s.x ?? 0) + SHOES[F.who][side].x * .72, s.y + SHOES[F.who][side].high, s.z);
  const lifts = new Map<number, [number, number][]>();
  /** The shoe in the air from step `a` to `b`: as filmed, led from the one place to the other, and over the edges. */
  const fly = (side: Side, a: number, b: number, g: number, lift = true) => { const t0 = off(a), t1 = st[b].t, u = clamp((g - t0) / (t1 - t0)), f = film(g)[side], p0 = where(st[a], side), p1 = where(st[b], side), d0 = p0.clone().sub(film(t0)[side].ball), d1 = p1.clone().sub(film(t1)[side].ball); if (st[b].low) return { ball: p0.lerp(p1, sm(u)).setY(mixn(st[a].y, st[b].y, sm(u)) + SHOES[F.who][side].high + .075 * Math.sin(Math.PI * u) ** 1.5), pitch: Math.max(.36 * Math.sin(Math.PI * u ** .75), st[a].low ? 0 : clamp(film(t0)[side].pitch, 0, 1.1) * (1 - sm(u / .6))) }; const ball = f.ball.clone().add(d0.lerp(d1, sm(u)));
    if (lift) { const key = a * 2 + (side === 'Left' ? 0 : 1); let need = lifts.get(key);
      // Only where the film would go through an edge, and softly on both sides of it.
      if (!need) { need = []; for (let k = 1; k < 24; k++) { const v = k / 24, q = fly(side, a, b, t0 + (t1 - t0) * v, false), sole = SHOES[F.who][side].high; let d = 0; for (const [dz, dy] of [[SHOES[F.who][side].tip + .02, -.02], [0, 0], [-.05, 0]]) d = Math.max(d, ground(q.ball.z + dz) + sole + .02 - q.ball.y - dy); if (d > 0) need.push([v, 1.15 * Math.min(d, .3)]); } lifts.set(key, need); }
      let up = 0; for (const [v, d] of need) up = Math.max(up, d * Math.exp(-(((u - v) / .28) ** 2))); ball.y += up * Math.sin(Math.PI * u) ** .5; }
    return { ball, pitch: f.pitch }; };
  const own = (side: Side, g: number) => { let a = -1, b = -1; st.forEach((s, i) => { if (s.foot === side) { if (s.t <= g) a = i; else if (b < 0) b = i; } }); return { a, b }; };
  /** A pose, with its shoes where they belong. */
  const pose = (g: number) => { const p = raw(g); const feet = Object.fromEntries(SIDES.map((side) => { const { a, b } = own(side, g); if (a < 0) { const f = film(g)[side]; const d = b < 0 ? V() : where(st[b], side).sub(film(st[b].t)[side].ball); return [side, { ball: f.ball.clone().add(d.multiplyScalar(b < 0 ? 0 : 1 - clamp((st[b].t - g) / .5))), pitch: f.pitch, down: 0 }]; }
      if (g < off(a) || b < 0) return [side, { ball: where(st[a], side), pitch: st[a].low || st[b]?.low ? (st[a].low ? 0 : clamp(film(g)[side].pitch, 0, 1.1) * (1 - sm((g - st[a].t) / .2))) : clamp(film(g)[side].pitch, 0, 1.1), down: 1, yaw: st[a].yaw }]; const f = fly(side, a, b, g); return [side, { ...f, down: 0, yaw: mixn(st[a].yaw ?? 0, st[b].yaw ?? 0, clamp((g - off(a)) / (st[b].t - off(a)))) }]; })) as any;
    put(F, p); const out: any = {};
    for (const side of SIDES) { const { ball, down, yaw: way = 0 } = feet[side]; let { pitch } = feet[side]; const shoe = SHOES[F.who][side], spin = Q().setFromAxisAngle(Y, way), long = pos(F, side + 'UpperLeg').distanceTo(pos(F, side + 'LowerLeg')) + pos(F, side + 'LowerLeg').distanceTo(pos(F, side + 'Foot')), hip = pos(F, side + 'UpperLeg');
      const { a, b } = own(side, g), t0 = a >= 0 ? off(a) : 0, u = down || a < 0 || b < 0 ? 0 : clamp((g - t0) / (st[b].t - t0));
      const ankle = (by: number) => ball.clone().add(shoe.ankle.clone().applyQuaternion(Q().setFromAxisAngle(X, by)).applyQuaternion(spin));
      if (!down && a >= 0) { pitch = mixn(pitch, Math.max(pitch, tight.get(a) ?? pitch), 1 - sm(u / (st[b]?.low ? .75 : .35))); pitch = mixn(pitch, clamp(pitch, 0, 1.1), sm((u - .7) / .3)); }
      // Too far for the leg: the heel comes up.
      for (let k = 0; k < 40 && hip.distanceTo(ankle(pitch)) > long * .985 && pitch < 1.25; k++) pitch += .03; if (down) tight.set(a, pitch);
      const gap = reach(F, leg(side), ankle(pitch), 1, kneeTo(side, ankle(pitch).sub(hip).normalize(), spin), 1);
      const set = (bone: string, world: THREE.Quaternion) => { const o = F.bones[bone]; o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(world)); o.updateWorldMatrix(false, true); };
      set(side + 'Foot', spin.clone().multiply(Q().setFromAxisAngle(X, pitch)).multiply(shoe.flat)); set(side + 'Toes', spin.clone().multiply(Q().setFromAxisAngle(X, down ? 0 : pitch * .75 * sm(u / .2) * (1 - sm((u - .8) / .2)))).multiply(shoe.toes)); out[side] = { ball, down, pitch, gap }; }
    plan.hands?.(g); F.root.updateMatrixWorld(true); return out; };
  const tight = new Map<number, number>();
  return { pose, raw, z, y, turn: yaw }; }
