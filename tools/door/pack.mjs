// M-115b: the filmed steps of whoever holds the door (shared/players/door/pushing.ts). In: a BVH file of the CMU archive
// (docs/cards/M-115b.md), the seconds of it. Out: dragged.ts: 30 rows a second, the heading taken out.
// Then a film of one who stands and waits: what is left of him while nobody may move.
//   node tools/door/pack.mjs PATH/81_08.bvh 4.2 7.4 PATH/77_02.bvh .4 7.6
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
const [path, from, to, calm, start, stop] = process.argv.slice(2);
function bvh(path) {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/), joints = [], stack = []; let i = 0, cur;
  for (; !lines[i].startsWith('MOTION'); i++) { const w = lines[i].trim().split(/\s+/);
    if (w[0] === 'ROOT' || w[0] === 'JOINT' || w[0] === 'End') { cur = { name: w[0] === 'End' ? stack.at(-1).name + '_end' : w[1], parent: stack.at(-1), ch: [] }; joints.push(cur); }
    if (w[0] === '{') stack.push(cur); if (w[0] === '}') stack.pop(); if (w[0] === 'OFFSET') cur.off = w.slice(1).map(Number); if (w[0] === 'CHANNELS') cur.ch = w.slice(2); }
  const n = +lines[i + 1].split(':')[1], dt = +lines[i + 2].split(':')[1], rows = lines.slice(i + 3, i + 3 + n);
  const at = (f) => { const v = rows[Math.max(0, Math.min(n - 1, f))].trim().split(/\s+/).map(Number), out = {}; let k = 0;
    for (const j of joints) { const p = new THREE.Vector3(...j.off), q = new THREE.Quaternion(); if (!j.parent && j.ch.length > 3) p.set(0, 0, 0);
      for (const c of j.ch) { const x = v[k++]; if (c.endsWith('position')) p['xyz'['XYZ'.indexOf(c[0])]] += x; else q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(+(c[0] === 'X'), +(c[0] === 'Y'), +(c[0] === 'Z')), x * Math.PI / 180)); }
      if (j.parent) { const m = out[j.parent.name]; p.applyQuaternion(m.q).add(m.p); q.premultiply(m.q); } out[j.name] = { p, q }; } return out; };
  return { joints, n, dt, at };
}
const m = bvh(path), p0 = m.at(0), V = THREE.Vector3, leg = p0.LeftUpLeg.p.distanceTo(p0.LeftLeg.p) + p0.LeftLeg.p.distanceTo(p0.LeftFoot.p), fl = p0.LeftFoot.p.y, N = Math.round((to - from) * 30) + 1;
const G = (t) => { const out = {}; let w = 0; for (let k = -3; k <= 3; k++) { const g = Math.exp(-.5 * (k / 1.6) ** 2), j = m.at(Math.round(t / m.dt) + k * 2); w += g; for (const n of ['Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', 'LeftArm', 'RightArm']) (out[n] ??= new V()).addScaledVector(j[n].p, g); } for (const n in out) out[n].multiplyScalar(1 / w); out.q = m.at(Math.round(t / m.dt)); return out; };
const S = Array.from({ length: N }, (_, i) => G(+from + i / 30));
// One heading for the whole piece: the way he is dragged.
const F = S.at(-1).Hips.clone().sub(S[0].Hips).setY(0).normalize().negate(), X = new V(0, 1, 0).cross(F), yaw = new THREE.Quaternion().setFromUnitVectors(F, new V(0, 0, 1));
const e = (q) => { const r = new THREE.Euler().setFromQuaternion(yaw.clone().multiply(q), 'YXZ'); return [r.x, r.y, r.z]; };
const C = S.map((j) => { const mid = j.LeftUpLeg.clone().add(j.RightUpLeg).multiplyScalar(.5), o = {}; for (const s of ['Left', 'Right']) { const d = j[s + 'Foot'].clone().sub(mid), toe = j[s + 'ToeBase'].clone().sub(j[s + 'Foot']); o[s] = [d.dot(F) / leg, d.dot(X) / leg, (j[s + 'Foot'].y - fl) / leg, Math.atan2(toe.y, Math.hypot(toe.x, toe.z)) + .47]; } o.hip = (mid.y - fl) / leg; o.H = e(j.q.Hips.q); o.C = e(j.q.Spine1.q); o.N = e(j.q.Head.q); return o; });

const rows = C.map((c) => [...c.Left, ...c.Right, c.hip, ...c.H, ...c.C].map((v) => +v.toFixed(3)));
// ── the one who waits: hips to the side, forwards, up (in legs), the turns of pelvis, chest and head, each without its mean ──
const w = bvh(calm), w0 = w.at(0), long = w0.LeftUpLeg.p.distanceTo(w0.LeftLeg.p) + w0.LeftLeg.p.distanceTo(w0.LeftFoot.p), count = Math.round((stop - start) * 15) + 1;
const poses = Array.from({ length: count }, (_, i) => w.at(Math.round((+start + i / 15) / w.dt)));
const across = poses.reduce((a, j) => a.add(j.LeftUpLeg.p).sub(j.RightUpLeg.p), new V()).setY(0).normalize(), ahead = across.clone().cross(new V(0, 1, 0)), level = new THREE.Quaternion().setFromUnitVectors(ahead, new V(0, 0, 1));
const turns = (q) => { const r = new THREE.Euler().setFromQuaternion(level.clone().multiply(q), 'YXZ'); return [r.x, r.y, r.z]; };
const raw = poses.map((j) => { const h = j.Hips.p.clone().sub(j.LeftFoot.p.clone().add(j.RightFoot.p).multiplyScalar(.5)); return [h.dot(across) / long, h.dot(ahead) / long, h.y / long, ...turns(j.Hips.q), ...turns(j.Spine1.q), ...turns(j.Head.q)]; });
const soft = raw.map((r, i) => r.map((_, n) => { let sum = 0, all = 0; for (let k = -2; k <= 2; k++) { const a = raw[i + k]; if (a) { const g = Math.exp(-k * k / 2); sum += a[n] * g; all += g; } } return sum / all; }));
const mean = soft[0].map((_, n) => soft.reduce((a, r) => a + r[n], 0) / count), still = soft.map((r) => r.map((v, n) => +(v - mean[n]).toFixed(4)));
console.log('waits, from', still[0].map((_, n) => Math.min(...still.map((r) => r[n])).toFixed(3)).join(' '), 'to', still[0].map((_, n) => Math.max(...still.map((r) => r[n])).toFixed(3)).join(' '));
writeFileSync(new URL('../../shared/players/door/dragged.ts', import.meta.url), `// Packed by tools/door/pack.mjs. From the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), free to use: 81_08, a man who
// drags a heavy load backwards. 30 rows a second, from 4.2 s: per foot how far before the hips, to the side, how high (in legs), its pitch
// (toes up is positive); how high the hips are; the turns of pelvis and chest (pitch, yaw, roll).
export const DRAGGED: readonly (readonly number[])[] = ${JSON.stringify(rows)};
/** From the same archive, 77_02, a man who stands, wary, and waits. 15 rows a second, each without its mean: the hips to the side,
 *  forwards, up (in legs); the turns of pelvis, chest and head. */
export const WAITING: readonly (readonly number[])[] = ${JSON.stringify(still)};
`);
