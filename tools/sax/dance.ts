// M-126: Sebi's two dances made fit for him. The footage (a dancer read with a pose model) keeps its steps, its beat and its raised arms; repaired is
// what such a reading cannot know: which way an elbow folds, how high a hop really is, and that hands near the hips lie ON the hips.
//   node tools/sax/dance.ts DANCES.glb OUT.json     → {fps, clips: {name: {times, bones: {bone: [x, y, z, w, ...]}, hips}}}, for tools/sax/pack.mjs
import * as T from 'three';
import { readFileSync, writeFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { load } from '../../tests/model-file.ts';
import { relaxHands } from '../../shared/characters/moves.ts';
import { AHI, ALO, ASC, FN, FSC, limbs, rot, S, SIDES, solve, v3, type N, type Side } from './arms.ts';

const [src, out] = process.argv.slice(2), FPS = 30, D = Math.PI / 180, repo = (p: string) => new URL('../../' + p, import.meta.url).href;
const bytes = readFileSync(src), dances = (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')).animations;
const { scene } = await load(repo('shared/sebi/tv/sebi.glb')), moves = (await load(repo('shared/sebi/moves.glb'))).animations;
scene.updateMatrixWorld(true);
const bones: Record<string, T.Object3D> = {}, meshes: T.SkinnedMesh[] = []; scene.traverse((o) => { if ((o as T.Bone).isBone) bones[o.name] = o; if ((o as T.SkinnedMesh).isSkinnedMesh) meshes.push(o as T.SkinnedMesh); });
const { R, RQ, L, Ri, at0, palm, local, fingers, handOf, ARM, arm, chain, strain } = limbs(bones, true);
/** Metres in the game to the model's own. */
const box = new T.Box3().setFromObject(scene), M = (box.max.y - box.min.y) / 1.8;
const smooth = (x: N, s: number, loop = false) => x.map((_, i) => { let a = 0, w = 0; for (let j = -Math.ceil(3 * s); j <= 3 * s; j++) { const k = loop ? (i + j + x.length) % x.length : Math.min(x.length - 1, Math.max(0, i + j)), g = Math.exp(-j * j / 2 / s / s); a += x[k] * g; w += g; } return a / w; });

// ── Skin: soles, and the trunk the hands lie on ────────────────────────────────────────────────────────────────────
type P = { m: T.SkinnedMesh; i: number }; const at = ({ m, i }: P) => m.getVertexPosition(i, v3(0, 0, 0)).applyMatrix4(m.matrixWorld);
const soles: Record<Side, P[]> = { Left: [], Right: [] }, trunk: { p: T.Vector3; n: T.Vector3; v: P }[] = [], PAD: Record<string, T.Vector3> = {}, distal: Record<string, T.Vector3[]> = {}, skins: Record<string, T.Vector3[]> = {};
for (const m of meshes) {
  const { skinIndex: si, skinWeight: sw, normal } = m.geometry.attributes, turn = new T.Matrix3().getNormalMatrix(m.matrixWorld); m.skeleton.update();
  for (let i = 0; i < si.count; i++) {
    let w = 0, b = ''; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w) { w = sw.getComponent(i, k); b = m.skeleton.bones[si.getComponent(i, k)].name; }
    const p = at({ m, i }), foot = /^(Left|Right)(Foot|Toes)$/.exec(b);
    if (foot && p.y < box.min.y + .04 * M) soles[foot[1] as Side].push({ m, i });
    if (/^(Hips|Spine|Chest|UpperChest|LeftUpperLeg|RightUpperLeg)$/.test(b) && Math.abs(p.x) < .27 * M) trunk.push({ p, n: v3(normal.getX(i), normal.getY(i), normal.getZ(i)).applyMatrix3(turn).normalize(), v: { m, i } });
    if (/Distal$/.test(b)) (distal[b] ??= []).push(p);
    if (/^(Left|Right)(Hand|(Thumb|Index|Middle|Ring|Little)(Proximal|Intermediate|Distal))$/.test(b)) (skins[b] ??= []).push(p);
  }
}
for (const [n, own] of Object.entries(distal)) { const o = at0(n), d = o.clone().sub(at0(n.replace('Distal', 'Intermediate'))).normalize(), long = Math.max(...own.map((p) => p.clone().sub(o).dot(d))), c = o.clone().addScaledVector(d, long * .6), near = own.filter((p) => Math.abs(p.clone().sub(c).dot(d)) < .006 * M); PAD[n] = v3(c.x, Math.min(...near.map((p) => p.y)), c.z); }
/** Metres off the clothes at rest; under 0 inside them. The skin sorted into boxes of 5 cm: this is asked for a million times. */
const CELL = .05 * M, key = (x: number, y: number, z: number) => (x + 64) * 65536 + (y + 64) * 256 + z + 64, cells = new Map<number, typeof trunk>(), cell = (v: number) => Math.floor(v / CELL);
for (const t of trunk) { const k = key(cell(t.p.x), cell(t.p.y), cell(t.p.z)); if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(t); }
const off = (p: T.Vector3) => {
  const x = cell(p.x), y = cell(p.y), z = cell(p.z), best: typeof trunk = [], ds: N = [];
  for (let ring = 1; ring < 12; ring++) {
    best.length = ds.length = 0;
    for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) for (let c = -ring; c <= ring; c++) for (const t of cells.get(key(x + a, y + b, z + c)) ?? []) {
      const d = t.p.distanceToSquared(p); if (ds.length === 5 && d >= ds[4]) continue;
      let i = Math.min(ds.length, 4); while (i && ds[i - 1] > d) { ds[i] = ds[i - 1]; best[i] = best[i - 1]; i--; } ds[i] = d; best[i] = t;
    }
    // Nothing outside the boxes looked through can be nearer than this.
    if (ds.length === 5 && ds[4] <= (ring * CELL) ** 2) break;
  }
  let a = 0, w = 0; best.forEach((t, i) => { const k = 1 / (ds[i] + 1e-6 * M * M); a += k * ((p.x - t.p.x) * t.n.x + (p.y - t.p.y) * t.n.y + (p.z - t.p.z) * t.n.z); w += k; });
  return w ? a / w / M : 1;
};

// ── A hand on the hip ──────────────────────────────────────────────────────────────────────────────────────────────
/** Above the hip bone, on the side: the fingers to the front and a little down, the thumb behind, the elbow out. */
const HIP = { y: .1, down: -.65 };
/** Lying on a shirt no finger is bent far; they lie side by side, the thumb along the first of them. */
const LOW = [...Array(4).fill([0, -16, -10]).flat(), -45, -54, -36, -9], HIGH = [...Array(4).fill([48, 16, 40]).flat(), 45, 54, 45, 40], BESIDE = .024;
/** Metres between the pads and the shirt: a finger is thicker beside its pad, and this keeps all of it out. */
const LIES = .012;
const F0 = [...Array(4).fill([14, 0, 16]).flat(), 0, 0, 10, 10];
function rests(side: Side, other?: N) {
  const s = S[side], y = at0('Hips').y + HIP.y * M, ring = trunk.filter((t) => Math.abs(t.p.y - y) < .03 * M && t.p.x * s > 0), x = Math.max(...ring.map((t) => t.p.x * s)) * s, mid = ring.reduce((a, t) => a + t.p.z, 0) / ring.length;
  const goal = v3(x, y, mid + .02 * M), fwd = v3(-.25 * s, HIP.down, .9).normalize(), into = v3(-s, 0, 0), inv = RQ[side + 'Hand'].clone().invert(), U = R.UpperChest;
  const ahead = at0(side + 'MiddleProximal').sub(at0(side + 'Hand')).normalize().applyQuaternion(inv), under = palm[side].p.clone(), q = new T.Quaternion(), p0 = v3(0, 0, 0), p1 = v3(0, 0, 0);
  const res = (p: N) => {
    const o = chain(side, U, p), P = handOf(side, o[3], fingers(side, p.slice(10))), e: N = [];
    o[3].decompose(p0, q, p1); const f = ahead.clone().applyQuaternion(q), n = under.clone().applyQuaternion(q), pad = p0.clone().lerp(v3(0, 0, 0).setFromMatrixPosition(P[side + 'MiddleProximal']), .7).addScaledVector(n, .018 * M);
    e.push(...pad.clone().sub(goal).divideScalar(M).multiply(v3(20, 60, 60)).toArray(), ...f.sub(fwd).multiplyScalar(2).toArray(), ...n.sub(into).multiplyScalar(1.5).toArray(), 250 * (off(pad) - LIES));
    for (const name of [...FN, 'Thumb']) { const d = off(PAD[side + name + 'Distal'].clone().applyMatrix4(Ri[side + name + 'Distal']).applyMatrix4(P[side + name + 'Distal'])); e.push((name === 'Middle' || name === 'Thumb' ? 200 : 40) * (d - LIES), 600 * Math.max(0, LIES - .003 - d)); }
    for (const name in P) if (!name.endsWith('Distal')) e.push(300 * Math.max(0, .009 + LIES - off(p1.setFromMatrixPosition(P[name]))));
    const joint = (n: string) => v3(0, 0, 0).setFromMatrixPosition(P[side + n]), ray = (f: string, a = 'Proximal', b = 'Intermediate') => joint(f + b).sub(joint(f + a)).normalize(), first = ray('Index');
    for (let k = 1; k < 4; k++) e.push(...ray(FN[k]).sub(ray(FN[k - 1])).multiplyScalar(4).toArray());
    const thumb = joint('ThumbDistal').sub(joint('IndexProximal')), beside = thumb.clone().addScaledVector(first, -thumb.dot(first)).length() / M;
    e.push(...ray('Thumb', 'Intermediate', 'Distal').sub(first).multiplyScalar(3).toArray(), 120 * (beside - BESIDE));
    const E = v3(0, 0, 0).setFromMatrixPosition(o[2]), H = v3(0, 0, 0).setFromMatrixPosition(o[3]);
    for (const [c, need] of [[E, .1], [E.clone().lerp(H, .5), .06], [H, .03]] as const) e.push(40 * Math.max(0, need - off(c)));
    // The elbow out to the side and a little back.
    e.push(30 * Math.max(0, .34 - E.x * s / M), 6 * Math.max(0, E.z / M - .02), 30 * Math.max(0, -.18 - E.z / M));
    e.push(p[0] * .03, p[1] * .03, p[6] * .01, p[7] * .8, p[8] * 1.2, p[9] * 1.2, ...strain(side, o));
    for (let k = 0; k < 16; k++) e.push((p[10 + k] - F0[k]) / 30 * (k < 12 ? k % 3 === 1 ? .2 : .8 : .15)); for (let k = 1; k < 4; k++) e.push((p[10 + k * 3] - p[7 + k * 3]) / 30 * 5, (p[12 + k * 3] - p[9 + k * 3]) / 30 * 5);
    return e;
  };
  let best: { p: N; cost: number } | undefined;
  const starts = [[0, 90], [.6, 90], [-.6, 90], [1.2, 80], [-1.2, 80], [0, 60]].flatMap(([roll, bend]) => [.5, 1].map((lift) => [0, 0, roll, .5 * s, -lift * s, bend, 0, 0, 0, 0, ...F0] as N));
  // The other hand's way, in a mirror.
  if (other) starts.push(other.map((v, i) => [0, 1, 3, 4, 6, 8, 9, 11, 14, 17, 20].includes(i) ? -v : v));
  for (const start of starts) { const o = solve(res, start, [...ALO, ...LOW], [...AHI, ...HIGH], [...ASC, ...FSC], 60); if (!best || o.cost < best.cost) best = o; }
  const p = best!.p, o = chain(side, U, p), P = handOf(side, o[3], fingers(side, p.slice(10))), c = v3(0, 0, 0).setFromMatrixPosition(P[side + 'MiddleProximal']);
  console.log((performance.now() / 1e3).toFixed(0) + ' s', side, 'on the hip: cost', best!.cost.toFixed(1), 'off mm', [...FN, 'Thumb'].map((n) => (off(PAD[side + n + 'Distal'].clone().applyMatrix4(Ri[side + n + 'Distal']).applyMatrix4(P[side + n + 'Distal'])) * 1e3).toFixed(0)).join(' '), 'hand', (off(v3(0, 0, 0).setFromMatrixPosition(o[3])) * 1e3).toFixed(0), 'elbow', v3(0, 0, 0).setFromMatrixPosition(o[2]).divideScalar(M).toArray().map((v) => v.toFixed(2)).join(), 'bend', p[5].toFixed(0), 'wrist', p.slice(7, 10).map((v) => (v / D).toFixed(0)).join(), 'strain', strain(side, o).map((v) => v.toFixed(1)).join());
  // Every spot of the hand's skin, moved with its own bone: how deep the deepest of each finger is.
  console.log('  deepest mm', Object.entries(skins).filter(([b]) => b.startsWith(side)).map(([b, own]) => [b.slice(side.length), Math.min(...own.map((v) => off(v.clone().applyMatrix4(Ri[b]).applyMatrix4(P[b]))))] as const).filter(([, d]) => d < -.004).map(([b, d]) => `${b} ${(d * 1e3).toFixed(0)}`).join(', ') || 'none');
  // The patch of shirt under it: where that goes, the hand goes.
  const patch = trunk.map((t) => ({ t, d: t.p.distanceTo(c) })).sort((a, b) => a.d - b.d).slice(0, 24).map(({ t }) => t.v);
  return { p, hand: o[3], patch, elbow: v3(0, 0, 0).setFromMatrixPosition(o[2]) };
}
const right = rests('Right'), hold: Record<Side, ReturnType<typeof rests>> = { Left: rests('Left', right.p), Right: right };
const centre = (patch: P[]) => patch.reduce((a, p) => a.add(at(p)), v3(0, 0, 0)).divideScalar(patch.length), rest0 = Object.fromEntries(SIDES.map((side) => [side, centre(hold[side].patch)])) as Record<Side, T.Vector3>;
relaxHands(bones, moves);
const eased: Record<string, T.Quaternion> = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()]));

/** How a raised arm comes down, in frames: the middle of it after the hand has left the air, how far round it, how soft. */
const FALL = { at: 0, near: 5, far: 16, wide: 4 };

// ── The dances ─────────────────────────────────────────────────────────────────────────────────────────────────────
const clips: Record<string, unknown> = {};
for (const clip of dances) {
  const n = Math.round(clip.duration * FPS) + 1, times = Array.from({ length: n }, (_, i) => i / FPS), Q: Record<string, T.Quaternion[]> = {}; let hips: T.Vector3[] = [];
  for (const track of clip.tracks) {
    const [bone, what] = track.name.split('.'), it = (track as unknown as { createInterpolant(): { evaluate(t: number): N } }).createInterpolant(), read = times.map((t) => Array.from(it.evaluate(Math.min(t, clip.duration))));
    if (what === 'quaternion' && !/Twist2?$/.test(bone)) Q[bone] = read.map((v) => new T.Quaternion().fromArray(v).normalize());
    if (what === 'position' && bone === 'Hips') hips = read.map((v) => v3(v[0], v[1], v[2]));
  }
  // The pose model guessed which way the elbows fold, up to 85 degrees off their hinge: the upper arm is rolled about its own length until the
  // elbow folds as it can, the forearm turned back by the same. Elbow, hand and fingers stay where they were.
  for (const side of SIDES) {
    const s = S[side], up = Q[side + 'UpperArm'], low = Q[side + 'LowerArm'], axis = L[side + 'LowerArm'].p.clone().normalize(), hand = L[side + 'Hand'].p.clone().normalize();
    const roll = smooth(low.map((q) => { const v = hand.clone().applyQuaternion(q), bend = v.angleTo(axis) / D, az = Math.atan2(v.z * s, v.x * s) / D, k = T.MathUtils.smoothstep(bend, 15, 40); return (28 * Math.tanh(az / 28) - az) * k; }), 1.4);
    roll.forEach((deg, i) => { const q = new T.Quaternion().setFromAxisAngle(axis, deg * D); up[i].multiply(q); low[i].premultiply(q.invert()); });
  }
  const pose = (i: number) => { for (const b in bones) bones[b].quaternion.copy(Q[b]?.[i] ?? eased[b]); bones.Hips.position.copy(hips[i]); scene.updateMatrixWorld(true); for (const m of meshes) m.skeleton.update(); };

  // Hands: on the hip, or up in the air as filmed; nothing in between but the way there.
  const high = { Left: [], Right: [] } as Record<Side, N>;
  for (let i = 0; i < n; i++) { pose(i); for (const side of SIDES) high[side].push((v3(0, 0, 0).setFromMatrixPosition(bones[side + 'Hand'].matrixWorld).y - v3(0, 0, 0).setFromMatrixPosition(bones.Hips.matrixWorld).y) / M); }
  const on = Object.fromEntries(SIDES.map((side) => {
    const up = high[side].map((y) => y > .3), runs: [number, number][] = []; up.forEach((u, i) => { if (u) { if (runs.length && i - runs.at(-1)![1] < 14) runs.at(-1)![1] = i; else runs.push([i, i]); } });
    const free = Array(n).fill(0) as N; for (const [a, b] of runs) if (Math.max(...high[side].slice(a, b + 1)) > .4) for (let i = a; i <= b; i++) free[i] = 1;
    // .35 s from the hip up into the filmed arm, and down again.
    return [side, free.map((_, i) => { let d = Infinity; free.forEach((f, j) => { if (f) d = Math.min(d, Math.abs(i - j)); }); return T.MathUtils.smootherstep(d, 0, 11); })];
  })) as Record<Side, N>;
  const made: Record<string, T.Quaternion[]> = {};
  for (const side of SIDES) {
    const it = hold[side]; let p = it.p.slice(0, 10), fresh = true;
    for (let i = 0; i < n; i++) {
      const w = on[side][i], names = [...ARM.map((b) => side + b), ...[...FN, 'Thumb'].flatMap((f) => ['Proximal', 'Intermediate', 'Distal'].map((g) => side + f + g))];
      if (w > 0) {
        pose(i);
        const turnOf = (b: string) => { const q = new T.Quaternion(); bones[b].matrixWorld.decompose(v3(0, 0, 0), q, v3(0, 0, 0)); return q.multiply(RQ[b].clone().invert()); };
        const turn = turnOf('Hips').slerp(turnOf('Spine'), .5), goal = new T.Matrix4().makeTranslation(centre(it.patch)).multiply(new T.Matrix4().makeRotationFromQuaternion(turn)).multiply(new T.Matrix4().makeTranslation(rest0[side].clone().negate())).multiply(it.hand);
        const chest = turnOf('UpperChest'), U = bones.UpperChest.matrixWorld, elbow = it.elbow.clone().sub(at0('UpperChest')).applyQuaternion(chest).add(v3(0, 0, 0).setFromMatrixPosition(U));
        const res = (x: N) => { const o = chain(side, U, x), a = o[3].elements, b = goal.elements, e = [12, 13, 14].map((k) => (a[k] - b[k]) * 400 / M); for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e.push((a[k] - b[k]) * 5 / M);
          const E = o[2].elements; e.push(...[elbow.x - E[12], elbow.y - E[13], elbow.z - E[14]].map((d) => d * 4 / M), x[0] * .02, x[1] * .02, x[6] * .004, ...strain(side, o)); x.forEach((v, k) => e.push((v - p[k]) / ASC[k] * (fresh ? .02 : .12))); return e; };
        p = solve(res, p, ALO, AHI, ASC, fresh ? 60 : 25).p; fresh = false;
      }
      const r = { ...arm(side, p), ...{} } as Record<string, T.Quaternion>, f = fingers(side, it.p.slice(10));
      for (const b of names) { const own = Q[b]?.[i] ?? eased[b], held = local(b, f[b] ?? r[b.slice(side.length)]); (made[b] ??= []).push(own.clone().slerp(held, w)); }
    }
  }
  // Read off a video, raised arms drop within .2 s (6 m/s): they come down as far, but take their time.
  for (const side of SIDES) {
    const falls: N = []; high[side].forEach((_, i) => { if (i && high[side][i - 1] > .3 && high[side][i] <= .3 && Math.max(...high[side].slice(Math.max(0, i - 12), i)) > .4) { falls.push(i + FALL.at); console.log(clip.name, side, 'comes down', (i / FPS).toFixed(2)); } });
    const wide = high[side].map((_, i) => falls.reduce((a, c) => Math.max(a, FALL.wide * (1 - T.MathUtils.smootherstep(Math.abs(i - c), FALL.near, FALL.far))), 0));
    for (const b in made) if (b.startsWith(side)) { const was = made[b].map((q) => q.clone()); made[b] = was.map((q, i) => { if (wide[i] < .3) return q; const sum = [0, 0, 0, 0];
      for (let j = -Math.ceil(3 * wide[i]); j <= 3 * wide[i]; j++) { const o = was[Math.min(n - 1, Math.max(0, i + j))], g = Math.exp(-j * j / 2 / wide[i] ** 2) * (o.dot(q) < 0 ? -1 : 1); o.toArray().forEach((v, k) => { sum[k] += v * g; }); }
      return new T.Quaternion().fromArray(sum).normalize(); }); }
  }
  Object.assign(Q, made);

  // Feet: the lower one stands on the floor. A hop is as long as it is high: where both feet leave the floor for a moment, that much and no more.
  const low: N = []; for (let i = 0; i < n; i++) { pose(i); low.push(Math.min(...SIDES.map((side) => Math.min(...soles[side].map((p) => at(p).y)))) / M - box.min.y / M); }
  const hop = Array(n).fill(0) as N, seen: string[] = [];
  for (let i = 1; i < n - 1; i++) {
    if (low[i] < .045 || low[i] < Math.max(...low.slice(Math.max(0, i - 5), i + 6))) continue;
    // How far it stands out over what is before and after it, within .4 s.
    const rise = low[i] - Math.max(Math.min(...low.slice(Math.max(0, i - 12), i)), Math.min(...low.slice(i + 1, i + 13)));
    if (rise < .03) continue;
    const high = Math.min(.1, Math.max(.05, rise)), half = Math.sqrt(2 * high / 9.81) * FPS; seen.push(`${(i / FPS).toFixed(2)}s ${(high * 100).toFixed(0)}cm`);
    for (let j = 0; j < n; j++) hop[j] = Math.max(hop[j], high * (1 - ((j - i) / half) ** 2));
  }
  const scale = v3(0, 0, 0).setFromMatrixScale(bones.Hips.parent!.matrixWorld).y;
  hips = hips.map((h, i) => { const w = h.clone().applyMatrix4(bones.Hips.parent!.matrixWorld); w.y += (hop[i] - low[i]) * M; return w.applyMatrix4(bones.Hips.parent!.matrixWorld.clone().invert()); }); void scale;
  console.log(clip.name, 'hops', seen.join(', ') || 'none', '| hands free', SIDES.map((side) => side + ' ' + on[side].filter((w) => w < .5).length / FPS).join(' s, ') + ' s');
  const flat = (qs: T.Quaternion[]) => qs.flatMap((q, i) => { if (i && q.dot(qs[i - 1]) < 0) q.set(-q.x, -q.y, -q.z, -q.w); return q.toArray().map((x) => +x.toFixed(6)); });
  clips[clip.name] = { times, bones: Object.fromEntries(Object.entries(Q).map(([b, qs]) => [b, flat(qs)])), hips: hips.flatMap((h) => h.toArray().map((x) => +x.toFixed(6))) };
}
writeFileSync(out, JSON.stringify({ fps: FPS, clips }));
