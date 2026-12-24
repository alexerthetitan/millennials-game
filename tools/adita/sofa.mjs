// M-103: Adiță's way from the lift to the sofa, and how he sits there: a real walk, a real sitting down and hands that rest on his knees, in place of
// the keys made by hand. Rewrites the clip LiftScene in shared/adita/moves.glb from FROM on; everything before it stays as it is.
//   the walk        Adita_Walk, of M-067's files (it had no place in the game)
//   sitting         SitDown and SitIdle of Alex (shared/players), turned bone by bone onto his skeleton
//   the feet        stand still while they carry him: each step is put where it lands (legs of two bones, solved)
// Run: node tools/adita/sofa.mjs, after every `node tools/moves/pack.mjs adita` (needs `npm install` in tools/gltf, `basisu` not). Prints his way for
// LIFT_WAY (shared/adita/story.ts) and how far a standing foot slides. Running it twice changes nothing more.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { dedup, prune, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const WALK = process.env.WALK ?? join(homedir(), 'Desktop/Brain/Xer/Projects/Millennials/Handoff/Task 67 files/clips/Adita.glb');
const FILE = join(repo, 'shared/adita/moves.glb'), FPS = 30;
/** Seconds: the old clip ends (over BLEND), he is at the sofa, he starts down, he is down, he nods off, he sleeps. */
const FROM = 11.3, BLEND = .45, THERE = 14.75, DOWN = 14.95, SAT = 16, NOD = 16.7, SLEEP = 18.1, END = 20;
/** Metres in the clip's own space (the lift's middle, z towards the landing). Yaw 0 looks along +z. */
const SEAT = { x: -1, z: 2.41, hips: .535 }, FEET = { z: 1.965, half: .15, out: .14 };
/** His way: where he stands, two points that pull the curve, where he ends in front of the seat. */
const WAY = [[-.01, .44], [-.12, 1.02], [-.28, 1.62], [-1, 1.93]].map(([x, z]) => new THREE.Vector3(x, 0, z));

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

function skeleton(root) {
  const made = new Map(root.listNodes().map((n) => { const o = new THREE.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); return [n, o]; }));
  const top = new THREE.Group();
  for (const n of made.keys()) for (const child of n.listChildren()) made.get(n).add(made.get(child));
  for (const o of made.values()) if (!o.parent) top.add(o);
  top.updateMatrixWorld(true);
  const bones = Object.fromEntries([...made.values()].map((o) => [o.name, o]));
  return { top, bones, rest: Object.fromEntries(Object.entries(bones).map(([name, o]) => [name, o.getWorldQuaternion(Q())])), tall: bones.Hips.getWorldPosition(V()).y };
}
function reader(root, name) {
  const clip = root.listAnimations().find((it) => it.getName() === name);
  if (!clip) throw new Error(`no clip ${name}`);
  const tracks = clip.listChannels().filter((c) => c.getTargetPath() !== 'scale').map((c) => {
    const times = c.getSampler().getInput().getArray(), out = c.getSampler().getOutput();
    return { bone: c.getTargetNode().getName(), turn: c.getTargetPath() === 'rotation', times, keys: Array.from({ length: out.getCount() }, (_, i) => out.getElement(i, [])) };
  });
  const a = Q(), b = Q();
  return { long: Math.max(...tracks.map((t) => t.times.at(-1))), tracks, /** Sets `bones` as they are at `t`. */ set(bones, t) {
    for (const { bone, turn, times, keys } of tracks) {
      const o = bones[bone];
      if (!o || !turn && bone !== 'Hips') continue;
      let i = 0;
      while (i < times.length - 2 && times[i + 1] <= t) i++;
      const j = Math.min(i + 1, keys.length - 1), k = j === i ? 0 : clamp((t - times[i]) / (times[j] - times[i]));
      if (turn) o.quaternion.copy(a.fromArray(keys[i]).normalize().slerp(b.fromArray(keys[j]).normalize(), k));
      else o.position.fromArray(keys[i].map((v, c) => v + (keys[j][c] - v) * k));
    }
  } };
}

const doc = await io.read(FILE), moves = doc.getRoot();
const him = skeleton((await io.read(join(repo, 'shared/adita/phone/adita.glb'))).getRoot());
const alex = skeleton((await io.read(join(repo, 'shared/players/tv/alex.glb'))).getRoot()), alexMoves = (await io.read(join(repo, 'shared/players/moves/alex.glb'))).getRoot();
const old = reader(moves, 'LiftScene'), walk = reader((await io.read(WALK)).getRoot(), 'Adita_Walk'), sitDown = reader(alexMoves, 'SitDown'), sitIdle = reader(alexMoves, 'SitIdle');
const { bones, top } = him;
const FINGER = /(Thumb|Index|Middle|Ring|Little)(Proximal|Intermediate|Distal)$/, ARM = /(Shoulder|UpperArm|LowerArm|Hand)$/;
const BODY = Object.keys(bones).filter((name) => old.tracks.some((t) => t.bone === name) && !FINGER.test(name));

/** A pose: every bone's own turn, the hips' place. */
const take = () => ({ turns: new Map(BODY.map((name) => [name, bones[name].quaternion.clone()])), hips: bones.Hips.position.clone() });
const put = (pose) => { for (const [name, q] of pose.turns) bones[name].quaternion.copy(q); bones.Hips.position.copy(pose.hips); top.updateMatrixWorld(true); };
const mix = (a, b, k) => ({ turns: new Map(BODY.map((name) => [name, a.turns.get(name).clone().slerp(b.turns.get(name), typeof k === 'function' ? k(name) : k)])), hips: a.hips.clone().lerp(b.hips, typeof k === 'function' ? k('Hips') : k) });
const own = (clip, t) => { clip.set(bones, t); return take(); };
/** Alex's pose on his bones: each bone turned from its rest as Alex's is from his, in the body's own axes. */
function borrowed(clip, t) {
  clip.set(alex.bones, t);
  alex.top.updateMatrixWorld(true);
  const parent = Q(), all = new Map();
  (function down(o) {
    if (bones[o.name] === o && BODY.includes(o.name) && alex.bones[o.name]) {
      const world = alex.bones[o.name].getWorldQuaternion(Q()).multiply(alex.rest[o.name].clone().invert()).multiply(him.rest[o.name]);
      o.quaternion.copy(o.parent.getWorldQuaternion(parent).invert().multiply(world));
    }
    o.updateMatrixWorld(true);
    o.children.forEach(down);
  })(him.top);
  bones.Hips.position.copy(alex.bones.Hips.position).multiplyScalar(him.tall / alex.tall);
  return { ...take(), all };
}
/** The whole body set down at (x, z), turned by yaw. */
const placed = (pose, x, z, yaw) => {
  const q = Q().setFromAxisAngle(UP, yaw), hips = pose.hips.clone().applyQuaternion(q);
  return { turns: new Map([...pose.turns, ['Hips', q.clone().multiply(pose.turns.get('Hips'))]]), hips: hips.add({ x, y: 0, z }) };
};

// ── When a foot carries him: while its ankle is low ───────────────────────────────────────────────
const SIDES = ['Left', 'Right'], cycle = walk.long, N = 80;
const low = {}, at = V();
let stride = 0;
for (const side of SIDES) {
  const track = Array.from({ length: N }, (_, i) => { put(own(walk, i / N * cycle)); bones[side + 'Foot'].getWorldPosition(at); return at.clone(); });
  const back = track.map((p, i) => (track[(i + 1) % N].z - p.z) * N / cycle);
  // On the floor the foot goes straight back under him.
  const speeds = [...back].sort((a, b) => a - b), pace = -speeds[Math.floor(N * .25)];
  low[side] = back.map((v) => v < -pace * .45);
  stride += pace * cycle / 2;
}
const bezier = new THREE.CubicBezierCurve3(...WAY), length = bezier.getLength();
console.log('walk', cycle.toFixed(2), 's, its own pace', (stride / cycle).toFixed(2), 'm/s; way', length.toFixed(2), 'm; his pace', (length / (THERE - FROM)).toFixed(2), 'm/s');

const start = own(old, FROM);
put(start);
const facing = (name) => { const f = V().set(0, 0, 1).applyQuaternion(bones[name].getWorldQuaternion(Q()).multiply(him.rest[name].clone().invert())); return Math.atan2(f.x, f.z); };
const yaw0 = facing('Hips'), foot0 = Object.fromEntries(SIDES.map((side) => [side, { at: bones[side + 'Foot'].getWorldPosition(V()), yaw: facing(side + 'Foot') }]));
const seated = Object.fromEntries(SIDES.map((side, i) => [side, { at: new THREE.Vector3(SEAT.x + (i ? 1 : -1) * FEET.half, 0, FEET.z), yaw: Math.PI + (i ? -1 : 1) * FEET.out }]));
/** Every second of his way: he sets off and stops softly; he turns with the curve and, over the last steps, his back to the sofa. */
const along = (t) => { const u = clamp((t - FROM - .15) / (THERE - FROM - .15)); return u < .15 ? u * u / .3 / .85 * 1 : u > .85 ? 1 - (1 - u) ** 2 / .3 / .85 : (u - .075) / .85; };
function root(t) {
  const u = clamp(along(t)), p = bezier.getPointAt(u), d = bezier.getTangentAt(Math.min(u, .999));
  let heading = Math.atan2(d.x, d.z);
  heading = yaw0 + (heading - yaw0) * smooth(0, .25, u);
  return { x: p.x, z: p.z, yaw: heading + (-Math.PI - heading) * smooth(.62, 1, u) };
}
/** He keeps stepping while he turns on the spot, so his feet go by the clock. Begins as the left foot lifts. */
const lift = (side) => { for (let i = 0; i < N; i++) if (low[side][i] && !low[side][(i + 1) % N]) return i / N * cycle; };
const phase = (t) => (lift('Left') - .02 + Math.max(0, t - FROM - .1) + cycle * 4) % cycle;

const knees = borrowed(sitIdle, 0);
/** Before the feet are put right. */
function raw(t) {
  if (t <= FROM) return own(old, t);
  const r = root(t), going = placed(own(walk, phase(t)), r.x, r.z, r.yaw);
  // The walk's end melts into the way down; his arms go straight to his knees.
  const k = smooth(THERE - .1, DOWN + .45, t), s = clamp((t - DOWN) / (SAT - DOWN)) * (sitDown.long - .39) + .39;
  let pose = going;
  if (t > THERE - .1) {
    const down = borrowed(sitDown, Math.min(sitDown.long, s)), sat = borrowed(sitIdle, clamp(t - SAT, 0, 100) % sitIdle.long), over = smooth(SAT - .35, SAT + .25, t);
    // Both in the seat's own place: SitDown ends .236 m behind where it began.
    down.hips.z += .236 * him.tall / alex.tall;
    down.hips.y += (SEAT.hips - .56 * him.tall / alex.tall) * smooth(DOWN, SAT, t);
    sat.hips.y = SEAT.hips;
    const seat = mix(down, sat, over), arms = smooth(DOWN - .1, SAT - .1, t);
    pose = mix(going, placed(seat, SEAT.x, SEAT.z, Math.PI), k);
    // Turned with him (the chest), so by their own turns.
    for (const name of BODY) if (ARM.test(name)) pose.turns.set(name, going.turns.get(name).clone().slerp(knees.turns.get(name), arms));
  }
  return t < FROM + BLEND ? mix(own(old, FROM), pose, smooth(FROM, FROM + BLEND, t)) : pose;
}

// ── The steps ───────────────────────────────────────────────────────────────────────────────────────
const frames = Array.from({ length: Math.round((END - FROM) * FPS) + 1 }, (_, i) => FROM + i / FPS), poses = frames.map(raw);
const feet = {}, stands = {};
for (const side of SIDES) {
  const track = poses.map((pose) => { put(pose); return { at: bones[side + 'Foot'].getWorldPosition(V()), yaw: facing(side + 'Foot') }; });
  const on = frames.map((t) => t < FROM + .1 || t >= THERE || low[side][Math.floor(phase(t) / cycle * N) % N]);
  // A step so short that it is none (just before he stops) is left out.
  const runs = [];
  on.forEach((v, i) => { if (v && !on[i - 1]) runs.push([i, i]); if (v) runs.at(-1)[1] = i; });
  for (let i = runs.length - 1; i > 0; i--) if (runs[i][0] - runs[i - 1][1] < 6) { runs[i - 1][1] = runs[i][1]; runs.splice(i, 1); }
  const locks = runs.map(([a, b], i) => i === 0 ? foot0[side] : i === runs.length - 1 ? seated[side] : track[Math.round((a + b) / 2)]);
  const near = (y, to) => y + 2 * Math.PI * Math.round((to - y) / (2 * Math.PI)), delta = (lock, i) => ({ x: lock.at.x - track[i].at.x, z: lock.at.z - track[i].at.z, yaw: near(lock.yaw, track[i].yaw) - track[i].yaw });
  stands[side] = (i) => runs.some(([a, b]) => i > a && i <= b);
  feet[side] = track.map((_, i) => {
    const r = runs.findIndex(([a, b]) => i >= a && i <= b);
    if (r >= 0) return delta(locks[r], i);
    const n = runs.findIndex(([a]) => a > i), from = delta(locks[n - 1], runs[n - 1][1]), to = delta(locks[n], runs[n][0]), k = smooth(runs[n - 1][1], runs[n][0], i);
    return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, yaw: from.yaw + (to.yaw - from.yaw) * k };
  });
  console.log(side, 'steps', runs.map(([a, b], i) => `${frames[a].toFixed(2)}-${frames[b].toFixed(2)} (${locks[i].at.x.toFixed(2)}, ${locks[i].at.z.toFixed(2)})`).join('  '));
}

/** The leg solved for its ankle at `goal`: the knee keeps its own side. */
function reach(side, goal, foot) {
  const [upper, lower, end] = ['UpperLeg', 'LowerLeg', 'Foot'].map((part) => bones[side + part]);
  const a = upper.getWorldPosition(V()), b = lower.getWorldPosition(V()), c = end.getWorldPosition(V());
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c), way = goal.clone().sub(a), far = Math.min(way.length(), (l1 + l2) * .9985);
  way.normalize();
  const knee = b.clone().sub(a);
  // Its bend, as the pose has it, square to the new line; ahead of him when the leg is straight.
  const ahead = V().set(0, 0, 1).applyQuaternion(bones.Hips.getWorldQuaternion(Q()).multiply(him.rest.Hips.clone().invert()));
  const pole = knee.clone().addScaledVector(c.clone().sub(a).normalize(), -knee.dot(c.clone().sub(a).normalize())).addScaledVector(ahead, .04);
  pole.addScaledVector(way, -pole.dot(way)).normalize();
  const cos = clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1), at2 = a.clone().addScaledVector(way, l1 * cos).addScaledVector(pole, l1 * Math.sqrt(1 - cos * cos));
  const aim = (o, from, to) => {
    const world = o.getWorldQuaternion(Q()).premultiply(Q().setFromUnitVectors(from.normalize(), to.normalize()));
    o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(world));
    o.updateMatrixWorld(true);
  };
  aim(upper, knee, at2.clone().sub(a));
  aim(lower, end.getWorldPosition(V()).sub(lower.getWorldPosition(V())), a.clone().addScaledVector(way, far).sub(lower.getWorldPosition(V())));
  end.quaternion.copy(end.parent.getWorldQuaternion(Q()).invert().multiply(foot));
  end.updateMatrixWorld(true);
  return way.length() && goal.distanceTo(end.getWorldPosition(V()));
}
const turn = (name, axis, degrees) => {
  const o = bones[name], world = o.getWorldQuaternion(Q()).premultiply(Q().setFromAxisAngle(axis, degrees * Math.PI / 180));
  o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(world));
  o.updateMatrixWorld(true);
};
// Facing -z: forward is a turn about -x, to his right shoulder one about -z… his head sinks to his right.
const FORWARD = new THREE.Vector3(-1, 0, 0), ASIDE = new THREE.Vector3(0, 0, -1);
let missed = 0, slid = 0;
const past = {}, done = frames.map((t, i) => {
  put(poses[i]);
  // He sinks back into the sofa, his head comes down in two nods.
  const sleep = smooth(NOD, SLEEP, t), nod = .55 * smooth(NOD - .1, NOD + .45, t) - .2 * smooth(NOD + .45, NOD + .8, t) + .65 * smooth(NOD + .8, SLEEP, t);
  turn('Spine', FORWARD, -7 * sleep); turn('Chest', FORWARD, 3 * sleep); turn('Chest', ASIDE, 3 * sleep); turn('UpperChest', FORWARD, 5 * sleep);
  turn('Neck', FORWARD, 14 * nod); turn('Neck', ASIDE, 5 * nod); turn('Head', FORWARD, 20 * nod); turn('Head', ASIDE, 8 * nod);
  for (const side of SIDES) {
    const d = feet[side][i], end = bones[side + 'Foot'], goal = end.getWorldPosition(V());
    const foot = end.getWorldQuaternion(Q()).premultiply(Q().setFromAxisAngle(UP, d.yaw));
    goal.x += d.x;
    goal.z += d.z;
    missed = Math.max(missed, reach(side, goal, foot));
    const now = end.getWorldPosition(V()), was = past[side];
    if (was && stands[side](i)) slid = Math.max(slid, Math.hypot(now.x - was.x, now.z - was.z) * FPS);
    past[side] = now;
  }
  return take();
});
console.log('a foot misses its place by at most', (missed * 100).toFixed(1), 'cm; a standing foot moves at most', (slid * 100).toFixed(1), 'cm/s');
console.log('way', [0, .25, .5, .75, 1].map((u) => bezier.getPointAt(u)).map((p) => `{ x: ${(9.35 + p.x).toFixed(2)}, z: ${(10.33 + p.z).toFixed(2)} }`).join(', '));

// ── Into the clip ───────────────────────────────────────────────────────────────────────────────────
const clip = moves.listAnimations().find((it) => it.getName() === 'LiftScene'), buffer = moves.listBuffers()[0];
const before = Array.from({ length: Math.round(FROM * FPS) }, (_, i) => i / FPS), times = Float32Array.from([...before, ...frames]);
// The fingers as they hang while he stands, before he points.
const fingers = (() => { old.set(bones, process.env.FINGERS ? Number(process.env.FINGERS) : 6); return new Map(Object.keys(bones).filter((n) => FINGER.test(n)).map((n) => [n, bones[n].quaternion.clone()])); })();
const oldTurns = before.map((t) => { old.set(bones, t); return new Map(Object.keys(bones).map((n) => [n, n === 'Hips' ? [bones.Hips.quaternion.clone(), bones.Hips.position.clone()] : [bones[n].quaternion.clone()]])); });
old.set(bones, FROM);
const heldAt = new Map([...fingers.keys()].map((n) => [n, bones[n].quaternion.clone()]));
for (const channel of clip.listChannels()) {
  const name = channel.getTargetNode().getName(), path = channel.getTargetPath();
  if (path === 'scale' || path === 'translation' && name !== 'Hips') continue;
  const out = [];
  if (path === 'translation') { for (const o of oldTurns) out.push(...o.get(name)[1].toArray()); for (const pose of done) out.push(...pose.hips.toArray()); }
  else {
    let last;
    const push = (q) => { if (last && last.dot(q) < 0) q = q.clone().set(-q.x, -q.y, -q.z, -q.w); out.push(...q.toArray()); last = q; };
    for (const o of oldTurns) push(o.get(name)[0]);
    frames.forEach((t, i) => push(done[i].turns.get(name) ?? heldAt.get(name).clone().slerp(fingers.get(name), smooth(FROM, FROM + BLEND, t))));
  }
  const sampler = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer))
    .setOutput(doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(Float32Array.from(out)).setBuffer(buffer));
  clip.addSampler(sampler);
  channel.setSampler(sampler);
}
const used = new Set(clip.listChannels().map((channel) => channel.getSampler()));
for (const sampler of clip.listSamplers()) if (!used.has(sampler)) sampler.dispose();
if (process.env.DRY) process.exit();
const tracks = moves.listAnimations().map((it) => it.listChannels().length);
await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-5 }), dedup(), prune({ keepLeaves: true }));
if (moves.listAnimations().some((it, i) => it.listChannels().length !== tracks[i])) throw new Error('a track is gone');
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(process.env.OUT ?? FILE, doc);
