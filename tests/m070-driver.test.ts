// M-070: the clothes and forearms that follow Sebi's pose (shared/sebi/driver.ts), on the packed phone model.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createDouble, GAPE } from '../shared/sebi/double.ts';
import { CLOTH, createDriver } from '../shared/sebi/driver.ts';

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

// Read off the export's own driver.js on the phone model.
const REFERENCE = {
  MxArgue2: { at: 10.4, shapes: { knee_L0: .842, knee_R0: .883, el_L1: .774, el_L2: .226, el_R1: .143, el_R2: .857, hip_L0: .308, hip_L3: -.25, hip_R3: .234, sp_f: .436, sp_r: .272, sp_tl: .369, up_L: 1, up_R: 1 },
    bones: { LeftLowerArmTwist: [0, -.364, 0, .931], RightLowerArmTwist: [0, .347, 0, .938], RightLowerArmTwist2: [0, .651, 0, .759], LeftUpperLegTwist: [-.996, -.028, -.029, -.075] } },
  Run: { at: .25, shapes: { knee_L1: .944, knee_R0: .751, sh_L1: .424, sh_L4: .757, sh_R2: .472, el_L1: .984, el_R0: .74, hip_L4: .291, hip_R0: .836, sp_f: .602, sp_r: .161, sp_tr: 1.2, up_R: .39 },
    bones: { LeftLowerArmTwist: [0, -.161, 0, .987], RightLowerArmTwist: [0, .137, 0, .991], RightLowerArmTwist2: [0, .271, 0, .963], LeftUpperLegTwist: [-.996, -.085, -.031, .015] } },
};
test('M-070: the same folds and twists as the export\'s driver', async () => {
  for (const [name, { at, shapes: folds, bones }] of Object.entries(REFERENCE)) {
    const { scene, animations } = await load('phone'), settle = createDriver(scene), mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(animations.find((c) => c.name === name)!).play();
    mixer.update(at);
    settle();
    const got = shapes(scene);
    for (const [shape, value] of Object.entries(folds)) assert.ok(Math.abs(got.get(shape)! - value) < .002, `${name} ${shape} ${got.get(shape)}`);
    for (const [bone, value] of Object.entries(bones)) {
      scene.getObjectByName(bone)!.quaternion.toArray().forEach((q, i) => assert.ok(Math.abs(q - value[i]) < .002, `${name} ${bone}`));
    }
  }
});

test('M-033 with M-070: the second Sebi of the scares has clothes that follow his pose, whatever the real one does', async () => {
  const { scene: model, animations } = await load('phone'), root = new THREE.Group(), standing = new Map<string, THREE.Quaternion>();
  model.traverse((o) => { if ((o as THREE.Bone).isBone) standing.set(o.name, o.quaternion.clone()); });
  model.rotation.y = Math.PI;
  root.add(model);
  const idle = animations.find((c) => c.name === 'Idle01'), calm = createDouble(root, standing, idle);
  // The real one in the middle of a run when the second is made.
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(animations.find((c) => c.name === 'Run')!).play();
  mixer.update(.25);
  createDriver(model)();
  const his = shapes(model), late = createDouble(root, standing, idle);
  for (const pose of ['stand', 'stare', 'face', 'reach'] as const) {
    for (const it of [calm, late]) it.pose(pose, { mouth: .5 });
    const [one, two] = [shapes(calm.root), shapes(late.root)];
    assert.equal(two.get('horror_stare'), 1);
    assert.equal(two.get('viseme_D'), GAPE * .5);
    for (const [name, value] of one) assert.ok(Math.abs(value - two.get(name)!) < .01, `${pose} ${name}`);
    // Arms down in the idle: the shirt is not the T-pose's.
    assert.ok([...two].some(([name, value]) => name.startsWith('sh_L') && Math.abs(value) > .3), pose);
  }
  assert.deepEqual(shapes(model), his, 'the real one is not touched');
});
