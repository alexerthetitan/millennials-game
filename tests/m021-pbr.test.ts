import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { glossy, KIND_ROUGHNESS, mirrorLike, roughnessOf } from '../shared/level/model.ts';

const kinded = (kind: string, colour = 0xdddddd, metalness = 0) => {
  // A detail-kind material as GLTFLoader builds it: roughness map → factor 1, the kind in extras/userData.
  const m = new THREE.MeshStandardMaterial({ color: colour, roughness: 1, metalness });
  m.userData.pbr_kind = kind;
  return m;
};

test('every detail kind of lib.pbr has a roughness in the loader', () => {
  const lib = readFileSync('tools/blender/lib.py', 'utf8');
  const kinds = [...lib.match(/DETAIL_KINDS = \(([^)]*)\)/s)![1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  assert.ok(kinds.length >= 10);
  assert.deepEqual([...kinds].sort(), Object.keys(KIND_ROUGHNESS).sort());
  const detail = readFileSync('tools/textures/detail.py', 'utf8');
  for (const kind of kinds) assert.match(detail, new RegExp(`'${kind}':`), `detail.py makes ${kind}`);
});

test('glossiness follows the kind, not the roughness factor a roughness map sets to 1', () => {
  assert.equal(roughnessOf(kinded('ceramic')), KIND_ROUGHNESS.ceramic);
  assert.equal(glossy(kinded('plastic_gloss')), true);
  assert.equal(glossy(kinded('ceramic')), true);
  assert.equal(glossy(kinded('fabric')), false);
  assert.equal(glossy(kinded('painted')), false);
  assert.equal(glossy(kinded('metal_brushed', 0x9e9e99, 1)), true);
  assert.equal(glossy(new THREE.MeshStandardMaterial({ roughness: .2 })), true, 'plain materials unchanged');
});

test('glass and glossy kinds are not phone mirrors', () => {
  assert.equal(mirrorLike(kinded('glass', 0xdde6e8)), false);
  assert.equal(mirrorLike(kinded('ceramic', 0xe0e0dc)), false);
  assert.equal(mirrorLike(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .02 })), true, 'real mirrors still are');
});

test('a brushed-metal kind stays metal in the loader (its roughness factor is 1 under the map)', () => {
  const metal = kinded('metal_brushed', 0xc8c8c4, 1);
  assert.ok(roughnessOf(metal) <= .8, 'model.ts zeroes metalness above .8 roughness');
  assert.equal(mirrorLike(metal), true, 'light metal still gets the phone metal colour');
});
