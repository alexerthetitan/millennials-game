// M-137: the trousers under the shirt (shared/characters/waist.ts), on every character's real model.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DEEPER, deeperVertex } from '../shared/characters/waist.ts';
import { dress } from '../shared/characters/person.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { outfit } from '../shared/players/parts.ts';
import { load } from './model-file.ts';

const SEBI = ['tv', 'phone'].map((p) => new URL(`../shared/sebi/${p}/sebi.glb`, import.meta.url).href);
const meshes = (model: THREE.Object3D) => { const out: THREE.SkinnedMesh[] = []; model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) out.push(o as THREE.SkinnedMesh); }); return out; };
/** Trousers, jeans and shorts by their names in the files. */
const LEGS = /Trousers|Jeans|Shorts/;

test('M-137: every character\'s trousers are drawn deeper at the waist and not at the feet; nothing else is, and no point moves', async () => {
  const files: [string, string][] = [...CHARACTERS.flatMap((who) => (['tv', 'phone'] as const).map((p): [string, string] => [who, PLAYER_MODELS[who][p]])), ...SEBI.map((url): [string, string] => ['sebi', url])];
  for (const [who, url] of files) {
    const { scene } = await load(url);
    outfit(scene);
    const before = new Map(meshes(scene).map((m) => [m, [m.geometry.attributes.position, m.geometry.index!.count] as const]));
    dress(scene);
    let legs = 0;
    for (const mesh of meshes(scene)) {
      const at = `${who} ${mesh.name}`, deeper = mesh.geometry.attributes.deeper, [position, count] = before.get(mesh)!;
      assert.equal(mesh.geometry.attributes.position, position, at);
      assert.equal(mesh.geometry.index!.count, count, at);
      assert.equal(!!deeper, !!(mesh.material as THREE.Material).userData.deeper, `${at}: the shader reads it only where it is`);
      // At rest the arms are straight out: nothing out there is a waist (Marica_Rest has scraps of her cuffs and hands).
      if (deeper) {
        const v = new THREE.Vector3();
        for (let i = 0; i < deeper.count; i++) if (deeper.getX(i) > 0) assert.ok(Math.abs(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).x) < .3, `${at}: an arm`);
      }
      if (!LEGS.test(mesh.name)) { assert.ok(!deeper || /^Marica_Rest/.test(mesh.name), at); continue; }
      legs++;
      const all = Array.from(deeper.array);
      assert.ok(Math.max(...all) > DEEPER.by * .99, `${at}: the waist`);
      assert.equal(Math.min(...all), 0, `${at}: the legs`);
    }
    assert.ok(legs, who);
  }
});

test('M-137: three.js still has the two places in its shader where the depth goes in', () => {
  const from = THREE.ShaderLib.standard.vertexShader, to = deeperVertex(from);
  assert.match(to, /attribute float deeper;/);
  assert.match(to, /gl_Position\.z = deeperAt\.z/);
});
