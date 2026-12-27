import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { FINER, QUALITIES, stepDown } from '../shared/quality.ts';
import { SPEED, speed } from '../shared/speed.ts';
import { Look, Often, plainMesh, Standing } from '../shared/gpu/still.ts';

test('M-147: a slow graphics chip gets a smaller picture before it loses the effects', () => {
  const { high, medium, low } = QUALITIES;
  assert.deepEqual(stepDown(high, 1, 7, true), { quality: high, share: .9 });
  assert.deepEqual(stepDown(high, .9, 7, true), { quality: high, share: .8 });
  assert.deepEqual(stepDown(high, .8, 7, true), { quality: medium, share: 1 });
  assert.deepEqual(stepDown(high, 1, FINER.cpuMs + 5, true), { quality: medium, share: 1 }, 'a slow main thread gains nothing from fewer pixels');
  assert.deepEqual(stepDown(high, 1, 7, false), { quality: medium, share: 1 }, 'switched off, or the WebGL wall');
  assert.deepEqual(stepDown(medium, 1, 7, true), { quality: low, share: 1 });
  assert.equal(stepDown(low, 1, 7, true), undefined);
});

test('M-147: each gain can be switched off alone', () => {
  speed('none'); assert.ok(Object.values(SPEED).every((on) => !on));
  speed('bundles'); assert.equal(SPEED.bundles, true); assert.equal(SPEED.steps, false);
  speed('all'); assert.ok(Object.values(SPEED).every((on) => on));
});

test('M-147: a thing is recorded once it has stood, and never again after it moved', () => {
  const at = new THREE.Matrix4(), it = new Standing();
  let draws = 0; while (!it.see(at.elements)) assert.ok(++draws < 100);
  assert.ok(draws > 5);
  at.setPosition(0, 0, .001); assert.equal(it.see(at.elements), false);
  for (let i = 0; i < 100; i++) assert.equal(it.see(at.elements), false);
});

test('M-147: what is see-through, walks or is copied is never recorded', () => {
  const box = new THREE.BoxGeometry(), solid = new THREE.MeshStandardMaterial();
  assert.ok(plainMesh(new THREE.Mesh(box, solid)));
  assert.ok(!plainMesh(new THREE.Mesh(box, new THREE.MeshStandardMaterial({ transparent: true }))));
  assert.ok(!plainMesh(new THREE.SkinnedMesh(box, solid)));
  assert.ok(!plainMesh(new THREE.InstancedMesh(box, solid, 2)));
  assert.ok(!plainMesh(new THREE.Mesh(box, [solid])));
  const late = new THREE.Mesh(box, solid); late.renderOrder = 1; assert.ok(!plainMesh(late));
  const own = new THREE.Mesh(box, solid); own.onBeforeRender = () => {}; assert.ok(!plainMesh(own));
});

test('M-147: a lamp switched off, another picture or a new shader is noticed', () => {
  const m = new THREE.MeshStandardMaterial({ lightMap: new THREE.Texture() });
  const change = (what: () => void) => { const look = new Look(m); assert.ok(look.same()); what(); assert.ok(!look.same()); };
  change(() => { m.lightMap = new THREE.Texture(); });
  change(() => { m.emissiveIntensity = 0; });
  change(() => { m.color.set('red'); });
  change(() => { m.map = new THREE.Texture(); });
  change(() => { m.map!.offset.x = .1; });
  change(() => { m.needsUpdate = true; });
});

test('M-147: a camera whose list keeps changing rests', () => {
  const often = new Often(3, 10);
  assert.deepEqual([1, 2, 3, 4].map((t) => often.hit(t)), [false, false, false, true]);
  const seldom = new Often(3, 10);
  assert.ok([1, 20, 40, 60, 80].every((t) => !seldom.hit(t)));
});
