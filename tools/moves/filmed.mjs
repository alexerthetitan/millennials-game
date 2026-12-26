// Filmed people (CMU .bvh files; free to use: github.com/una-dinosauria/cmu-mocap) laid on our models' bones and written into their moves
// files, a clip for each: tug.mjs (M-115a), door.mjs (M-131). `CMU`: the folder with the .bvh files. Needs `npm install` in tools/gltf.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';
const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { prune } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** Frames a second of the clips; the film's units are inches of another size. */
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

/** Seconds of the film, and MIDDLE, the moment that stands at 0. `line`: what becomes the model's x: the way to the other, in the film.
 *  `mirror`: left for right, and the other way round the line. `lies`: the feet leave the floor: it is where they stood at the start.
 *  `tip`: how far before the toes' joint the shoe touches the floor (a sandal deep in a squat: less, its tip turns up).
 *  `joints`: the film's own turns of a thigh and a hand about their length are not believed past what a joint does (deep down, the
 *  suit slides): the thigh is rolled to where its knee folds, a hand's turn on its forearm is made smaller, all of the clip alike.
 *  `every`: only each so-manieth picture is kept, for something slow. */
export async function lay(actor, model, file, name, { FROM, TO, MIDDLE, line, mirror = false, lies = false, joints = false, tip = .07, every = 1 }) {
  const it = await skeleton(model), y = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion().setFromAxisAngle(y, -line + Math.PI), scale = it.tall / actor.tall;
  const from = Object.fromEntries(Object.entries(BONES).map(([a, b]) => [mirror ? b.replace(/^(Left|Right)/, (s) => s === 'Left' ? 'Right' : 'Left') : b, a]));
  const order = []; it.root.traverse((bone) => { if (it.bones[bone.name] === bone && from[bone.name]) order.push(bone); });
  actor.to(MIDDLE);
  const middle = actor.at('Hips').setY(0), count = Math.round((TO - FROM) * FPS / every) + 1, times = new Float32Array(count), way = new Float32Array(count * 3), turns = new Map(order.map((bone) => [bone.name, new Float32Array(count * 4)]));
  const q = new THREE.Quaternion(), up = new THREE.Quaternion(), hands = [], lows = [], 
    // The heel behind the ankle and the tip of the shoe, on the floor as the model stands.
    soles = ['Left', 'Right'].flatMap((side) => [['Foot', -.06], ['Toes', tip]].map(([part, on]) => { const bone = it.bones[side + part]; return [bone, bone.worldToLocal(at(bone).add(new THREE.Vector3(0, 0, on)).setY(0))]; }));
  for (let i = 0; i < count; i++) {
    times[i] = i * every / FPS;
    actor.to(FROM + times[i]);
    const p = actor.at('Hips').sub(middle).applyQuaternion(turn).multiplyScalar(scale);
    if (mirror) p.x *= -1;
    it.bones.Hips.position.copy(it.bones.Hips.parent.worldToLocal(p));
    it.bones.Hips.position.toArray(way, i * 3);
    for (const bone of order) {
      actor.bones[from[bone.name]].getWorldQuaternion(q).multiply(up.copy(actor.rest[from[bone.name]]).invert()).premultiply(turn);
      if (mirror) q.set(q.x, -q.y, -q.z, q.w);
      q.multiply(it.rest[bone.name]);
      bone.quaternion.copy(bone.parent.getWorldQuaternion(up).invert().multiply(q));
      const all = turns.get(bone.name);
      if (i && bone.quaternion.dot(q.fromArray(all, i * 4 - 4)) < 0) bone.quaternion.set(-bone.quaternion.x, -bone.quaternion.y, -bone.quaternion.z, -bone.quaternion.w);
      bone.quaternion.toArray(all, i * 4);
      bone.updateMatrixWorld(true);
    }
    if (joints) for (const side of ['Left', 'Right']) hinge(it, side, i, turns);
    lows.push(Math.min(...soles.map(([bone, sole]) => bone.localToWorld(sole.clone()).y)));
    hands.push(at(it.bones[mirror ? 'LeftHand' : 'RightHand']));
  }
  // The film's floor is not the model's: down (or up) by as much as the lower foot stands off it, evened out over a few frames.
  const size = it.bones.Hips.parent.getWorldScale(new THREE.Vector3()).y;
  if (lies) lows.fill(Math.min(...lows.slice(0, 5)));
  for (let i = 0; i < count; i++) { const near = lows.map((_, k) => Math.min(...lows.slice(Math.max(0, k - 2), k + 3))).slice(Math.max(0, i - 2), i + 3); way[i * 3 + 1] -= near.reduce((a, b) => a + b) / near.length / size; }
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
