// M-187: players walk through each other, and nobody is seen from the inside.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { dress, NEAR_EYES, seenFrom } from '../shared/characters/person.ts';
import { LEAVES } from '../server/leaving.ts';

test('who comes to a player\'s own eyes dissolves little by little, and is gone before the eyes are in them', () => {
  const eye = { x: 5, y: 0, z: 5 }, at = (d: number, y = 0) => seenFrom(eye, { x: 5 + d, y, z: 5 });
  assert.equal(at(0), 0);
  assert.equal(at(NEAR_EYES.gone), 0);
  assert.ok(at(.44) > .3 && at(.44) < .7);
  assert.equal(at(LEAVES.apart), 1, 'two who stand side by side are all there');
  for (let d = 0, last = 0; d < 1; d += .01) { assert.ok(at(d) >= last && at(d) - last < .1); last = at(d); }
  assert.equal(at(0, 2.8), 1, 'a storey above');
  assert.equal(seenFrom(undefined, eye), 1, 'the TV, a film, a ghost');
});

test('it is one uniform of their own materials', () => {
  const material = new THREE.MeshStandardMaterial(), model = new THREE.Group();
  model.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
  const light = dress(model), shader: any = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, undefined as any);
  assert.equal(shader.uniforms.bodySeen, light.seen);
  assert.equal(light.seen.value, 1);
  assert.match(shader.fragmentShader, /bodySeen <= fract\(.*\) discard;/);
});
