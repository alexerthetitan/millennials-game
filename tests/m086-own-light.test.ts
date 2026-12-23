import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { dimOwnLight, torchPatch } from '../shared/level/model.ts';
import { prop } from '../shared/redroom.ts';
import { hallPaint } from '../shared/stairwell.ts';

const basic = () => ({ uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }) as unknown as THREE.WebGLProgramParametersWithUniforms;
const DIMMED = /outgoingLight \*= ownLight \* [\d.]+;/;

test('the dimming is in the shader once, before the torch and the afterglow', () => {
  const shader = basic(), lamp = { value: .12 };
  torchPatch(shader);
  dimOwnLight(shader, lamp, .62);
  const code = shader.fragmentShader, at = code.search(DIMMED);
  assert.ok(code.includes('outgoingLight *= ownLight * 0.620;'));
  assert.ok(at > code.indexOf('vec3 outgoingLight = ') && at < code.indexOf('outgoingLight += diffuseColor.rgb * ( torch'), 'only its own light, not the torch');
  assert.equal(code.split('uniform float ownLight;').length, 2);
  assert.equal(shader.uniforms.ownLight, lamp, 'the lamp itself: it changes while the round runs');
});

test('without its place in the shader it throws', () => {
  assert.throws(() => dimOwnLight(basic(), { value: 1 }), /torchPatch/);
});

test('the red room\'s prop on a phone: its own glow', () => {
  for (const glow of [.16, .5]) {
    const shader = basic(), material = prop({ color: '#fff' }, true, glow);
    material.onBeforeCompile(shader, undefined as never);
    assert.match(shader.fragmentShader, DIMMED);
    assert.equal(shader.uniforms.ownLight.value, glow);
  }
});

test('the stairwell\'s paint on a phone: its lamp', () => {
  const shader = basic(), lamp = { value: 1 };
  hallPaint({ color: '#fff' }, lamp).onBeforeCompile(shader, undefined as never);
  assert.match(shader.fragmentShader, DIMMED);
  assert.equal(shader.uniforms.ownLight, lamp);
});
