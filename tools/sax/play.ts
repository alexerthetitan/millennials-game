// M-126: a clip of each player playing the alto. The sway of back, neck and head is filmed (a real player, read with a pose model, as on the
// santas of M-107: santa_playing.json); hips and legs are the player's own recorded idle. Nothing of the body is posed by hand: the horn
// hangs from the lips and follows chest and head, the hands are solved against its keys (pads on the pearls, thumbs on their rests, nothing
// inside horn or clothes), then the arms follow the horn frame by frame.
// Run: node tools/sax/play.ts [who ...]   SRC=<folder with santa_playing.json>; writes OUT/<who>.json ({fps, bones, horn})
import * as T from 'three';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { load } from '../../tests/model-file.ts';
import { PLAYER_MODELS } from '../../shared/players/models.ts';
import { MOVE_FILES } from '../../shared/characters/moves.ts';
import type { Character } from '../../shared/constants.ts';

const SRC = process.env.SRC ?? 'logs/m126/src', OUT = process.env.OUT ?? 'logs/m126/clips', D = Math.PI / 180;
/** The clip: 8 beats of the carol. The santa whose sway it is, from this frame on. */
const SECONDS = 5.2, FPS = 30, FROM = +(process.env.FROM ?? 60), WHO = process.env.SANTA ?? 'slab';
const santa = JSON.parse(readFileSync(`${SRC}/santa_playing.json`, 'utf8'))[WHO] as { fps: number; n: number; bones: string[]; q: number[] };
type N = number[];
const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z), X = v3(1, 0, 0), Y = v3(0, 1, 0), Zn = v3(0, 0, -1);
const rot = (axis: T.Vector3, deg: number) => new T.Quaternion().setFromAxisAngle(axis, deg * D);
const rv = (a: number, b: number, c: number) => { const v = v3(a, b, c), n = v.length(); return n < 1e-9 ? new T.Quaternion() : new T.Quaternion().setFromAxisAngle(v.divideScalar(n), n); };
const FN = ['Index', 'Middle', 'Ring', 'Little'], SIDES = ['Left', 'Right'] as const;
type Side = typeof SIDES[number];
const S = { Left: 1, Right: -1 };

// ── The horn, in its own file's axes (y up along the body, x away from the player), from sax_pts.npz ───────────────
const pts = (x: number, y: number, z: number) => v3(x, z, -y).multiplyScalar(.001);
const TIP = pts(-164.17, -73.09, 654.7), DN = v3(-.91, .09, .41).normalize();
const PEARLS = [[26.01, -18.57, 433, .81, -.58], [27.18, -18.6, 399, .83, -.56], [28.25, -18.51, 370, .84, -.55], [10.97, -33.53, 198, .41, -.91], [11.61, -34.95, 160, .41, -.91], [12.17, -36.21, 125, .41, -.91]]
  .map(([x, y, z, nx, ny]) => ({ p: pts(x, y, z), n: v3(nx, 0, -ny).normalize() }));
const KEYS = { Left: PEARLS.slice(0, 3), Right: PEARLS.slice(3) };
/** The tube's radius at a height. */
const tube = (y: number) => (11.9 + (560 - T.MathUtils.clamp(y * 1e3, 90, 560)) * .0288) * .001;
/** The horn's share of the head's turn (saxing.ts has the same). */
const HEAD = +(process.env.HEAD ?? .15);
/** How much the thumbs count against the finger pads. */
const TH = +(process.env.THUMB ?? 3), TRIES = +(process.env.TRIES ?? 24);
const THUMB = { Left: { p: v3(-tube(.438) - .0065, .440, -.004), w: [350, 120, 120].map((x) => x * TH) }, Right: { p: v3(-tube(.2) - .004, .196, .004), w: [300, 60, 90].map((x) => x * TH) } };

/** Levenberg-Marquardt with a numeric Jacobian, inside bounds. */
function solve(f: (p: N) => N, p0: N, lo: N, hi: N, scale: N, steps: number) {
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
const dice = (seed: number) => () => { seed = seed * 1103515245 + 12345 & 0x7fffffff; return seed / 0x7fffffff; };

mkdirSync(OUT, { recursive: true });
for (const who of (process.argv.length > 2 ? process.argv.slice(2) : ['klax', 'alex', 'rada', 'marica']) as Character[]) {
  const { scene } = await load(PLAYER_MODELS[who].tv), moves = (await load(MOVE_FILES[who])).animations, klax = (await load(PLAYER_MODELS.klax.phone)).scene;
  scene.updateMatrixWorld(true);
  const bones: Record<string, T.Object3D> = {}; scene.traverse((o) => { if ((o as T.Bone).isBone) bones[o.name] = o; });
  // The rest pose.
  const R: Record<string, T.Matrix4> = {}, RQ: Record<string, T.Quaternion> = {}, L: Record<string, { p: T.Vector3; q: T.Quaternion; s: T.Vector3 }> = {}, Ri: Record<string, T.Matrix4> = {};
  for (const n in bones) { R[n] = bones[n].matrixWorld.clone(); RQ[n] = bones[n].getWorldQuaternion(new T.Quaternion()); Ri[n] = R[n].clone().invert(); L[n] = { p: bones[n].position.clone(), q: bones[n].quaternion.clone(), s: bones[n].scale.clone() }; }
  const at0 = (n: string) => v3(0, 0, 0).setFromMatrixPosition(R[n]);
  /** `r`: a turn in the model's axes, from the rest pose, as the bone's own quaternion. */
  const local = (n: string, r: T.Quaternion) => { const P = RQ[bones[n].parent!.name] ?? new T.Quaternion(); return P.clone().invert().multiply(r).multiply(P).multiply(L[n].q); };
  const place = (n: string, q: T.Quaternion, parent: T.Matrix4) => parent.clone().multiply(new T.Matrix4().compose(L[n].p, q, L[n].s));

  // Skin at rest: the finger pads, the lips, the body the elbows and the horn keep out of.
  const skin: { p: T.Vector3; bone: string; w: number; mesh: string }[] = []; const lip = v3(0, 0, 0); let lips = 0;
  scene.traverse((o) => {
    const m = o as T.SkinnedMesh; if (!m.isSkinnedMesh) return;
    m.skeleton.update(); const g = m.geometry, { skinIndex: si, skinWeight: sw, position } = g.attributes;
    const shape = m.morphTargetDictionary?.viseme_F ?? m.morphTargetDictionary?.viseme_E, morph = shape === undefined ? undefined : g.morphAttributes.position?.[shape];
    let strong = 0; if (morph) for (let i = 0; i < morph.count; i++) strong = Math.max(strong, Math.hypot(morph.getX(i), morph.getY(i), morph.getZ(i)));
    for (let i = 0; i < position.count; i++) {
      let top = 0, bone = ''; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > top) { top = w; bone = m.skeleton.bones[si.getComponent(i, k)].name; } }
      const p = m.getVertexPosition(i, v3(0, 0, 0)).applyMatrix4(m.matrixWorld); skin.push({ p, bone, w: top, mesh: m.name });
      if (morph && strong && Math.abs(p.x) < .015) { const d = Math.hypot(morph.getX(i), morph.getY(i), morph.getZ(i)); if (d > strong * .5) { lip.addScaledVector(p, d); lips += d; } }
    }
  });
  if (process.env.DEBUG) console.log(who, 'meshes', [...new Set(skin.map((s) => s.mesh))].join(), 'skin', new T.Box3().setFromPoints(skin.map((s) => s.p)), 'pads', FN.map((f) => skin.filter((s) => s.bone === `Left${f}Distal`).length));
  if (!lips) throw new Error(who + ': no lips');
  lip.divideScalar(lips);
  // Between the lips, at the very front of them.
  lip.z = Math.max(...skin.filter((s) => s.bone === 'Head' && Math.abs(s.p.x) < .01 && Math.abs(s.p.y - lip.y) < .008).map((s) => s.p.z)) - .004;
  const PAD: Record<string, T.Vector3> = {};
  for (const side of SIDES) for (const f of [...FN, 'Thumb']) {
    const n = side + f + 'Distal', o = at0(n), d = o.clone().sub(at0(side + f + 'Intermediate')).normalize(), own = skin.filter((s) => s.bone === n && s.w > .6).map((s) => s.p);
    const long = Math.max(...own.map((p) => p.clone().sub(o).dot(d))), c = o.clone().addScaledVector(d, long * .62), near = own.filter((p) => Math.abs(p.clone().sub(c).dot(d)) < .006);
    PAD[n] = v3(c.x, Math.min(...near.map((p) => p.y)), c.z);
  }
  const trunk = skin.filter((s) => /^(Hips|Spine|Chest|UpperChest)$/.test(s.bone) && Math.abs(s.p.x) < .27), chestInv = Ri.UpperChest;
  /** Metres outside the clothes, in the chest's rest space (roughly: by the nearest point's outward side). */
  const near = v3(0, 0, 0), outside = (p: T.Vector3) => { let best = Infinity, hit = trunk[0].p; for (const s of trunk) { const d = s.p.distanceToSquared(p); if (d < best) { best = d; hit = s.p; } } near.set(hit.x, 0, hit.z + .02).normalize(); return p.clone().sub(hit).dot(near); };

  // ── The body, frame by frame ───────────────────────────────────────────────────────────────────────────────
  const idle = moves.find((c) => c.name === 'Idle01')!, frames = Math.round(SECONDS * FPS) + 1;
  const krest: Record<string, T.Quaternion> = {}; klax.traverse((o) => { krest[o.name] = o.quaternion.clone(); });
  const swayed = (n: string, t: number) => { const f = Math.min(santa.n - 2, FROM + t * santa.fps), a = Math.floor(f), i = santa.bones.indexOf(n) * 4, q = (k: number) => new T.Quaternion().fromArray(santa.q, k * santa.bones.length * 4 + i); return q(a).slerp(q(a + 1), f - a); };
  const TRUNK = ['Spine', 'Chest', 'UpperChest', 'Neck', 'Head'];
  const track = (bone: string, what: string, t: number) => { const it = idle.tracks.find((x) => x.name === `${bone}.${what}`); return it ? Array.from((it as any).createInterpolant().evaluate(t % idle.duration) as N) : undefined; };
  const body = Array.from({ length: frames }, (_, k) => {
    const t = k / FPS, q: Record<string, T.Quaternion> = {}, hips = track('Hips', 'position', t);
    for (const n in bones) { const it = /^(Hips|(Left|Right)(UpperLeg|LowerLeg|Foot|Toes))$/.test(n) ? track(n, 'quaternion', t) : undefined; if (it) q[n] = new T.Quaternion().fromArray(it); }
    for (const n of TRUNK) q[n] = L[n].q.clone().multiply(krest[n].clone().invert()).multiply(swayed(n, t));
    const M: Record<string, T.Matrix4> = {}, root = bones.Hips.parent!.matrixWorld;
    M.Hips = root.clone().multiply(new T.Matrix4().compose(hips ? v3(hips[0], hips[1], hips[2]) : L.Hips.p, q.Hips, L.Hips.s));
    for (const n of TRUNK) M[n] = place(n, q[n], M[bones[n].parent!.name]);
    return { q, hips, M };
  });
  const turnOf = (M: Record<string, T.Matrix4>, n: string) => { const q = new T.Quaternion(); M[n].decompose(v3(0, 0, 0), q, v3(0, 0, 0)); return q.multiply(RQ[n].clone().invert()); };
  const [pitch, roll, yaw] = (process.env.HORN ?? '-6,15,0').split(',').map(Number), y0 = Math.atan2(DN.z, -DN.x) / D;
  /** Mouthpiece at the lips, turning with the chest and a little with the head. */
  function hornAt(M: Record<string, T.Matrix4>) {
    const q = turnOf(M, 'UpperChest').slerp(turnOf(M, 'Head'), HEAD).multiply(rot(Zn, roll)).multiply(rot(X, pitch)).multiply(rot(Y, -y0 + yaw)).multiply(rot(Y, -90));
    const mouth = lip.clone().applyMatrix4(M.Head.clone().multiply(Ri.Head));
    return new T.Matrix4().compose(mouth.sub(TIP.clone().applyQuaternion(q)), q, v3(1, 1, 1));
  }

  // The same without the rest pose, for shared/players/saxing.ts: q = (chest bone * chest) slerp (head bone * head, .3), the mouth at `lips` in the head bone.
  const C = rot(Zn, roll).multiply(rot(X, pitch)).multiply(rot(Y, -y0 + yaw)).multiply(rot(Y, -90));
  const fit = { chest: RQ.UpperChest.clone().invert().multiply(C).toArray(), head: RQ.Head.clone().invert().multiply(C).toArray(), lips: lip.clone().applyMatrix4(Ri.Head).toArray(), at: [] as N, turn: [] as N };

  // ── Hands ──────────────────────────────────────────────────────────────────────────────────────────────────
  const fingers = (side: Side, q: N) => {
    const s = S[side], r: Record<string, T.Quaternion> = {};
    FN.forEach((f, k) => { const [a, b, c] = q.slice(k * 3, k * 3 + 3); r[`${side}${f}Proximal`] = rot(Y, b).multiply(rot(Zn, s * a)); r[`${side}${f}Intermediate`] = rot(Zn, s * c); r[`${side}${f}Distal`] = rot(Zn, s * c * .55); });
    const t = q.slice(12); r[side + 'ThumbProximal'] = rv(t[0] * D, 0, -s * t[1] * D); r[side + 'ThumbIntermediate'] = rot(Y, s * t[2]); r[side + 'ThumbDistal'] = rot(Y, s * t[3]);
    return r;
  };
  const handOf = (side: Side, Mh: T.Matrix4, r: Record<string, T.Quaternion>) => {
    const out: Record<string, T.Matrix4> = { [side + 'Hand']: Mh };
    for (const f of ['Thumb', ...FN]) for (const g of ['Proximal', 'Intermediate', 'Distal']) { const n = side + f + g; out[n] = place(n, local(n, r[n]), out[bones[n].parent!.name]); }
    return out;
  };
  const tmp = v3(0, 0, 0), dir = new T.Quaternion();
  const pad = (P: Record<string, T.Matrix4>, n: string) => PAD[n].clone().applyMatrix4(Ri[n]).applyMatrix4(P[n]);
  const down = (P: Record<string, T.Matrix4>, n: string) => { P[n].decompose(tmp, dir, v3(0, 0, 0)); return v3(0, -1, 0).applyQuaternion(RQ[n].clone().invert()).applyQuaternion(dir); };
  /** How the hand sits on the keys, in the horn's space. */
  function touching(side: Side, P: Record<string, T.Matrix4>, q: N, firm: number) {
    const e: N = [];
    FN.slice(0, 3).forEach((f, k) => { const n = `${side}${f}Distal`, d = pad(P, n).sub(KEYS[side][k].p); e.push(d.x * 600, d.y * 600, d.z * 600, firm * (1 + down(P, n).dot(KEYS[side][k].n))); });
    const th = pad(P, side + 'ThumbDistal').sub(THUMB[side].p), w = THUMB[side].w; e.push(th.x * w[0], th.y * w[1], th.z * w[2]);
    for (const n in P) for (const u of n.endsWith('Hand') ? [0] : [0, .011]) {
      const el = P[n].elements, x = el[12] + el[4] * u, y = el[13] + el[5] * u, z = el[14] + el[6] * u;
      e.push(300 * Math.max(0, tube(y) + (/(Hand|(Index|Middle|Ring|Little)Proximal)$/.test(n) ? .032 : .013) - Math.hypot(x, z)));
    }
    tmp.setFromMatrixPosition(P[side + 'LittleDistal']); e.push(30 * Math.max(0, Math.hypot(tmp.x, tmp.z) - .055));
    for (let k = 0; k < 4; k++) { const [a, b, c] = [q[k * 3] / 30, q[k * 3 + 1] / 30, q[k * 3 + 2] / 30]; e.push(b * .5, (a - 1.1) * .25, (c - 1.1) * .25); if (k) e.push((a - q[k * 3 - 3] / 30) * .25); }
    for (let k = 12; k < 16; k++) e.push(q[k] / 30 * .25);
    return e;
  }
  const FLO = [...Array(4).fill([-4, -16, 4]).flat(), -45, -54, -36, -9], FHI = [...Array(4).fill([87, 16, 96]).flat(), 45, 54, 45, 60], FSC = Array(16).fill(30);
  const F0 = [...Array(4).fill([33, 0, 33]).flat(), 0, 0, 0, 0];
  function grip(side: Side) {
    const s = S[side], el = side === 'Left' ? v3(-.16, .20, -.30) : v3(-.33, .13, .22), fwd = (side === 'Left' ? v3(.8, .05, .5) : v3(.95, .1, -.1)).normalize(), dn = side === 'Left' ? v3(-.5, 0, .85) : v3(.1, 0, -1);
    dn.addScaledVector(fwd, -dn.dot(fwd)).normalize();
    const A = new T.Matrix4().makeBasis(fwd, dn, fwd.clone().cross(dn)), B = new T.Matrix4().makeBasis(v3(s, 0, 0), v3(0, -1, 0), v3(s, 0, 0).cross(v3(0, -1, 0)));
    const R0 = new T.Quaternion().setFromRotationMatrix(A.multiply(B.transpose())).multiply(RQ[side + 'Hand']), w0 = KEYS[side][1].p.clone().addScaledVector(fwd, -.13).addScaledVector(dn, -.035);
    const hand = (p: N) => new T.Matrix4().compose(v3(p[3], p[4], p[5]).multiplyScalar(.1), rv(p[0], p[1], p[2]).multiply(R0), v3(1, 1, 1));
    const fore = at0(side + 'LowerArm').sub(at0(side + 'Hand')).normalize();
    const res = (p: N) => {
      const Mh = hand(p), P = handOf(side, Mh, fingers(side, p.slice(6))), e = touching(side, P, p.slice(6), 1.6);
      Mh.decompose(tmp, dir, v3(0, 0, 0)); const to = el.clone().sub(tmp).normalize(), arm = fore.clone().applyQuaternion(RQ[side + 'Hand'].clone().invert()).applyQuaternion(dir);
      e.push(3.5 * Math.max(0, Math.cos(28 * D) - arm.dot(to)), p[0] * .15, p[1] * .15, p[2] * .15); return e;
    };
    const w = w0.toArray().map((x) => x * 10), lo = [-1.6, -1.6, -1.6, ...w.map((x) => x - 1.2), ...FLO], hi = [1.6, 1.6, 1.6, ...w.map((x) => x + 1.2), ...FHI], rnd = dice(7);
    let best: { p: N; cost: number } | undefined;
    for (let t = 0; t < TRIES; t++) { const o = solve(res, [...[0, 1, 2].map(() => t ? (rnd() - .5) * .8 : 0), ...w, ...F0], lo, hi, [1, 1, 1, 1, 1, 1, ...FSC], 40); if (!best || o.cost < best.cost) best = o; }
    return { Mh: hand(best!.p), f: best!.p.slice(6), cost: best!.cost };
  }
  const ARM = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'];
  const arm = (side: Side, p: N) => {
    const s = S[side], ax = at0(side + 'Hand').sub(at0(side + 'LowerArm')).normalize();
    return { Shoulder: rot(Zn, p[0]).multiply(rot(Y, p[1])), UpperArm: rv(p[2], p[4], -p[3]), LowerArm: rot(ax, p[6] * .5).multiply(rot(Y, -s * p[5])), Hand: rv(p[7], p[9], -p[8]).multiply(rot(ax, p[6] * .5)) } as Record<string, T.Quaternion>;
  };
  const chain = (side: Side, U: T.Matrix4, p: N) => { const r = arm(side, p); let M = U; return ARM.map((n) => (M = place(side + n, local(side + n, r[n]), M))); };
  const ALO = [-16, -24, -2.8, -2.8, -2.8, 5, -92, -1, -.7, -.7], AHI = [16, 24, 2.8, 2.8, 2.8, 140, 92, 1, .7, .7], ASC = [10, 10, 1, 1, 1, 40, 40, 1, 1, 1];
  /** As the animation checker measures them (M-135): the wrist to the palm and sideways, and which way the elbow folds; degrees. */
  const palm = Object.fromEntries(SIDES.map((side) => { const inv = RQ[side + 'Hand'].clone().invert(), of = (n: string) => at0(side + n).sub(at0(side + 'Hand')).applyQuaternion(inv), f = of('MiddleProximal').normalize(), a = of('IndexProximal').sub(of('LittleProximal'));
    a.addScaledVector(f, -a.dot(f)).normalize(); return [side, { f, a, p: (S[side] > 0 ? f.clone().cross(a) : a.clone().cross(f)).normalize() }]; }));
  const turned = (m: T.Matrix4) => { const q = new T.Quaternion(); m.decompose(v3(0, 0, 0), q, v3(0, 0, 0)); return q; }, spot = (m: T.Matrix4) => v3(0, 0, 0).setFromMatrixPosition(m);
  const joints = (side: Side, o: T.Matrix4[]) => { const s = S[side], fore = spot(o[3]).sub(spot(o[2])).normalize(), w = fore.clone().applyQuaternion(turned(o[3]).invert()), v = fore.applyQuaternion(turned(o[1]).invert()), { f, a, p } = palm[side];
    return { bend: Math.atan2(-w.dot(p), w.dot(f)) / D, side: Math.asin(Math.max(-1, Math.min(1, -w.dot(a)))) / D, hinge: Math.atan2(v.z * s, v.x * s) / D }; };
  const over = (v: number, lo: number, hi: number) => Math.max(0, v - hi) + Math.max(0, lo - v);
  const strain = (side: Side, o: T.Matrix4[]) => { const j = joints(side, o); return [over(j.bend, -50, 50) * .25, over(j.side, -28, 26) * .25, over(j.hinge, -30, 30) * .15]; };
  const clear = (side: Side, o: T.Matrix4[], C: T.Matrix4) => {
    const Ci = C.clone().invert(), E = v3(0, 0, 0).setFromMatrixPosition(o[2]), H = v3(0, 0, 0).setFromMatrixPosition(o[3]);
    return [[E, .07], [E.clone().lerp(H, .5), .07], [H, .07]].map(([p, need]) => 60 * Math.max(0, (need as number) - outside((p as T.Vector3).clone().applyMatrix4(Ci))));
  };
  function reach(side: Side, U: T.Matrix4, C: T.Matrix4, goal: T.Matrix4, x0: N, elbow: T.Vector3 | undefined, steps = 25) {
    const res = (p: N) => {
      const o = chain(side, U, p), a = o[3].elements, b = goal.elements, e = [(a[12] - b[12]) * 400, (a[13] - b[13]) * 400, (a[14] - b[14]) * 400];
      for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e.push((a[i] - b[i]) * 6);
      e.push(p[0] * .03, p[1] * .03, p[7] * .6, p[8] * .9, p[9] * .9, p[6] * .004, ...clear(side, o, C), ...strain(side, o));
      if (elbow) { const E = o[2].elements; e.push((E[12] - elbow.x) * 3, (E[13] - elbow.y) * 3, (E[14] - elbow.z) * 3); p.forEach((x, i) => e.push((x - x0[i]) / ASC[i] * .12)); }
      return e;
    };
    return solve(res, x0, ALO, AHI, ASC, steps);
  }
  const first = body[0], horn0 = hornAt(first.M), C0 = first.M.UpperChest.clone().multiply(Ri.UpperChest);
  const hold = {} as Record<Side, { G: T.Matrix4; f: N; x: N; elbow: T.Vector3 }>;
  for (const side of SIDES) {
    const free = grip(side), goal = horn0.clone().multiply(free.Mh), rnd = dice(3), tries: { p: N; cost: number }[] = [];
    for (let t = 0; t < 48; t++) {
      const x = [0, 0, 0, ...(side === 'Left' ? [-.3, -.9] : [.3, .9]), 20 + 90 * rnd(), -80 + 160 * rnd(), 0, 0, 0]; for (const i of [2, 3, 4]) x[i] += (rnd() - .5) * 2.6;
      const o = reach(side, first.M.UpperChest, C0, goal, x, undefined, 30), E = v3(0, 0, 0).setFromMatrixPosition(chain(side, first.M.UpperChest, o.p)[2]);
      // Elbows hang: never up beside the shoulder.
      tries.push({ p: o.p, cost: o.cost + 200 * Math.max(0, E.y - goal.elements[13] + .02) ** 2 * 100 });
    }
    tries.sort((a, b) => a.cost - b.cost);
    // Arm and fingers together, the horn standing in its place.
    const inv = horn0.clone().invert(); let best: { p: N; cost: number } | undefined;
    const res = (p: N) => { const o = chain(side, first.M.UpperChest, p), P = handOf(side, inv.clone().multiply(o[3]), fingers(side, p.slice(10))); return [...touching(side, P, p.slice(10), 1.4), p[0] * .04, p[1] * .04, p[6] * .015, p[7] * 3, p[8] * 4, p[9] * 4, ...clear(side, o, C0), ...strain(side, o)]; };
    for (const t of tries.slice(0, TRIES + 3)) { const o = solve(res, [...t.p, ...free.f], [...ALO, ...FLO], [...AHI, ...FHI], [...ASC, ...FSC], 40); if (!best || o.cost < best.cost) best = o; }
    const p = best!.p, o = chain(side, first.M.UpperChest, p), G = inv.clone().multiply(o[3]), P = handOf(side, G, fingers(side, p.slice(10)));
    hold[side] = { G, f: p.slice(10), x: p.slice(0, 10), elbow: v3(0, 0, 0).setFromMatrixPosition(o[2]).applyMatrix4(C0.clone().invert()) };
    console.log(who, side, 'free', free.cost.toFixed(1), 'cost', best!.cost.toFixed(1), 'pads mm', FN.slice(0, 3).map((f, k) => (pad(P, `${side}${f}Distal`).distanceTo(KEYS[side][k].p) * 1e3).toFixed(1)).join(' '), 'thumb', (pad(P, side + 'ThumbDistal').distanceTo(THUMB[side].p) * 1e3).toFixed(1),
      'shoulder', p.slice(0, 2).map((x) => x.toFixed(0)).join(), 'bend', p[5].toFixed(0), 'twist', p[6].toFixed(0), 'wrist', p.slice(7, 10).map((x) => (x / D).toFixed(0)).join(), 'curl', p.slice(10, 22).map((x) => x.toFixed(0)).join(), 'thumb', p.slice(22).map((x) => x.toFixed(0)).join());
  }

  { // The horn in the right hand's bone.
    const q = new T.Quaternion(), p = v3(0, 0, 0); hold.Right.G.clone().invert().decompose(p, q, v3(0, 0, 0)); fit.at = p.toArray(); fit.turn = q.toArray();
    console.log(who, 'fit', JSON.stringify(fit, (_, v) => typeof v === 'number' ? +v.toFixed(4) : v)); }
  const names = Object.keys(bones).filter((n) => body[0].q[n] || TRUNK.includes(n) || /^(Left|Right)(Shoulder|UpperArm|LowerArm|Hand)$/.test(n) || /^(Left|Right)(Index|Middle|Ring|Little|Thumb)/.test(n));
  const out: Record<string, N> = Object.fromEntries(names.map((n) => [n, []])), hips: N = [], horn: N[] = [], off: N[] = [], seen = { Left: [], Right: [] } as Record<Side, ReturnType<typeof joints>[]>;
  for (const [k, { q, hips: h, M }] of body.entries()) {
    const t = k / FPS, H = hornAt(M), C = M.UpperChest.clone().multiply(Ri.UpperChest), all = { ...q };
    for (const side of SIDES) {
      const it = hold[side], goal = H.clone().multiply(it.G);
      it.x = reach(side, M.UpperChest, C, goal, it.x, it.elbow.clone().applyMatrix4(C)).p;
      const o = chain(side, M.UpperChest, it.x), r = arm(side, it.x), a = v3(0, 0, 0).setFromMatrixPosition(o[3]).distanceTo(v3(0, 0, 0).setFromMatrixPosition(goal)) * 1e3; off.push([a]); seen[side].push(joints(side, o));
      for (const n of ARM) all[side + n] = local(side + n, r[n]);
      // The keys go up and down as on the santas Xer approved: their curl at this moment.
      const f = it.f.slice(), base = (n: string) => 2 * Math.acos(Math.min(1, Math.abs(swayed(n, t).dot(swayed(n, 0))))) / D;
      FN.slice(0, 3).forEach((name, j) => { const lift = Math.min(9, base(`${side}${name}Proximal`)); f[j * 3] -= lift; f[j * 3 + 2] -= lift * .55; });
      for (const [n, turn] of Object.entries(fingers(side, f))) all[n] = local(n, turn);
    }
    for (const n of names) { const v = all[n].toArray(), was = out[n].slice(-4); out[n].push(...(was.length && was[0] * v[0] + was[1] * v[1] + was[2] * v[2] + was[3] * v[3] < 0 ? v.map((x) => -x) : v).map((x) => +x.toFixed(6))); }
    hips.push(...(h ?? L.Hips.p.toArray())); horn.push(H.elements.map((x) => +x.toFixed(6)));
  }
  console.log(who, 'worst', SIDES.map((side) => `${side} ` + (['bend', 'side', 'hinge'] as const).map((k) => `${k} ${Math.min(...seen[side].map((j) => j[k])).toFixed(0)}..${Math.max(...seen[side].map((j) => j[k])).toFixed(0)}`).join(' ')).join(' | '));
  console.log(who, 'lips', lip.toArray().map((x) => x.toFixed(3)).join(), 'hand off the horn, worst mm', Math.max(...off.flat()).toFixed(1));
  // The horn rides on the head: how it sits there when they play, and how far it moves off that.
  writeFileSync(`${OUT}/${who}.json`, JSON.stringify({ fps: FPS, frames, bones: out, hips, horn, fit }));
}
