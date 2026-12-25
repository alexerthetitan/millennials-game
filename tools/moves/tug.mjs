// M-115a: the pull at the thermostat: two people filmed while one drags the other by the hand and the other resists (CMU 18_03 and 19_03,
// free to use; the files: github.com/una-dinosauria/cmu-mocap, data/018 and data/019). Adds `Tug` (the one who pulls, by the right hand)
// to every player's moves and `Resist` (mirrored: held by the left hand) to Sebi's; run it again after pack.mjs.
// In both the line between them is the model's x: laid at yaw 0 they stand as in the film, the hips at 0 in the middle of it.
// Run: CMU=<folder with the two .bvh> node tools/moves/tug.mjs   (needs `npm install` in tools/gltf)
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
/** Seconds of the film, and the moment that stands at 0; the film's units are inches of another size. */
const FROM = 1.95, TO = 2.95, MIDDLE = 2.1, FPS = 30, UNIT = .056444;
const BONES = { Hips: 'Hips', LowerBack: 'Spine', Spine: 'Chest', Spine1: 'UpperChest', Neck: 'Neck', Head: 'Head',
  ...Object.fromEntries(['Left', 'Right'].flatMap((s) => [['Shoulder', 'Shoulder'], ['Arm', 'UpperArm'], ['ForeArm', 'LowerArm'], ['Hand', 'Hand'], ['UpLeg', 'UpperLeg'], ['Leg', 'LowerLeg'], ['Foot', 'Foot'], ['ToeBase', 'Toes']].map(([a, b]) => [s + a, s + b]))) };

function film(name) {
  const { skeleton, clip } = new BVHLoader().parse(readFileSync(join(process.env.CMU, name + '.bvh'), 'utf8')), root = new THREE.Group(), mixer = new THREE.AnimationMixer(skeleton.bones[0]);
  root.scale.setScalar(UNIT); root.add(skeleton.bones[0]); mixer.clipAction(clip).play();
  const bones = Object.fromEntries(skeleton.bones.map((bone) => [bone.name, bone])), to = (t) => { mixer.setTime(t); root.updateMatrixWorld(true); };
  // Its first frame is the T-pose, looking along z.
  to(0);
  const rest = Object.fromEntries(Object.entries(bones).map(([key, bone]) => [key, bone.getWorldQuaternion(new THREE.Quaternion())]));
  return { bones, rest, to, tall: at(bones.Hips).y, at: (key) => at(bones[key]) };
}
const at = (bone) => bone.getWorldPosition(new THREE.Vector3());
const pulls = film('18_03'), resists = film('19_03');
pulls.to(MIDDLE); resists.to(MIDDLE);
const line = Math.atan2(...[resists.at('Hips').sub(pulls.at('Hips'))].flatMap((d) => [-d.z, d.x]));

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

/** `mirror`: left for right, and the other way round the line. */
async function lay(actor, model, file, name, mirror) {
  const it = await skeleton(model), y = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion().setFromAxisAngle(y, -line + (mirror ? 0 : Math.PI)), scale = it.tall / actor.tall;
  const from = Object.fromEntries(Object.entries(BONES).map(([a, b]) => [mirror ? b.replace(/^(Left|Right)/, (s) => s === 'Left' ? 'Right' : 'Left') : b, a]));
  const order = []; it.root.traverse((bone) => { if (it.bones[bone.name] === bone && from[bone.name]) order.push(bone); });
  actor.to(MIDDLE);
  const middle = actor.at('Hips').setY(0), count = Math.round((TO - FROM) * FPS) + 1, times = new Float32Array(count), way = new Float32Array(count * 3), turns = new Map(order.map((bone) => [bone.name, new Float32Array(count * 4)]));
  const q = new THREE.Quaternion(), up = new THREE.Quaternion(), hands = [], lows = [], soles = ['Left', 'Right'].flatMap((side) => ['Foot', 'Toes'].map((part) => [it.bones[side + part], at(it.bones[side + part]).y]));
  for (let i = 0; i < count; i++) {
    times[i] = i / FPS;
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
    lows.push(Math.min(...soles.map(([bone, y]) => at(bone).y - y)));
    hands.push(at(it.bones[mirror ? 'LeftHand' : 'RightHand']));
  }
  // The film's floor is not the model's: down (or up) by as much as the lower foot stands off it, evened out over a few frames.
  const size = it.bones.Hips.parent.getWorldScale(new THREE.Vector3()).y;
  for (let i = 0; i < count; i++) { const near = lows.slice(Math.max(0, i - 2), i + 3); way[i * 3 + 1] -= near.reduce((a, b) => a + b) / near.length / size; }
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
await lay(resists, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', 'Resist', true);
for (const who of ['alex', 'rada', 'marica', 'klax']) await lay(pulls, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`, 'Tug', false);
console.log('hips apart in the film', pulls.at('Hips').distanceTo(resists.at('Hips')).toFixed(2));
