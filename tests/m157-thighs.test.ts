import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { atRest } from '../shared/characters/waist.ts';
import { hideThighs, THIGHS } from '../shared/sebi/thighs.ts';
import { load } from './model-file.ts';

for (const kind of ['tv', 'phone']) test(`the thighs well inside his shorts are not drawn, all other skin and cloth is (${kind})`, async () => {
  const { scene } = await load(new URL(`../shared/sebi/${kind}/sebi.glb`, import.meta.url).href);
  const meshes: THREE.SkinnedMesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  const faces = (mesh: THREE.SkinnedMesh) => { const { array } = mesh.geometry.index!, out: string[] = []; for (let i = 0; i < array.length; i += 3) out.push(array.slice(i, i + 3).join()); return out; };
  const before = new Map(meshes.map((mesh) => [mesh, faces(mesh)])), legs = meshes.filter((mesh) => /^Sebi_Legs/.test(mesh.name));
  assert.equal(legs.length, 1);
  hideThighs(scene);
  for (const mesh of meshes) if (mesh !== legs[0]) assert.deepEqual(faces(mesh), before.get(mesh));
  const at = atRest(legs[0]), middle = (face: string) => face.split(',').reduce((sum, i) => sum + at[+i * 3 + 1], 0) / 3;
  // Exactly those whose middle is not over the line stay; and the line is well above the shorts' hem.
  assert.deepEqual(faces(legs[0]), before.get(legs[0])!.filter((face) => middle(face) <= THIGHS));
  assert.ok(faces(legs[0]).length < before.get(legs[0])!.length);
  const shorts = atRest(meshes.find((mesh) => /^Sebi_Shorts/.test(mesh.name))!);
  let hem = Infinity;
  for (let i = 1; i < shorts.length; i += 3) hem = Math.min(hem, shorts[i]);
  assert.ok(THIGHS - hem > .08, `${hem}`);
});
