// M-167: the player's side of chase 9 as clips (30 a second), and the tall man's joints. Filmed pieces joined; nothing is posed by hand.
// Model space, looking along +z (to the front door). The way through the hall is taken off the hips into `way`, so that the body stands where the
// snapshot's clock has it (shared/roachman/stage.ts). Run: node --disable-warning=ExperimentalWarning tools/moves/roachman/scene.ts [sheet]
import { figure, draw, sheet, type Fig } from './figure.ts'; import * as THREE from 'three'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { write } from './write.mjs'; import { closer } from './closer.ts';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }, FPS = 30;
type P = { q: Record<string, THREE.Quaternion>; h: THREE.Vector3 };
const pos = (F: Fig, b: string) => F.bones[b].getWorldPosition(V());
const S = await figure('sebi');
/** All of it for one player: their clips into moves/, and what joints.json has of them. */
async function player(who: string) {
const A = await figure(who); console.log('--', who);
const NAMES = Object.keys(A.rest).filter((b) => /^(Hips|Spine|Chest|UpperChest|Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes))$/.test(b));
/** At the push-off the film loses a foot for some frames (it spins round): from the last good frame to the next one instead. */
const FEET: Record<string, Map<string, THREE.Quaternion[]>> = {};
for (const clip of ['Stop', 'Back', 'Down']) { FEET[clip] = new Map(); for (const b of ['LeftFoot', 'RightFoot', 'LeftToes', 'RightToes']) { const n = Math.floor(A.clips.get(clip).len * FPS), q: THREE.Quaternion[] = []; for (let i = 0; i <= n; i++) { A.reset(); A.play(clip, i / FPS); q.push(A.bones[b].quaternion.clone()); }
  const home = A.rest[b].q, bad = q.map((x, i) => x.angleTo(home) > 1.05 || !!i && x.angleTo(q[i - 1]) > .7), wide = bad.map((_, i) => bad.slice(Math.max(0, i - 1), i + 2).some(Boolean));
  for (let i = 0; i <= n; i++) if (wide[i]) { let a = i, z = i; while (a >= 0 && wide[a]) a--; while (z <= n && wide[z]) z++; q[i] = a < 0 ? z > n ? home.clone() : q[z].clone() : z > n ? q[a].clone() : q[a].clone().slerp(q[z], (i - a) / (z - a)); } FEET[clip].set(b, q); } }
/** Its line through the hall is a little off his front. */
const SPIN: Record<string, number> = { Stop: -.15, Back: .36 };
const nearer = who === 'marica' ? closer(A) : undefined;
const take = (clip: string, t: number, loop = false): P => { A.reset(); A.play(clip, t, 1, undefined, loop); if (clip === 'Brush') nearer?.();
  for (const [b, q] of FEET[clip] ?? []) { const x = Math.max(0, Math.min(q.length - 1.001, t * FPS)), i = Math.floor(x); A.bones[b].quaternion.copy(q[i]).slerp(q[Math.min(q.length - 1, i + 1)], x - i); }
  if (SPIN[clip]) { const y = new THREE.Quaternion().setFromAxisAngle(V(0, 1), SPIN[clip]); A.bones.Hips.quaternion.premultiply(y); A.bones.Hips.position.applyQuaternion(y); } return { q: Object.fromEntries(NAMES.map((b) => [b, A.bones[b].quaternion.clone()])), h: A.bones.Hips.position.clone() }; };
const put = (p: P) => { A.reset(); for (const b in p.q) A.bones[b].quaternion.copy(p.q[b]); A.bones.Hips.position.copy(p.h); A.root.updateMatrixWorld(true); };
const long = (clip: string) => A.clips.get(clip).len;
/** How fast a clip on the spot runs over the ground: the foot that is down goes back as fast. */
const speed = (clip: string) => { const L = long(clip), all: { y: number; v: number }[] = []; for (let i = 0; i < 60; i++) for (const s of ['Left', 'Right']) { put(take(clip, i * L / 60, true)); const a = pos(A, s + 'Toes'); put(take(clip, i * L / 60 + .01, true)); all.push({ y: a.y, v: (a.z - pos(A, s + 'Toes').z) / .01 }); } const low = Math.min(...all.map((x) => x.y)), v = all.filter((x) => x.y < low + .02).map((x) => x.v).sort((x, y) => x - y); return v[v.length >> 1]; };
const RUN = speed('Sprint'), LOOP = long('Sprint'), JOG = speed('Run'); console.log('sprint', RUN.toFixed(2), 'run', JOG.toFixed(2), 'm/s', LOOP.toFixed(3), 's');
const UPPER = /Chest|Shoulder|Arm|Hand|Neck|Head/;
/** One piece: from `at` on (seconds of the part), the clip from `from`, `rate` times as fast, over the last one in `fade`. `arms`: another clip's upper body over it. */
interface Piece { at: number; clip: string; from: number; rate?: number; /** Off a stand: this many seconds until it goes at its rate. */ gets?: number; fade?: number; arms?: { clip: string; from: number; rate?: number; in: number; out?: number; only?: RegExp }[] }
const isRun = (clip: string) => clip === 'Sprint' || clip === 'Run', FIRST = .1;
function pose(k: Piece, t: number): P { const s = t - k.at, g = k.gets ?? 0, u = (k.rate ?? 1) * (g && s < g ? FIRST * s + (1 - FIRST) * s * s / 2 / g : s - (1 - FIRST) * g / 2), p = take(k.clip, k.from + u, isRun(k.clip));
  if (isRun(k.clip)) p.h.z += (k.clip === 'Run' ? JOG : RUN) * u;
  for (const a of k.arms ?? []) { const w = sm((t - a.in) / .2) * (a.out === undefined ? 1 : 1 - sm((t - a.out) / .25)); if (w <= 0) continue; const o = take(a.clip, a.from + (t - a.in) * (a.rate ?? 1)); for (const b of NAMES) if ((a.only ?? UPPER).test(b)) p.q[b].slerp(o.q[b], w); }
  return p; }
/** The phase of the run whose legs are nearest to that pose, with both going the same way. */
function phase(clip: string, t: number, run = 'Sprint') { const LOOP = long(run); const legs = (c: string, t: number, loop: boolean) => { put({ ...take(c, t, loop) }); const h = pos(A, 'Hips'); return ['LeftFoot', 'RightFoot', 'LeftLowerLeg', 'RightLowerLeg'].flatMap((b) => pos(A, b).sub(h).toArray()); }; const x = legs(clip, t, false), y = legs(clip, t + .05, false); let best = 0, least = 1e9;
  for (let i = 0; i < 48; i++) { const s = i * LOOP / 48, a = legs(run, s, true), b = legs(run, s + .05, true), d = a.reduce((sum, v, k) => sum + (v - x[k]) ** 2 + (b[k] - y[k]) ** 2, 0); if (d < least) { least = d; best = s; } } return best; }
/** A part's poses: the pieces one after the other, each set down where the last one was in the middle of the fade. */
function part(pieces: Piece[], end: number, start = V(), even = false) {
  const off: THREE.Vector3[] = [];
  pieces.forEach((k, i) => { const m = k.at + (k.fade ?? .2) / 2, mine = pose(k, i ? m : k.at).h; off.push(i ? pose(pieces[i - 1], m).h.add(off[i - 1]).sub(mine).setY(0) : start.clone().sub(mine).setY(0)); });
  const out: P[] = []; for (let f = 0; f <= Math.round(end * FPS); f++) { const t = f / FPS; let p: P | undefined;
    pieces.forEach((k, i) => { if (t < k.at) return; const n = pose(k, t); n.h.add(off[i]); const w = i ? sm((t - k.at) / (k.fade ?? .2)) : 1; if (!p || w >= 1) p = n; else { for (const b of NAMES) p.q[b].slerp(n.q[b], w); p.h.lerp(n.h, w); } });
    out.push(p!); }
  // `even`: over the ground by the pieces' speeds faded into each other, not their places: no lurch from a step back into a run.
  if (even) { const gone = start.clone(); out.forEach((p, f) => { if (f) { const t = f / FPS, v = V(); pieces.forEach((k, i) => { if (t < k.at) return; v.lerp(pose(k, t).h.sub(pose(k, t - 1 / FPS).h), i ? sm((t - k.at) / (k.fade ?? .2)) : 1); }); gone.add(v.setY(0)); } p.h.x = gone.x; p.h.z = gone.z; }); }
  return out; }
const STANDS = .65, X = 7.98, PACE = .8, CHOICE = 6.199, ENDS_AT = 9.407;
const stop = phase('Stop', .42), go = (clip: string, t: number) => phase(clip, t, 'Run'), JOGS = 4.2 / JOG;
const MEET = 3.8, RUNS = .6, HALT = RUNS;
const meet = part([{ at: 0, clip: 'Sprint', rate: PACE, from: ((stop - RUNS * PACE - .05) % LOOP + LOOP) % LOOP }, { at: HALT, clip: 'Stop', from: .36, fade: .12 }, { at: HALT + 1.35, clip: 'Back', from: .6, rate: .9, fade: .4 }], MEET, V(X, 0, 1.4));
// Whoever has longer legs begins farther back: all of them stand at the same place for the choice.
const FROM = 3.3, back = CHOICE - meet[Math.round(FROM * FPS)].h.z; for (const p of meet) p.h.z += back;
const from = meet[Math.round(FROM * FPS)].h;
// Both ways begin out of the steps backward.
const tail = (t: number): Piece => ({ at: 0, clip: 'Back', from: .6 + (FROM - HALT - 1.35) * .9, rate: .9, ...t ? {} : {} });
// Off a stand nobody is at full speed at once: a good half second for it, and at most 4.4 m/s.
const ENDS = { light: 2.75, through: 2.35 };
const light = part([{ ...tail(0), arms: [{ clip: 'Fend', from: 2.55, in: 0, only: /Right(Shoulder|UpperArm|LowerArm|Hand)/ }] }, { at: .48, clip: 'Run', rate: JOGS, gets: .6, from: go('Back', 2.5), fade: .3, arms: [{ clip: 'Fend', from: 2.97, in: .42, out: .8, only: /Right(Shoulder|UpperArm|LowerArm|Hand)/ }] }, { at: 1.04, clip: 'Stop', from: .3, fade: .16 }], ENDS.light, V(from.x, 0, from.z), true);
const through = part([tail(0), { at: .05, clip: 'Run', rate: JOGS, gets: .6, from: go('Back', 2.2), fade: .3, arms: [{ clip: 'Scare', from: 3, in: .12, out: 1 }] }, { at: .62, clip: 'Stop', from: .36, fade: .16, arms: [{ clip: 'Scare', from: 3.4, in: .22, out: 1.0 }] }], ENDS.through, V(from.x, 0, from.z), true);
const at = (list: P[]) => list.at(-1)!.h; console.log('meet ends', meet.at(-1)!.h.toArray().map((v) => v.toFixed(2)).join(), 'choice', from.toArray().map((v) => v.toFixed(2)).join(), 'light', at(light).toArray().map((v) => v.toFixed(2)).join(), 'through', at(through).toArray().map((v) => v.toFixed(2)).join());
const WIPES = who === 'marica' ? 6.3 : 6;
const out = part([{ at: 0, clip: 'Brush', from: WIPES }, { at: .05, clip: 'Run', rate: JOGS, gets: .55, from: 0, fade: .3 }], 1.2, V(), true);
// They stand and go on brushing until he has come down over them; only then do their knees give.
const down = part([{ at: 0, clip: 'Brush', from: WIPES }, { at: STANDS, clip: 'Down', from: .35, rate: 1.15, fade: .35 }], 3 + STANDS, V());
/** Marica's open jacket tears where the others reach across to their upper arm. He has the end of that film only: the left hand along the right
 *  forearm, up and down, on and on. */
const rub: P[] = []; if (who === 'marica') for (let i = 0; i <= 4.9 * FPS; i++) { const t = i / FPS, [a, b] = [WIPES, 6.93], u = t % (2 * (b - a)); rub.push(take('Brush', u < b - a ? a + u : 2 * b - a - u)); }
const PARTS: [string, P[]][] = [['RoachMeet', meet], ['RoachLight', light], ['RoachThrough', through], ['RoachOut', out], ['RoachDown', down], ...rub.length ? [['RoachBrush', rub] as [string, P[]]] : []];
/** The film of the raised arm jumps once: even over a seventh of a second. */
{ const bones = ['RightShoulder', 'RightUpperArm', 'RightLowerArm', 'RightHand'], was = light.map((p) => bones.map((b) => p.q[b].clone())); light.forEach((p, i) => { const t = i / FPS, w = sm((t - .24) / .1) * (1 - sm((t - .66) / .1)); if (w > 0) bones.forEach((b, k) => { const q = was[i][k].clone(); for (let n = 1, d = -4; d <= 4; d++) if (d) q.slerp(was[Math.max(0, Math.min(was.length - 1, i + d))][k], 1 / ++n); p.q[b].slerp(q, w); }); }); }
/** The torch in the right hand: the game's closed fist, the wrist of the filmed hammer too while the arm is up with it; let go of once the camera has cut to the door. */
const FIST = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].flatMap((f) => ['Proximal', 'Intermediate', 'Distal'].map((b) => `Right${f}${b}`)); A.reset(); const loose = FIST.map((b) => A.bones[b].quaternion.clone()); A.play('Hammer', .3); const wrist = A.bones.RightHand.quaternion.clone(); A.play('HandFist_R', 99); const grip = FIST.map((b) => A.bones[b].quaternion.clone());
for (const [name, list] of [['', meet], ['light', light], ['through', through]] as const) list.forEach((p, i) => { const t = i / FPS, hold = name ? 1 - sm((t - 1.2) / .25) : 1; FIST.forEach((b, k) => { p.q[b] = loose[k].clone().slerp(grip[k], hold); }); if (name === 'light') p.q.RightHand.slerp(wrist, sm((t + .05) / .2) * (1 - sm((t - .8) / .25))); });
/** The floor under the lower shoe: a fade lifts or sinks both. */
const soles = A.parts.map((q) => Uint32Array.from(q.dom.flatMap((d: string, i: number) => /Foot|Toes/.test(d) ? [i] : [])));
for (const [name, list] of PARTS) { const lows = list.map((p) => { put(p); A.settle(); A.skin(soles); let low = 9; A.parts.forEach((q, k) => { for (const i of soles[k]) low = Math.min(low, q.out[i * 3 + 1]); }); return low; });
  if (name !== 'RoachDown') list.forEach((p, i) => { const near = lows.slice(Math.max(0, i - 2), i + 3); const low = near.reduce((a, b) => a + b) / near.length; if (low < 0 || !/Sprint/.test('')) p.h.y -= Math.min(low, .02); });
  // Going down, only up out of the floor.
  else { const need = lows.map((_, i) => Math.max(0, ...lows.slice(Math.max(0, i - 3), i + 4).map((l) => -l))); list.forEach((p, i) => { const near = need.slice(Math.max(0, i - 3), i + 4); p.h.y += near.reduce((a, b) => a + b) / near.length; }); }
  let jump = 0, where = ''; list.forEach((p, i) => { if (i) for (const b of NAMES) { const d = 2 * Math.acos(Math.min(1, Math.abs(p.q[b].dot(list[i - 1].q[b])))) * 57.3; if (d > jump) { jump = d; where = `${b} ${(i / FPS).toFixed(2)}`; } } }); console.log(name, list.length, 'lowest', Math.min(...lows).toFixed(3), 'most in a frame', jump.toFixed(0) + '°', where); }
// Both ways end as far from the door, for the camera there (their steps made longer or shorter for it by up to 12 %).
for (const list of [light, through]) { const from = list[0].h.z, k = (ENDS_AT - from) / (list.at(-1)!.h.z - from); console.log('stretched', k.toFixed(3)); for (const p of list) p.h.z = from + (p.h.z - from) * k; }
/** The filmed squat folds these bodies' knees too far, shin into thigh: from KNEE on ever less of it, the sole as it was. Then up out of the floor again. */
const world = (b: string) => A.bones[b].getWorldQuaternion(new THREE.Quaternion()), turn = (b: string, by: THREE.Quaternion) => { const up = A.bones[b].parent!.getWorldQuaternion(new THREE.Quaternion()); A.bones[b].quaternion.copy(up.clone().invert().multiply(by).multiply(up).multiply(A.bones[b].quaternion)); A.root.updateMatrixWorld(true); };
const KNEE = 125, MOST = 146, angle = (a: string, b: string, c: string) => 180 - pos(A, a).sub(pos(A, b)).angleTo(pos(A, c).sub(pos(A, b))) * 57.2958;
const keep = (p: P, bones: string[]) => { for (const b of bones) p.q[b].copy(A.bones[b].quaternion); };
for (const p of down) for (const s of ['Left', 'Right']) { put(p); const [hip, knee, foot] = ['UpperLeg', 'LowerLeg', 'Foot'].map((b) => s + b), a = angle(hip, knee, foot); if (a <= KNEE) continue;
  const room = MOST - KNEE, want = KNEE + room * (1 - Math.exp((KNEE - a) / room)), sole = world(foot), k = pos(A, knee), axis = pos(A, foot).sub(k).cross(pos(A, hip).sub(k)).normalize();
  turn(knee, new THREE.Quaternion().setFromAxisAngle(axis, (want - a) / 57.2958)); turn(foot, sole.multiply(world(foot).invert())); keep(p, [knee, foot]); }
const lowest = (list: Uint32Array[]) => { A.settle(); A.skin(list); let low = 9; A.parts.forEach((q, k) => { for (const i of list[k]) low = Math.min(low, q.out[i * 3 + 1]); }); return low; }, eased = (list: number[], by: number) => { const most = list.map((_, i) => Math.max(...list.slice(Math.max(0, i - by), i + by + 1))); return most.map((_, i) => { const near = most.slice(Math.max(0, i - by), i + by + 1); return near.reduce((a, b) => a + b) / near.length; }); };
{ const need = eased(down.map((p) => { put(p); return Math.max(0, -lowest(soles)); }), 3); down.forEach((p, i) => { p.h.y += need[i]; }); }
/** The hands on the floor, not in it: the arm bends at the elbow as it is, only so much shorter. */
for (const s of ['Left', 'Right']) { const mine = A.parts.map((q) => Uint32Array.from(q.dom.flatMap((d: string, i: number) => d.startsWith(s) && /Hand|Thumb|Index|Middle|Ring|Little/.test(d) ? [i] : []))), need = eased(down.map((p) => { put(p); return Math.max(0, .004 - lowest(mine)); }), 3); console.log(s, 'hand up', Math.max(...need).toFixed(3));
  down.forEach((p, i) => { if (need[i] < .001) return; put(p); const [a, b, c] = ['UpperArm', 'LowerArm', 'Hand'].map((n) => s + n), hand = world(c), S = pos(A, a), E = pos(A, b), H = pos(A, c), T = H.clone().setY(H.y + need[i]), u = E.distanceTo(S), l = H.distanceTo(E), far = Math.min(T.distanceTo(S), (u + l) * .995);
    const bend = (d: number) => Math.acos(Math.max(-1, Math.min(1, (u * u + l * l - d * d) / (2 * u * l)))), axis = S.clone().sub(E).cross(H.clone().sub(E)).normalize();
    turn(b, new THREE.Quaternion().setFromAxisAngle(axis, bend(far) - bend(H.distanceTo(S)))); turn(a, new THREE.Quaternion().setFromUnitVectors(pos(A, c).sub(S).normalize(), T.sub(S).normalize())); turn(c, hand.multiply(world(c).invert())); keep(p, [a, b, c]); });
  put(down[0]); console.log(s, 'hand lowest after', Math.min(...down.map((p) => { put(p); return lowest(mine); })).toFixed(3)); }
for (const [name, list] of PARTS) if (/Light|Through|Out/.test(name)) { const v = list.slice(1).map((p, i) => (p.h.z - list[i].h.z) * FPS), down: string[] = []; for (const s of ['Left', 'Right']) { const y = list.map((p) => { put({ q: p.q, h: V(0, p.h.y, 0) }); return Math.min(pos(A, s + 'Foot').y - .07, pos(A, s + 'Toes').y); }); y.forEach((h, i) => { if (i && h < .035 && y[i - 1] >= .035) down.push((i / FPS).toFixed(2)); }); }
  console.log(name, 'm/s', v.filter((_, i) => i % 3 === 0).map((x) => x.toFixed(1)).join(' '), 'most', Math.max(...v).toFixed(1), '| z', list.filter((_, i) => i % 3 === 0).map((p) => p.h.z.toFixed(1)).join(' '), '| feet down', down.sort().join(' ')); }
const way = Object.fromEntries(PARTS.filter(([name]) => name !== 'RoachBrush').map(([name, list]) => [name, list.flatMap((p) => [+p.h.x.toFixed(3), +p.h.z.toFixed(3)])]));
mkdirSync('shared/roachman/moves', { recursive: true });
await write(`shared/roachman/moves/${who}.glb`, PARTS.map(([name, list]) => [name, { hips: list.map((p) => [0, p.h.y, 0]), q: Object.fromEntries(Object.keys(list[0].q).map((b) => [b, list.map((p) => p.q[b].toArray())])) }]));
const lies = down.filter((_, i) => i % 2 === 0).map((p) => { put({ q: p.q, h: V(0, p.h.y, 0) }); return points(A); });
// The skull with its hair as an egg: its middle, and its half sides across, up and to the front, each frame (going down, they lie all over it).
const skull = down.filter((_, i) => i % 2 === 0).map((p) => { put({ q: p.q, h: V(0, p.h.y, 0) }); A.settle(); A.skin(); const m = A.bones.Head.matrixWorld.clone(), inv = m.clone().invert(), box = new THREE.Box3(), v = V(); A.parts.forEach((q) => q.dom.forEach((d: string, i: number) => { if (d === 'Head') box.expandByPoint(v.fromArray(q.out, i * 3).applyMatrix4(inv)); })); const c = box.getCenter(V()), s = box.getSize(V()).multiplyScalar(.5);
  return [c.clone().applyMatrix4(m), ...[V(s.x), V(0, s.y), V(0, 0, s.z)].map((a) => a.applyMatrix4(new THREE.Matrix4().extractRotation(m)))].flatMap((a) => a.toArray().map((x) => Math.round(x * 1000))); }); console.log('skull', skull[0].join());
for (const [name, list] of PARTS) { const every = Math.max(1, Math.floor(list.length / 12)), pics: Uint8Array[] = []; for (let i = 0; i < list.length && pics.length < 12; i += every) { put({ q: list[i].q, h: V(0, list[i].h.y, 0) }); A.settle(); A.skin(); pics.push(draw(A, 210, 260, V(3.4, 1.2, 1.2), V(0, .85, 0), 32)); } sheet(`logs/m167/out/c-${who}-${name}.jpg`, pics, 210, 260, 12); }
return { way, down: lies, skull };
}
// The tall man: joints only, millimetres, from where he stands at the start. And the player's, going down, for what covers them.
const JOINTS = ['Hips', 'Spine', 'UpperChest', 'Neck', 'Head', ...['Left', 'Right'].flatMap((s) => ['UpperArm', 'LowerArm', 'Hand', 'MiddleDistal', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((b) => s + b))];
const EVERY = 15, points = (F: Fig) => JOINTS.flatMap((b) => pos(F, b).toArray().map((v) => Math.round(v * 1000)));
const zombie: number[][] = []; { const L = S.clips.get('Zombie').len; let o: THREE.Vector3 | undefined; for (let i = 0; i / EVERY <= L; i++) { S.reset(); S.play('Zombie', i / EVERY); S.root.updateMatrixWorld(true); o ??= pos(S, 'Hips').setY(0); zombie.push(points(S).map((v, k) => Math.round(v - o!.getComponent(k % 3) * 1000))); } }
const JOINTS_FILE = 'shared/roachman/joints.json', of: Record<string, Awaited<ReturnType<typeof player>>> = (process.env.WHO ? JSON.parse(readFileSync(JOINTS_FILE, 'utf8')).of : undefined) ?? {};
for (const who of (process.env.WHO ?? 'alex rada marica klax').split(' ')) of[who] = await player(who);
writeFileSync(JOINTS_FILE, JSON.stringify({ joints: JOINTS, fps: EVERY, zombie, of }));
console.log('joints.json', JSON.stringify({ zombie, of }).length >> 10, 'KB; tall one', Math.max(...zombie[0].filter((_, i) => i % 3 === 1)));
