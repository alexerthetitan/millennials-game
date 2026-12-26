// M-115a: Sebi's hammer over the thermostat: the players' `Hammer` of M-072 (a man filmed while nailing at a bench, CMU 62_08), turned
// bone by bone onto his skeleton: both rest in the same T-pose. Adds `Smash` to shared/sebi/moves.glb; run it again after pack.mjs.
// Run: node tools/moves/smash.mjs   (needs `npm install` in tools/gltf)
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const FROM = 'alex', FPS = 30;

/** The bones of a model file at rest, as three's objects. */
async function skeleton(file) {
  const doc = await io.read(join(repo, file)), bones = {};
  const walk = (node, parent) => {
    const it = new THREE.Object3D();
    it.name = node.getName();
    it.position.fromArray(node.getTranslation()); it.quaternion.fromArray(node.getRotation()); it.scale.fromArray(node.getScale());
    parent.add(it);
    bones[it.name] ??= it;
    for (const child of node.listChildren()) walk(child, it);
  };
  const root = new THREE.Object3D();
  for (const node of doc.getRoot().listScenes()[0].listChildren()) walk(node, root);
  root.updateMatrixWorld(true);
  const rest = Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, bone.getWorldQuaternion(new THREE.Quaternion())]));
  return { root, bones, rest, hips: bones.Hips.getWorldPosition(new THREE.Vector3()) };
}
const his = await skeleton('shared/sebi/phone/sebi.glb'), theirs = await skeleton(`shared/players/phone/${FROM}.glb`);
const clip = (await io.read(join(repo, `shared/players/moves/${FROM}.glb`))).getRoot().listAnimations().find((it) => it.getName() === 'Hammer');
const tracks = clip.listChannels().map((channel) => {
  const sampler = channel.getSampler(), times = sampler.getInput().getArray(), out = sampler.getOutput(), size = out.getElementSize();
  const values = new Float32Array(out.getCount() * size), one = [];
  for (let i = 0; i < out.getCount(); i++) values.set(out.getElement(i, one), i * size);
  const Track = size === 4 ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
  return { bone: channel.getTargetNode().getName(), what: channel.getTargetPath(), at: new Track('x', Float32Array.from(times), values).createInterpolant() };
});
const length = Math.max(...clip.listSamplers().map((it) => it.getInput().getMax([])[0])), count = Math.round(length * FPS) + 1;
// Down the tree: a bone's parent stands before the bone is turned.
const order = []; his.root.traverse((bone) => { if (his.bones[bone.name] === bone && theirs.rest[bone.name] && tracks.some((it) => it.bone === bone.name)) order.push(bone); });
const times = new Float32Array(count), turns = new Map(order.map((bone) => [bone.name, new Float32Array(count * 4)])), way = new Float32Array(count * 3);
const q = new THREE.Quaternion(), p = new THREE.Vector3(), up = new THREE.Quaternion(), scale = his.hips.y / theirs.hips.y;
for (let i = 0; i < count; i++) {
  const t = times[i] = Math.min(length, i / FPS);
  for (const { bone, what, at } of tracks) if (what === 'rotation') theirs.bones[bone]?.quaternion.fromArray(at.evaluate(t)).normalize(); else if (what === 'translation' && bone === 'Hips') theirs.bones.Hips.position.fromArray(at.evaluate(t));
  theirs.root.updateMatrixWorld(true);
  theirs.bones.Hips.getWorldPosition(p).multiplyScalar(scale);
  his.root.updateMatrixWorld(true);
  his.bones.Hips.position.copy(his.bones.Hips.parent.worldToLocal(p));
  his.bones.Hips.position.toArray(way, i * 3);
  for (const bone of order) {
    theirs.bones[bone.name].getWorldQuaternion(q).multiply(up.copy(theirs.rest[bone.name]).invert()).multiply(his.rest[bone.name]);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(up).invert().multiply(q));
    const all = turns.get(bone.name);
    if (i && bone.quaternion.dot(q.fromArray(all, i * 4 - 4)) < 0) bone.quaternion.set(-bone.quaternion.x, -bone.quaternion.y, -bone.quaternion.z, -bone.quaternion.w);
    bone.quaternion.toArray(all, i * 4);
    bone.updateMatrixWorld(true);
  }
}
const file = join(repo, 'shared/sebi/moves.glb'), doc = await io.read(file), root = doc.getRoot(), buffer = root.listBuffers()[0];
for (const old of root.listAnimations()) if (old.getName() === 'Smash') { for (const it of [...old.listChannels(), ...old.listSamplers()]) it.dispose(); old.dispose(); }
const made = doc.createAnimation('Smash'), input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
const add = (bone, what, type, array) => {
  const node = root.listNodes().find((it) => it.getName() === bone);
  if (!node) return;
  const sampler = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(array).setBuffer(buffer));
  made.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(what).setSampler(sampler));
};
add('Hips', 'translation', 'VEC3', way);
for (const [bone, array] of turns) add(bone, 'rotation', 'VEC4', array);
const { prune, resample } = require('@gltf-transform/functions');
await doc.transform(prune({ keepLeaves: true }));
await io.write(file, doc);
console.log(`Smash: ${order.length} bones, ${count} frames`);
