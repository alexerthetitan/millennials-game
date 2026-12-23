// M-070: the clothes and forearms that follow Sebi's pose (shared/sebi/driver.ts), on the packed phone model.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createDriver } from '../shared/sebi/driver.ts';

/** The model without its pictures (Node has nothing to draw them with). */
async function load(profile: 'tv' | 'phone') {
  const file = readFileSync(new URL(`../shared/sebi/${profile}/sebi.glb`, import.meta.url)), length = file.readUInt32LE(12);
  const json = JSON.parse(file.toString('utf8', 20, 20 + length)) as Record<string, unknown> & { meshes: { primitives: { material?: number }[] }[]; extensionsUsed: string[]; extensionsRequired: string[] };
  for (const key of ['images', 'textures', 'materials']) delete json[key];
  for (const mesh of json.meshes) for (const p of mesh.primitives) delete p.material;
  for (const key of ['extensionsUsed', 'extensionsRequired'] as const) json[key] = json[key].filter((name) => name !== 'KHR_texture_basisu');
  const text = Buffer.from(JSON.stringify(json).padEnd(length)), out = Buffer.concat([file.subarray(0, 20), text, file.subarray(20 + length)]);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer, '');
}
function shapes(model: THREE.Object3D) {
  const all = new Map<string, number>();
  model.traverse((o) => { const m = o as THREE.Mesh; for (const [name, i] of Object.entries(m.morphTargetDictionary ?? {})) all.set(name, m.morphTargetInfluences![i]); });
  return all;
}
const CLOTH = /^(knee|hip|sh|el|sp|up)_/;

test('M-070: an arm up lifts its own side of the shirt; the face is never touched', async () => {
  const { scene: model } = await load('phone'), bone = (name: string) => model.getObjectByName(name)!;
  const settle = createDriver(model);
  model.traverse((o) => { const m = o as THREE.Mesh; for (const [name, i] of Object.entries(m.morphTargetDictionary ?? {})) if (!CLOTH.test(name)) m.morphTargetInfluences![i] = .3; });
  // One arm up, the other hanging.
  const point = (name: string, x: number, y: number) => {
    const arm = bone(name), parent = arm.parent!.getWorldQuaternion(new THREE.Quaternion());
    arm.quaternion.copy(parent.invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, 0).normalize())));
  };
  model.updateMatrixWorld(true);
  point('LeftUpperArm', .2, 1);
  point('RightUpperArm', -.2, -1);
  settle();
  const up = shapes(model);
  assert.equal(up.get('up_L'), 1);
  assert.ok(up.get('up_R')! < .05);
  for (const [name, value] of up) if (!CLOTH.test(name)) assert.equal(value, .3, name);
  // The twist bone swings with the arm.
  const along = (name: string) => new THREE.Vector3(0, 1, 0).applyQuaternion(bone(name).quaternion);
  assert.ok(along('LeftUpperArm').angleTo(along('LeftUpperArmTwist')) < .01);
});

test('M-070: the same folds whichever way he stands, in every clip, on both models', async () => {
  for (const profile of ['tv', 'phone'] as const) {
    const [a, b] = [await load(profile), await load(profile)];
    b.scene.rotation.y = 2;
    const settle = [a, b].map(({ scene }) => createDriver(scene)), mixers = [a, b].map(({ scene }) => new THREE.AnimationMixer(scene));
    for (const name of ['Idle01', 'Run', 'MxArgue2']) {
      [a, b].forEach((it, i) => { mixers[i].stopAllAction(); mixers[i].clipAction(it.animations.find((c) => c.name === name)!).play(); });
      for (let k = 0; k < 40; k++) {
        mixers.forEach((m) => m.update(.3));
        settle.forEach((go) => go());
        const [one, two] = [shapes(a.scene), shapes(b.scene)];
        for (const [shape, value] of one) {
          assert.ok(Number.isFinite(value) && value >= -.25 && value <= 1.2, `${profile} ${name} ${shape} ${value}`);
          assert.ok(Math.abs(value - two.get(shape)!) < 1e-4, `${profile} ${name} ${shape}`);
        }
      }
    }
  }
});
