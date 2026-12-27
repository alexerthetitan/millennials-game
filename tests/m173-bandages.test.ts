import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CHARACTERS } from '../shared/constants.ts';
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
