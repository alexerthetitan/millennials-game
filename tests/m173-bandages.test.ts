import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { DANGER } from '../shared/chases.ts';
import { CHARACTERS } from '../shared/constants.ts';
import CASTS from '../shared/players/casts.json' with { type: 'json' };
import { createBandages, INJURY } from '../shared/players/bandages.ts';

test('M-173: last death selects one prop, removed cleanly even when the bone is reused', () => {
  assert.deepEqual(INJURY, {
    bookcase: 'head', balcony: 'leg', stairs: 'arm', roachman: 'eye', rail: 'leg',
    fridge: 'arm', ankle: 'leg', bath2: 'head', hammer: 'arm', struggle: 'eye',
  });
  const parent = { head: 'Head', eye: 'Head', leg: 'LeftLowerLeg', arm: 'LeftLowerArm' };
  for (const who of CHARACTERS) {
    const model = new THREE.Group();
    for (const name of ['Head', 'LeftLowerArm', 'LeftHand', 'LeftLowerLeg', 'LeftFoot']) {
      const bone = new THREE.Bone();
      bone.name = name;
      bone.position.y = name === 'LeftFoot' ? .4 : .25;
      model.add(bone);
    }
    const before = model.children.slice(), kit = createBandages(model, who);
    const props = () => model.getObjectsByProperty('isMesh', true) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
    assert.equal(props().length, 0);
    let freed = 0;
    for (const [i, kind] of Object.values(INJURY).entries()) {
      kit.show(kind);
      assert.equal(props().length, 1);
      const [prop] = props();
      assert.equal(prop.parent?.name, parent[kind]);
      assert.equal(prop.castShadow, false);
      assert.ok(prop.geometry.attributes.position.array.every(Number.isFinite));
      assert.deepEqual(kit.over, kind === 'eye' ? { blink_L: 1 } : {});
      prop.geometry.addEventListener('dispose', () => freed++);
      prop.material.addEventListener('dispose', () => freed++);
      kit.show(kind);
      assert.equal(props()[0], prop);
      assert.equal(freed, i * 2);
    }
    kit.show(undefined);
    assert.deepEqual(kit.over, {});
    assert.equal(freed, Object.keys(INJURY).length * 2);
    assert.equal(props().length, 0);
    kit.show('eye');
    kit.dispose(); kit.dispose();
    assert.deepEqual(kit.over, {});
    assert.equal(props().length, 0);
    assert.deepEqual(model.children, before);
  }
});

test('M-173: the casts go from under the elbow to the knuckles and from under the knee to the toes, and give the clothes back', () => {
  for (const who of CHARACTERS) {
    const { arm, leg } = CASTS[who];
    assert.ok(arm.from <= 45 && arm.to > arm.wrist + 80, who);
    const model = new THREE.Group(), bones = ['Head', 'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'LeftLowerArm', 'LeftHand'].map((name) => Object.assign(new THREE.Bone(), { name }));
    const [head, thigh, shin, foot, forearm, hand] = bones;
    model.add(head, thigh, forearm); thigh.add(shin); shin.add(foot); forearm.add(hand);
    thigh.position.set(.1, .9, 0); thigh.rotation.x = Math.PI + .3; shin.position.y = .43; shin.rotation.x = -.7;
    foot.position.y = leg.ankle / 1000; hand.position.y = arm.wrist / 1000;
    // A sleeve down the forearm, two triangles above and two below the cut.
    const geo = new THREE.BufferGeometry(), y = [0, .03, .02, .15, .2, .18];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(y.flatMap((v, i) => [i % 2 * .05, v, 0]), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(.5), 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(6).fill([0, 0, 0, 0]).flat(), 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(6).fill([1, 0, 0, 0]).flat(), 4));
    geo.setIndex([3, 4, 5, 0, 1, 2]);
    const sleeve = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
    model.add(sleeve); sleeve.bind(new THREE.Skeleton([forearm], [new THREE.Matrix4()]), new THREE.Matrix4());
    model.updateMatrixWorld(true);
    const kit = createBandages(model, who);
    kit.show('arm');
    assert.deepEqual([geo.drawRange.count, ...geo.index!.array], [3, 0, 1, 2, 3, 4, 5]);
    hand.rotation.x = 1; kit.settle();
    assert.ok(Math.abs(hand.quaternion.x - arm.hand[0]) < 1e-3, 'the wrist does not bend');
    kit.show('leg');
    assert.deepEqual([geo.drawRange.count, ...geo.index!.array], [Infinity, 3, 4, 5, 0, 1, 2]);
    // Near the floor the stiff foot stands flat on it, whatever the clip made of the leg.
    for (const lift of [0, -.05, .01]) {
      thigh.position.y = .88 + lift; thigh.rotation.set(Math.PI + .3, 0, 0); shin.rotation.set(-.7, 0, 0); model.updateMatrixWorld(true);
      kit.settle(); model.updateMatrixWorld(true);
      const cast = model.getObjectByName('Bandage_leg') as THREE.Mesh, at = cast.geometry.attributes.position, p = new THREE.Vector3();
      let low = Infinity;
      for (let i = 0; i < at.count; i++) low = Math.min(low, p.fromBufferAttribute(at, i).applyMatrix4(cast.matrixWorld).y);
      assert.ok(low > -.006 && low < .02, `${who} ${lift}: ${low}`);
    }
    kit.dispose();
  }
});

test('every way to die says what it was: a chase that can kill has its injury, and its end tells the room which one it was', () => {
  for (const [id, { kills }] of Object.entries(DANGER)) if (kills) assert.ok(id in INJURY, `${id} kills, and has no injury (shared/players/injury.ts)`);
  const ends = readFileSync(new URL('../server/room.ts', import.meta.url), 'utf8').split('\n').filter((line) => /\bit\.dead\b/.test(line) && line.includes('this.lose('));
  assert.ok(ends.length >= 2);
  for (const line of ends) assert.match(line, /this\.lose\(player!?, it\.id\)/, 'without its id everybody comes with the head bandage: ' + line.trim());
});
