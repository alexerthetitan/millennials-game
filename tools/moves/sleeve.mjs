// M-162: Sebi pulls his left sleeve down over the scratches: shared/sebi/sleeve.json. An existing clip: one stroke of the players' Brush
// (M-129, vermin.mjs: worked out after footage of people brushing themselves), the right hand down the left forearm; only the two arms, each
// turn as it is against the chest, on Sebi's bones.
// Run: node tools/moves/sleeve.mjs   (needs `npm install` in tools/gltf, or GLTF=<such a folder>)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { io, repo } from './filmed.mjs';

const FROM = 2.4, TO = 2.8667, FPS = 30, WHO = 'alex';
/** Metres from the forearm's middle to the fingers on the cloth. */
const CLOTH = .062;
const ARMS = ['Left', 'Right'].flatMap((side) => ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'].map((part) => side + part));
async function body(file) {
  const doc = await io.read(join(repo, file)), bones = {}, root = new THREE.Object3D();
  const walk = (node, parent) => {
    const it = new THREE.Object3D();
    it.position.fromArray(node.getTranslation()); it.quaternion.fromArray(node.getRotation()); it.scale.fromArray(node.getScale());
    parent.add(it); bones[node.getName()] ??= it;
    for (const child of node.listChildren()) walk(child, it);
  };
  for (const node of doc.getRoot().listScenes()[0].listChildren()) walk(node, root);
  root.updateMatrixWorld(true);
  return { root, bones, rest: Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, turned(bone)])) };
}
const turned = (bone) => bone.getWorldQuaternion(new THREE.Quaternion()), at = (bone) => bone.getWorldPosition(new THREE.Vector3());

const from = await body(`shared/players/phone/${WHO}.glb`), to = await body('shared/sebi/phone/sebi.glb');
const brush = (await io.read(join(repo, `shared/players/moves/${WHO}.glb`))).getRoot().listAnimations().find((clip) => clip.getName() === 'Brush');
const tracks = brush.listChannels().filter((c) => c.getTargetPath() === 'rotation' && from.bones[c.getTargetNode().getName()]).map((c) => {
  const read = (accessor) => { const out = new Float32Array(accessor.getCount() * accessor.getElementSize()), el = []; for (let i = 0; i < accessor.getCount(); i++) accessor.getElement(i, el).forEach((v, k) => { out[i * accessor.getElementSize() + k] = v; }); return out; };
  return { bone: from.bones[c.getTargetNode().getName()], turn: new THREE.QuaternionLinearInterpolant(read(c.getSampler().getInput()), read(c.getSampler().getOutput()), 4) };
});
const count = Math.round((TO - FROM) * FPS) + 1, q = Object.fromEntries(ARMS.map((name) => [name, []])), round = (v) => Math.round(v * 1e4) / 1e4;
for (let i = 0; i < count; i++) {
  for (const { bone, turn } of tracks) bone.quaternion.fromArray(turn.evaluate(FROM + i / FPS)).normalize();
  from.root.updateMatrixWorld(true);
  // How the chest stands off its rest: that is taken out.
  const chest = turned(from.bones.UpperChest).multiply(from.rest.UpperChest.clone().invert()).invert();
  for (const name of ARMS) {
    const bone = to.bones[name], now = chest.clone().multiply(turned(from.bones[name])).multiply(from.rest[name].clone().invert()).multiply(to.rest[name]);
    bone.quaternion.copy(turned(bone.parent).invert().multiply(now));
    if (i && bone.quaternion.dot(new THREE.Quaternion(...q[name].at(-1))) < 0) bone.quaternion.set(...bone.quaternion.toArray().map((v) => -v));
    q[name].push(bone.quaternion.toArray().map(round));
    bone.updateMatrixWorld(true);
  }
  // The players' arms are shorter: on him the fingers would go into the sleeve. The hand comes off it, turned as it was, until they lie on the cloth.
  {
    const elbow = at(to.bones.LeftLowerArm), axis = at(to.bones.LeftHand).sub(elbow).normalize(), off = (bone) => { const p = at(bone).sub(elbow); return p.addScaledVector(axis, -p.dot(axis)); };
    const { RightHand: hand, RightLowerArm: lower, RightUpperArm: upper } = to.bones, out = off(hand).normalize(), far = off(to.bones.RightMiddleDistal).dot(out);
    if (far < CLOTH) {
      const goal = at(hand).addScaledVector(out, CLOTH - far), facing = turned(hand);
      for (let n = 0; n < 40; n++) for (const bone of [lower, upper]) {
        const here = at(bone), turn = new THREE.Quaternion().setFromUnitVectors(at(hand).sub(here).normalize(), goal.clone().sub(here).normalize());
        bone.quaternion.copy(turned(bone.parent).invert().multiply(turn.multiply(turned(bone)))); bone.updateMatrixWorld(true);
      }
      hand.quaternion.copy(turned(lower).invert().multiply(facing)); hand.updateMatrixWorld(true);
      for (const name of ['RightUpperArm', 'RightLowerArm', 'RightHand']) q[name][i] = to.bones[name].quaternion.toArray().map(round);
    }
  }
  // Where the fingers are along the forearm (0 the elbow, 1 the wrist) and how far from its middle, metres.
  const elbow = at(to.bones.LeftLowerArm), along = at(to.bones.LeftHand).sub(elbow), long = along.length(), tip = at(to.bones.RightMiddleDistal).sub(elbow), s = tip.dot(along.normalize());
  console.log((i / FPS).toFixed(2), (s / long).toFixed(2), tip.addScaledVector(along, -s).length().toFixed(3));
}
// The brushing wrist flicks (48 degrees in a frame); a hand that pulls does not: each turn evened out over its neighbours.
for (let n = 0; n < 3; n++) for (const name of ['RightHand']) {
  const was = q[name].map((v) => new THREE.Quaternion(...v));
  q[name] = was.map((v, i) => was[Math.max(0, i - 1)].clone().slerp(was[Math.min(count - 1, i + 1)], .5).slerp(v, .4).normalize().toArray().map(round));
}
writeFileSync(join(repo, 'shared/sebi/sleeve.json'), JSON.stringify({ fps: FPS, q }) + '\n');
