import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BREATH, cloud, coldAir, createBreath } from '../shared/breath.ts';
import { glossOf, personShader } from '../shared/characters/person.ts';
import { LIGHT, setLighting } from '../shared/level/lighting.ts';
import { paneCold, viewMaterial } from '../shared/level/view.ts';

test('M-152: the colder the flat, the more frost and breath; none once it is warm', () => {
  assert.equal(paneCold(23), 0); assert.equal(paneCold(10), 1);
  assert.ok(paneCold(16) > paneCold(19));
  assert.equal(coldAir(18), 0); assert.equal(coldAir(15), 1);
  assert.equal(cloud(0), 0); assert.equal(cloud(BREATH.lasts), 0); assert.ok(cloud(.3) > cloud(1.2));
});

test('M-152: the breath is seen in the cold only, and its switch turns it off', () => {
  const breath = createBreath(), eye = { x: 1, y: 1.5, z: 1 };
  breath.look(eye, 0, 0, 1, 0, 1, 5000, false);
  assert.ok(breath.mesh.visible);
  breath.look(eye, 0, 0, 1, 0, 0, 5100, false);
  assert.ok(!breath.mesh.visible);
  setLighting('-breath');
  breath.look(eye, 0, 0, 1, 0, 1, 5200, false);
  assert.ok(!breath.mesh.visible); assert.equal(LIGHT.snow.value, 1);
  setLighting('all');
  breath.dispose();
});

test('M-152: the weather fits the view shader of this three', () => {
  const material = viewMaterial(new THREE.Texture()), { vertexShader, fragmentShader } = THREE.ShaderLib.basic, shader = { uniforms: {}, vertexShader, fragmentShader } as any;
  material.onBeforeCompile(shader, undefined as any);
  assert.match(shader.vertexShader, /vPane = uv;/);
  assert.match(shader.fragmentShader, /diffuseColor\.rgb = weather\(/);
});

test('M-150: eyes, hair and skin each get their own shine, once', () => {
  assert.deepEqual(['SV2_Eye', 'Alex_Eye.001', 'Rada_HairCurls', 'SV3_Face'].map(glossOf), ['eye', 'eye', 'hair', 'skin']);
  for (const kind of ['eye', 'hair', 'skin'] as const) assert.equal(personShader(THREE.ShaderLib.standard.fragmentShader, kind).split('vec3 glossHalf').length, 2);
});
