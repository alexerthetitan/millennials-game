// M-126: arms and hands solved onto something they touch, for tools/sax/play.ts (the keys of the horn) and tools/sax/dance.ts (his hips).
// Every turn is in the model's axes, from its rest pose: a T, facing +z, y up.
import * as T from 'three';

const D = Math.PI / 180;
export type N = number[];
export const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z), X = v3(1, 0, 0), Y = v3(0, 1, 0), Zn = v3(0, 0, -1);
export const rot = (axis: T.Vector3, deg: number) => new T.Quaternion().setFromAxisAngle(axis, deg * D);
export const rv = (a: number, b: number, c: number) => { const v = v3(a, b, c), n = v.length(); return n < 1e-9 ? new T.Quaternion() : new T.Quaternion().setFromAxisAngle(v.divideScalar(n), n); };
export const FN = ['Index', 'Middle', 'Ring', 'Little'], SIDES = ['Left', 'Right'] as const;
export type Side = typeof SIDES[number];
export const S = { Left: 1, Right: -1 };

/** Levenberg-Marquardt with a numeric Jacobian, inside bounds. */
export function solve(f: (p: N) => N, p0: N, lo: N, hi: N, scale: N, steps: number) {
  const clamp = (p: N) => p.map((x, i) => Math.min(hi[i], Math.max(lo[i], x))), n = p0.length;
  let p = clamp(p0), r = f(p), cost = r.reduce((a, x) => a + x * x, 0), mu = 1e-2;
  for (let k = 0; k < steps; k++) {
    const J: N[] = [];
    for (let i = 0; i < n; i++) { const h = 1e-5 * scale[i] * (p[i] + 1e-5 * scale[i] > hi[i] ? -1 : 1), q = p.slice(); q[i] += h; const s = f(q); J.push(s.map((x, j) => (x - r[j]) / h * scale[i])); }
    const A = J.map((a) => J.map((b) => { let t = 0; for (let j = 0; j < a.length; j++) t += a[j] * b[j]; return t; })), g = J.map((a) => { let t = 0; for (let j = 0; j < a.length; j++) t += a[j] * r[j]; return t; });
    let better = false;
    for (let t = 0; t < 8 && !better; t++) {
      const M = A.map((row, i) => [...row.map((x, j) => i === j ? x + mu * (x + 1e-6) : x), -g[i]]);
      for (let i = 0; i < n; i++) {
        let best = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[best][i])) best = j;
        [M[i], M[best]] = [M[best], M[i]];
        const d = M[i][i] || 1e-12;
        for (let j = i + 1; j < n; j++) { const c = M[j][i] / d; if (c) for (let q = i; q <= n; q++) M[j][q] -= c * M[i][q]; }
      }
      const s: N = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let t2 = M[i][n]; for (let j = i + 1; j < n; j++) t2 -= M[i][j] * s[j]; s[i] = t2 / (M[i][i] || 1e-12); }
      const q = clamp(p.map((x, i) => x + s[i] * scale[i])), rq = f(q), c = rq.reduce((a, x) => a + x * x, 0);
      if (c < cost) { better = true; const gain = (cost - c) / cost; p = q; r = rq; cost = c; mu = Math.max(1e-7, mu / 4); if (gain < 1e-5) return { p, cost }; } else mu *= 5;
    }
    if (!better) break;
  }
  return { p, cost };
}
/** Steady random numbers. */
export const dice = (seed: number) => () => { seed = seed * 1103515245 + 12345 & 0x7fffffff; return seed / 0x7fffffff; };

/** The fingers' bounds: spread and curl of each, then the thumb. */
export const FLO = [...Array(4).fill([-4, -16, 4]).flat(), -45, -54, -36, -9], FHI = [...Array(4).fill([87, 16, 96]).flat(), 45, 54, 45, 60], FSC = Array(16).fill(30);
/** The arm's: shoulder, upper arm, elbow, twist, wrist. */
export const ALO = [-16, -24, -2.8, -2.8, -2.8, 5, -92, -1, -.7, -.7], AHI = [16, 24, 2.8, 2.8, 2.8, 140, 92, 1, .7, .7], ASC = [10, 10, 1, 1, 1, 40, 40, 1, 1, 1];

const over = (v: number, lo: number, hi: number) => Math.max(0, v - hi) + Math.max(0, lo - v);

/** `bones` in the rest pose, their world matrices up to date. `splayed`: for a hand whose fingers stand apart and whose palm is not flat down at rest: each finger curls across its own length, towards the palm. */
export function limbs(bones: Record<string, T.Object3D>, splayed = false) {
  const R: Record<string, T.Matrix4> = {}, RQ: Record<string, T.Quaternion> = {}, L: Record<string, { p: T.Vector3; q: T.Quaternion; s: T.Vector3 }> = {}, Ri: Record<string, T.Matrix4> = {};
  for (const n in bones) { R[n] = bones[n].matrixWorld.clone(); RQ[n] = bones[n].getWorldQuaternion(new T.Quaternion()); Ri[n] = R[n].clone().invert(); L[n] = { p: bones[n].position.clone(), q: bones[n].quaternion.clone(), s: bones[n].scale.clone() }; }
  const at0 = (n: string) => v3(0, 0, 0).setFromMatrixPosition(R[n]);
  /** `r`: a turn in the model's axes, from the rest pose, as the bone's own quaternion. */
  const local = (n: string, r: T.Quaternion) => { const P = RQ[bones[n].parent!.name] ?? new T.Quaternion(); return P.clone().invert().multiply(r).multiply(P).multiply(L[n].q); };
  const place = (n: string, q: T.Quaternion, parent: T.Matrix4) => parent.clone().multiply(new T.Matrix4().compose(L[n].p, q, L[n].s));
  const fingers = (side: Side, q: N) => {
    const s = S[side], r: Record<string, T.Quaternion> = {};
    FN.forEach((f, k) => {
      const [a, b, c] = q.slice(k * 3, k * 3 + 3), [P, I, E] = ['Proximal', 'Intermediate', 'Distal'].map((g) => side + f + g);
      const under = palm[side].p.clone().applyQuaternion(RQ[side + 'Hand']), about = (from: string, to: string) => splayed ? at0(to).sub(at0(from)).cross(under).multiplyScalar(s).normalize() : Zn;
      r[P] = rot(splayed ? under.clone().negate() : Y, b).multiply(rot(about(P, I), s * a)); r[I] = rot(about(I, E), s * c); r[E] = rot(about(I, E), s * c * .55);
    });
    const t = q.slice(12); r[side + 'ThumbProximal'] = rv(t[0] * D, 0, -s * t[1] * D); r[side + 'ThumbIntermediate'] = rot(Y, s * t[2]); r[side + 'ThumbDistal'] = rot(Y, s * t[3]);
    return r;
  };
  const handOf = (side: Side, Mh: T.Matrix4, r: Record<string, T.Quaternion>) => {
    const out: Record<string, T.Matrix4> = { [side + 'Hand']: Mh };
    for (const f of ['Thumb', ...FN]) for (const g of ['Proximal', 'Intermediate', 'Distal']) { const n = side + f + g; out[n] = place(n, local(n, r[n]), out[bones[n].parent!.name]); }
    return out;
  };
  const ARM = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'];
  const arm = (side: Side, p: N) => {
    const s = S[side], ax = at0(side + 'Hand').sub(at0(side + 'LowerArm')).normalize();
    return { Shoulder: rot(Zn, p[0]).multiply(rot(Y, p[1])), UpperArm: rv(p[2], p[4], -p[3]), LowerArm: rot(ax, p[6] * .5).multiply(rot(Y, -s * p[5])), Hand: rv(p[7], p[9], -p[8]).multiply(rot(ax, p[6] * .5)) } as Record<string, T.Quaternion>;
  };
  const chain = (side: Side, U: T.Matrix4, p: N) => { const r = arm(side, p); let M = U; return ARM.map((n) => (M = place(side + n, local(side + n, r[n]), M))); };
  /** As the animation checker measures them (M-135): the wrist to the palm and sideways, and which way the elbow folds; degrees. */
  const palm = Object.fromEntries(SIDES.map((side) => { const inv = RQ[side + 'Hand'].clone().invert(), of = (n: string) => at0(side + n).sub(at0(side + 'Hand')).applyQuaternion(inv), f = of('MiddleProximal').normalize(), a = of('IndexProximal').sub(of('LittleProximal'));
    a.addScaledVector(f, -a.dot(f)).normalize(); return [side, { f, a, p: (S[side] > 0 ? f.clone().cross(a) : a.clone().cross(f)).normalize() }]; }));
  const turned = (m: T.Matrix4) => { const q = new T.Quaternion(); m.decompose(v3(0, 0, 0), q, v3(0, 0, 0)); return q; }, spot = (m: T.Matrix4) => v3(0, 0, 0).setFromMatrixPosition(m);
  const joints = (side: Side, o: T.Matrix4[]) => { const s = S[side], fore = spot(o[3]).sub(spot(o[2])).normalize(), w = fore.clone().applyQuaternion(turned(o[3]).invert()), v = fore.applyQuaternion(turned(o[1]).invert()), { f, a, p } = palm[side];
    return { bend: Math.atan2(-w.dot(p), w.dot(f)) / D, side: Math.asin(Math.max(-1, Math.min(1, -w.dot(a)))) / D, hinge: Math.atan2(v.z * s, v.x * s) / D }; };
  const strain = (side: Side, o: T.Matrix4[]) => { const j = joints(side, o); return [over(j.bend, -50, 50) * .25, over(j.side, -28, 26) * .25, over(j.hinge, -30, 30) * .15]; };
  return { R, RQ, L, Ri, at0, palm, local, place, fingers, handOf, ARM, arm, chain, joints, strain };
}
