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
import { AHI, ALO, ASC, dice, FHI, FLO, FN, FSC, limbs, rot, rv, S, SIDES, solve, v3, X, Y, Zn, type N, type Side } from './arms.ts';

const SRC = process.env.SRC ?? 'logs/m126/src', OUT = process.env.OUT ?? 'logs/m126/clips', D = Math.PI / 180;
/** The clip: up to the lips (ITEMS.saxLead), then 8 beats of the carol. The santa whose sway it is, from this frame on. */
const LEAD = 1, SECONDS = LEAD + 5.2, FPS = 30, FROM = +(process.env.FROM ?? 60), WHO = process.env.SANTA ?? 'slab';
const santa = JSON.parse(readFileSync(`${SRC}/santa_playing.json`, 'utf8'))[WHO] as { fps: number; n: number; bones: string[]; q: number[] };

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


mkdirSync(OUT, { recursive: true });
for (const who of (process.argv.length > 2 ? process.argv.slice(2) : ['klax', 'alex', 'rada', 'marica']) as Character[]) {
  const { scene } = await load(PLAYER_MODELS[who].tv), moves = (await load(MOVE_FILES[who])).animations, klax = (await load(PLAYER_MODELS.klax.phone)).scene;
  scene.updateMatrixWorld(true);
  const bones: Record<string, T.Object3D> = {}; scene.traverse((o) => { if ((o as T.Bone).isBone) bones[o.name] = o; });
  const { R, RQ, L, Ri, at0, local, place, fingers, handOf, ARM, arm, chain, joints, strain } = limbs(bones);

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
  /** His neck and head dip and turn this much of the way: seen from the cameras the whole of it hides neck or face. */
  const CALM: Record<string, number> = { Neck: .5, Head: .45 };
  const TRUNK = ['Spine', 'Chest', 'UpperChest', 'Neck', 'Head'];
  const track = (bone: string, what: string, t: number) => { const it = idle.tracks.find((x) => x.name === `${bone}.${what}`); return it ? Array.from((it as any).createInterpolant().evaluate(t % idle.duration) as N) : undefined; };
  const body = Array.from({ length: frames }, (_, k) => {
    const t = k / FPS, q: Record<string, T.Quaternion> = {}, hips = track('Hips', 'position', t);
    for (const n in bones) { const it = /^(Hips|(Left|Right)(UpperLeg|LowerLeg|Foot|Toes))$/.test(n) ? track(n, 'quaternion', t) : undefined; if (it) q[n] = new T.Quaternion().fromArray(it); }
    for (const n of TRUNK) q[n] = L[n].q.clone().multiply(krest[n].clone().invert()).multiply(krest[n].clone().slerp(swayed(n, t), CALM[n] ?? 1));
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
      FN.slice(0, 3).forEach((name, j) => { const lift = Math.min(20, base(`${side}${name}Proximal`) * 1.8) * T.MathUtils.smoothstep(t, LEAD - .1, LEAD + .1); f[j * 3] -= lift; f[j * 3 + 2] -= lift * .55; });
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
