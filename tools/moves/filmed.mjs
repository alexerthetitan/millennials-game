// Filmed people (CMU .bvh files; free to use: github.com/una-dinosauria/cmu-mocap) laid on our models' bones and written into their moves
// files, a clip for each: tug.mjs, shove.mjs, fall.mjs (M-115a), door.mjs, race.mjs (M-131), act1.mjs (M-130). `CMU`: the folder with the .bvh files.
// Needs `npm install` in tools/gltf, or GLTF=<such a folder>.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';
export const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
export const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { prune } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** Seconds of the film, and the moment that stands at 0; the film's units are inches of another size. */
const FPS = 30, UNIT = .056444;
const BONES = { Hips: 'Hips', LowerBack: 'Spine', Spine: 'Chest', Spine1: 'UpperChest', Neck: 'Neck', Head: 'Head',
  ...Object.fromEntries(['Left', 'Right'].flatMap((s) => [['Shoulder', 'Shoulder'], ['Arm', 'UpperArm'], ['ForeArm', 'LowerArm'], ['Hand', 'Hand'], ['UpLeg', 'UpperLeg'], ['Leg', 'LowerLeg'], ['Foot', 'Foot'], ['ToeBase', 'Toes']].map(([a, b]) => [s + a, s + b]))) };

export function film(name) {
  const { skeleton, clip } = new BVHLoader().parse(readFileSync(join(process.env.CMU, name + '.bvh'), 'utf8')), root = new THREE.Group(), mixer = new THREE.AnimationMixer(skeleton.bones[0]);
  root.scale.setScalar(UNIT); root.add(skeleton.bones[0]); mixer.clipAction(clip).play();
  const bones = Object.fromEntries(skeleton.bones.map((bone) => [bone.name, bone])), to = (t) => { mixer.setTime(t); root.updateMatrixWorld(true); };
  // Its first frame is the T-pose, looking along z.
  to(0);
  const rest = Object.fromEntries(Object.entries(bones).map(([key, bone]) => [key, bone.getWorldQuaternion(new THREE.Quaternion())]));
  return { bones, rest, to, tall: at(bones.Hips).y, at: (key) => at(bones[key]) };
}
const at = (bone) => bone.getWorldPosition(new THREE.Vector3());
/** The way from one's hips to the other's at that moment. */
export function toward(actor, other, middle) {
  actor.to(middle); other.to(middle);
  const d = other.at('Hips').sub(actor.at('Hips'));
  return Math.atan2(-d.z, d.x);
}
/** The way the chest looks. */
export function ahead(actor, middle) {
  actor.to(middle);
  const d = actor.at('LeftArm').sub(actor.at('RightArm')).cross(new THREE.Vector3(0, 1, 0));
  return Math.atan2(-d.z, d.x);
}

async function skeleton(file) {
  const doc = await io.read(join(repo, file)), bones = {}, root = new THREE.Object3D();
  const walk = (node, parent) => {
    const it = new THREE.Object3D();
    it.name = node.getName();
    it.position.fromArray(node.getTranslation()); it.quaternion.fromArray(node.getRotation()); it.scale.fromArray(node.getScale());
    parent.add(it);
    bones[it.name] ??= it;
    for (const child of node.listChildren()) walk(child, it);
  };
  for (const node of doc.getRoot().listScenes()[0].listChildren()) walk(node, root);
  root.updateMatrixWorld(true);
  return { root, bones, rest: Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, bone.getWorldQuaternion(new THREE.Quaternion())])), tall: at(bones.Hips).y };
}

/** The thigh rolls about its own length until the shin, which stays as it is, lies where that knee folds to: backward. */
function hinge({ bones, rest }, side, i, turns) {
  const thigh = bones[side + 'UpperLeg'], shin = bones[side + 'LowerLeg'], q = () => new THREE.Quaternion();
  const along = at(shin).sub(at(thigh)).normalize(), down = at(bones[side + 'Foot']).sub(at(shin)).normalize(), folds = new THREE.Vector3(0, 0, -1).applyQuaternion(thigh.getWorldQuaternion(q()).multiply(rest[thigh.name].clone().invert()));
  for (const v of [down, folds]) v.addScaledVector(along, -v.dot(along));
  // A leg nearly straight says nothing of it.
  const sure = THREE.MathUtils.smoothstep(down.length(), .15, .5), off = Math.atan2(folds.clone().cross(down).dot(along), folds.dot(down)) * sure, was = shin.getWorldQuaternion(q());
  thigh.quaternion.copy(thigh.parent.getWorldQuaternion(q()).invert().multiply(q().setFromAxisAngle(along, off)).multiply(thigh.getWorldQuaternion(q())));
  thigh.updateMatrixWorld(true);
  shin.quaternion.copy(thigh.getWorldQuaternion(q()).invert().multiply(was));
  shin.updateMatrixWorld(true);
  for (const bone of [thigh, shin]) { const all = turns.get(bone.name), last = q().fromArray(all, Math.max(0, i * 4 - 4)); if (i && bone.quaternion.dot(last) < 0) bone.quaternion.set(...bone.quaternion.toArray().map((n) => -n)); bone.quaternion.toArray(all, i * 4); }
}
/** Degrees an elbow folds, and past it no more. */
const FOLD = 146;
function unfold({ bones }, side, i, turns) {
  const upper = bones[side + 'UpperArm'], lower = bones[side + 'LowerArm'], hand = bones[side + 'Hand'], q = () => new THREE.Quaternion();
  const a = at(lower).sub(at(upper)).normalize(), b = at(hand).sub(at(lower)).normalize(), folded = a.angleTo(b) * 180 / Math.PI;
  if (folded <= FOLD) return;
  const less = q().setFromAxisAngle(a.clone().cross(b).normalize(), (FOLD - folded) * Math.PI / 180);
  lower.quaternion.copy(upper.getWorldQuaternion(q()).invert().multiply(less).multiply(lower.getWorldQuaternion(q())));
  lower.updateMatrixWorld(true);
  const all = turns.get(lower.name), last = q().fromArray(all, Math.max(0, i * 4 - 4));
  if (i && lower.quaternion.dot(last) < 0) lower.quaternion.set(...lower.quaternion.toArray().map((n) => -n));
  lower.quaternion.toArray(all, i * 4);
}
/** A bone's turns evened out over `soft` pictures on either side: a suit's jumps, not the person's. */
function even(all, soft) {
  const was = all.slice(), q = new THREE.Quaternion(), sum = new THREE.Vector4(), count = all.length / 4;
  for (let i = 0; i < count; i++) {
    sum.set(0, 0, 0, 0);
    for (let k = -soft; k <= soft; k++) { q.fromArray(was, THREE.MathUtils.clamp(i + k, 0, count - 1) * 4); sum.addScaledVector(new THREE.Vector4(q.x, q.y, q.z, q.w), soft + 1 - Math.abs(k)); }
    sum.normalize().toArray(all, i * 4);
  }
}
/** Degrees a hand may turn on its forearm. */
const TURN = 75;
function unwind({ bones, rest }, side, all) {
  const hand = bones[side + 'Hand'], axis = hand.position.clone().normalize(), home = rest[side + 'LowerArm'].clone().invert().multiply(rest[side + 'Hand']).invert(), q = new THREE.Quaternion(), d = new THREE.Quaternion(), angles = [];
  for (let i = 0; i < all.length / 4; i++) {
    d.fromArray(all, i * 4).multiply(home);
    let a = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
    const last = angles.at(-1) ?? 0;
    a -= Math.round((a - last) / (2 * Math.PI)) * 2 * Math.PI;
    angles.push(a);
  }
  const most = Math.max(...angles.map(Math.abs)), max = TURN * Math.PI / 180;
  console.log(`  ${side}Hand turned up to ${(most * 180 / Math.PI).toFixed(0)} degrees on its forearm`);
  if (most > max) angles.forEach((a, i) => q.setFromAxisAngle(axis, a * (max / most - 1)).multiply(d.fromArray(all, i * 4)).toArray(all, i * 4));
}

/** Seconds of the film, and MIDDLE, the moment that stands at 0.
 *  `lies`: the feet leave the floor: it is where they stood at the start. `tip`: how far before the toes' joint the shoe touches the
 *  floor (a sandal deep in a squat: less, its tip turns up). `joints`: the film's own turns of a thigh and a hand about their length are
 *  not believed past what a joint does (deep down, the suit slides): the thigh is rolled to where its knee folds, a hand's turn on its
 *  forearm is made smaller, all of the clip alike.
 *  `course`: a run round a corner, on the spot: every frame by where it is on its way then, and the way it goes there (evened out).
 *  `low`: a leg kept lower than the film's, as { LeftUpperLeg: [[seconds, degrees], ...] }.
 *  `soft`: arms and hands evened out over so many pictures before and after.
 *  `pitch`: all of it, floor and all, leant back about where it stands (radians).
 *  `spread`: both whole arms turned outwards (radians), for shoulders narrower than the person's; or `left`, `right`. `fps`: pictures of the film kept a second. `line`: the way to the other, in the film. `mirror`: left for right, and the other way round the line. */
export async function lay(actor, model, file, name, { FROM, TO, MIDDLE, line, mirror = false, fps = FPS, spread = 0, left = spread, right = spread, roll = false, spot = false, floor, lands = false, lies = false, joints = false, course = false, soft = 0, tip = .07, pitch = 0, low }) {
  const it = await skeleton(model), y = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion().setFromAxisAngle(y, -line + Math.PI).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch)), scale = it.tall / (actor.tall - (floor ?? 0));
  const from = Object.fromEntries(Object.entries(BONES).map(([a, b]) => [mirror ? b.replace(/^(Left|Right)/, (s) => s === 'Left' ? 'Right' : 'Left') : b, a]));
  const order = []; it.root.traverse((bone) => { if (it.bones[bone.name] === bone && from[bone.name]) order.push(bone); });
  actor.to(MIDDLE);
  const middle = actor.at('Hips').setY(0), count = Math.round((TO - FROM) * fps) + 1, times = new Float32Array(count), way = new Float32Array(count * 3), turns = new Map(order.map((bone) => [bone.name, new Float32Array(count * 4)]));
  // `spot`: a run on the spot: the film's even way forward is taken out (the server moves the body), only the sway stays.
  const gone = new THREE.Vector3();
  if (spot) { actor.to(TO); gone.copy(actor.at('Hips')); actor.to(FROM); gone.sub(actor.at('Hips')).setY(0); }
  const q = new THREE.Quaternion(), out = new THREE.Quaternion(), up = new THREE.Quaternion(), hands = [], lows = [],
    // The heel behind the ankle and the tip of the shoe, on the floor as the model stands.
    soles = ['Left', 'Right'].flatMap((side) => [['Foot', -.06], ['Toes', tip]].map(([part, on]) => { const bone = it.bones[side + part]; return [bone, bone.worldToLocal(at(bone).add(new THREE.Vector3(0, 0, on)).setY(0))]; }));
  // `roll`: the film has all of an arm's roll in the wrist (a palm turned up: half a turn there). As in an arm: a quarter in the shoulder, a quarter in the elbow.
  const rolled = { Left: 0, Right: 0 }, share = { UpperArm: .25, LowerArm: .5 }, along = (bone, child) => it.bones[child].position.clone().normalize();
  const world = (name, into) => { const key = from[name]; actor.bones[key].getWorldQuaternion(into).multiply(up.copy(actor.rest[key]).invert()).premultiply(turn); if (mirror) into.set(into.x, -into.y, -into.z, into.w); return into.multiply(it.rest[name]); };
  const measure = (side, first) => {
    const lower = world(side + 'LowerArm', new THREE.Quaternion()), hand = world(side + 'Hand', new THREE.Quaternion()), rest = it.rest[side + 'LowerArm'].clone().invert().multiply(it.rest[side + 'Hand']);
    const d = lower.invert().multiply(hand).multiply(rest.invert()), a = along(side + 'LowerArm', side + 'Hand');
    let angle = 2 * Math.atan2(d.x * a.x + d.y * a.y + d.z * a.z, d.w);
    const near = first ? 0 : rolled[side];
    angle += Math.round((near - angle) / (2 * Math.PI)) * 2 * Math.PI;
    rolled[side] = angle;
  };
  const along2 = (t) => { const mid = new THREE.Vector3(); for (let k = -8; k <= 8; k++) { actor.to(Math.max(.02, t + k * .02)); mid.add(actor.at('Hips').setY(0)); } return mid.divideScalar(17); };
  for (let i = 0; i < count; i++) {
    times[i] = i / fps;
    if (course) { const t = FROM + times[i], d = along2(t + .1).sub(along2(t - .1)); middle.copy(along2(t)); turn.setFromAxisAngle(y, -(Math.atan2(-d.z, d.x) - Math.PI / 2) + Math.PI); }
    actor.to(FROM + times[i]);
    const p = actor.at('Hips').addScaledVector(gone, -(FROM + times[i] - MIDDLE) / (TO - FROM)).sub(middle).applyQuaternion(turn).multiplyScalar(scale);
    if (mirror) p.x *= -1;
    if (roll) for (const side of ['Left', 'Right']) measure(side, !i);
    it.bones.Hips.position.copy(it.bones.Hips.parent.worldToLocal(p));
    it.bones.Hips.position.toArray(way, i * 3);
    for (const bone of order) {
      actor.bones[from[bone.name]].getWorldQuaternion(q).multiply(up.copy(actor.rest[from[bone.name]]).invert()).premultiply(turn);
      if (mirror) q.set(q.x, -q.y, -q.z, q.w);
      if ((left || right) && /(Upper|Lower)Arm$|Hand$/.test(bone.name)) q.premultiply(out.setFromAxisAngle(y, bone.name.startsWith('Left') ? left : -right));
      const sinks = low?.[bone.name], next = sinks?.findIndex(([t]) => t > times[i]);
      if (sinks) { const [a, b] = next < 1 ? [sinks.at(next), sinks.at(next)] : [sinks[next - 1], sinks[next]], u = THREE.MathUtils.smoothstep(times[i], a[0], Math.max(a[0] + 1e-6, b[0])); q.premultiply(out.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (a[1] + (b[1] - a[1]) * u) * Math.PI / 180)); }
      q.multiply(it.rest[bone.name]);
      const part = roll && /^(Left|Right)(UpperArm|LowerArm)$/.exec(bone.name);
      if (part) q.multiply(out.setFromAxisAngle(along(bone.name, part[1] + (part[2] === 'UpperArm' ? 'LowerArm' : 'Hand')), rolled[part[1]] * share[part[2]]));
      bone.quaternion.copy(bone.parent.getWorldQuaternion(up).invert().multiply(q));
      const all = turns.get(bone.name);
      if (i && bone.quaternion.dot(q.fromArray(all, i * 4 - 4)) < 0) bone.quaternion.set(-bone.quaternion.x, -bone.quaternion.y, -bone.quaternion.z, -bone.quaternion.w);
      bone.quaternion.toArray(all, i * 4);
      bone.updateMatrixWorld(true);
    }
    if (joints) for (const side of ['Left', 'Right']) { hinge(it, side, i, turns); unfold(it, side, i, turns); }
    lows.push(Math.min(...soles.map(([bone, sole]) => bone.localToWorld(sole.clone()).y)));
    hands.push(at(it.bones[mirror ? 'LeftHand' : 'RightHand']));
  }
  // The film's floor is not the model's: down (or up) by as much as the lower foot stands off it, evened out over a few frames.
  const size = it.bones.Hips.parent.getWorldScale(new THREE.Vector3()).y;
  // (`floor`: metres the film's own floor lies over its zero; a fall, with the feet in the air: he stands on it in the first frame.)
  if (floor !== undefined && !lands) lows.fill(lows[0]);
  // (`lands`: he comes down in it, off something as high as `floor`: he stands on ours in the last frames.)
  if (lands) lows.fill(Math.min(...lows.slice(-5)));
  if (lies) lows.fill(Math.min(...lows.slice(0, 5)));
  for (let i = 0; i < count; i++) { const near = lows.map((_, k) => Math.min(...lows.slice(Math.max(0, k - 2), k + 3))).slice(Math.max(0, i - 2), i + 3); way[i * 3 + 1] -= near.reduce((a, b) => a + b) / near.length / size; }
  if (soft) for (const [bone, all] of turns) if (/Arm$|Hand$/.test(bone)) even(all, soft);
  if (joints) for (const side of ['Left', 'Right']) unwind(it, side, turns.get(side + 'Hand'));
  const doc = await io.read(join(repo, file)), root = doc.getRoot(), buffer = root.listBuffers()[0];
  for (const old of root.listAnimations()) if (old.getName() === name) { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
  const made = doc.createAnimation(name), input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const add = (bone, what, type, array) => {
    const node = root.listNodes().find((x) => x.getName() === bone);
    if (!node) return;
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(array).setBuffer(buffer));
    made.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(what).setSampler(sampler));
  };
  add('Hips', 'translation', 'VEC3', way);
  for (const [bone, array] of turns) add(bone, 'rotation', 'VEC4', array);
  await doc.transform(prune({ keepLeaves: true }));
  // As small as pack.mjs has it.
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(repo, file), doc);
  // In the game a body at yaw 0 looks along -z: its x and z are the model's, turned round.
  console.log(`${name} in ${file}: ${order.length} bones, ${count} frames, scale ${scale.toFixed(3)}, feet off the floor ${Math.min(...lows).toFixed(3)} to ${Math.max(...lows).toFixed(3)}; wrist, world, every fifth frame:`, hands.filter((_, i) => i % 5 === 0).map((h) => [-h.x, h.y, -h.z].map((v) => v.toFixed(2)).join(' ')).join(' | '));
}
