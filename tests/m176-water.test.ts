import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Taps } from '../server/taps.ts';
import { HZ } from '../shared/constants.ts';
import { tubLevel, wetness } from '../shared/fx/level.ts';
import { steamAt } from '../shared/fx/shower.ts';
import { runningWater } from '../shared/fx/water.ts';
import { gpuKit } from '../shared/gpu/kit.ts';
import type { Fx } from '../shared/fx/textures.ts';

function table() {
  let tick = 0;
  const taps = new Taps(() => tick);
  return { taps, at: (seconds: number) => { tick = seconds * HZ; }, page: () => ({ tick, water: [...taps.keys()], ...taps.view() }) };
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('M-176: a page that stalled or came late shows the same tub as one that saw every tick', () => {
  const t = table();
  assert.equal(t.page().tub, undefined);
  t.at(2); t.taps.set('bathtub', 2 * HZ);
  t.at(7); near(tubLevel(t.page()), .125);
  // The same snapshot again (a pause): it holds.
  near(tubLevel(t.page()), .125);
  t.taps.delete('bathtub');
  t.at(8); near(tubLevel(t.page()), .109);
  t.taps.set('bathtub', 8 * HZ);
  t.at(60); near(tubLevel(t.page()), .25);
  t.taps.delete('bathtub');
  t.at(70); near(tubLevel(t.page()), .09);
  t.at(90);
  assert.equal(tubLevel(t.page()), 0);
  assert.equal(t.page().tub, undefined, 'a dry tub is not sent');
});

test('M-176: a new round or a checkpoint empties the tub at once; other taps leave it alone', () => {
  const t = table();
  t.taps.set('bathtub', 0);
  t.at(8); t.taps.set('bath2Shower', 8 * HZ);
  near(tubLevel(t.page()), .2);
  t.taps.clear();
  assert.deepEqual(t.page(), { tick: 8 * HZ, water: [] });
  assert.equal(tubLevel(t.page()), 0);
});

test('M-176: the shower wets the tray and the wall, dries slowly, steams less in a warm flat; WebGL and WebGPU', () => {
  const wet = wetness();
  assert.equal(wet(0, true), 0);
  assert.equal(wet(3 * HZ, true), 1);
  assert.ok(wet(10 * HZ, false) > .5);
  assert.equal(wet(40 * HZ, false), 0);
  assert.ok(steamAt(16) > steamAt(20) && steamAt(20) > steamAt(23) && steamAt(23) > 0);
  const sky = new THREE.CubeTexture();
  for (const gpu of [false, true]) {
    const fx: Fx = { material: gpu ? gpuKit.fx : undefined, phone: !gpu, water: new THREE.Texture(), frost: new THREE.Texture(), probe: () => sky, dispose() {} };
    const flow = runningWater(fx, 'bath2Shower', 'bath2', gpu)!;
    const see = (tick: number, on: boolean) => {
      const any = flow.update({ tick, dark: [], stairs: undefined, temperature: 18, water: on ? ['bath2Shower'] : [] }, on);
      return [any, ...flow.mesh.children.map((part) => part.visible)];
    };
    //                                  any    stream tray   wall   drops  steam
    assert.deepEqual(see(0, false), [false, false, false, false, false, false]);
    assert.deepEqual(see(HZ, true), [true, true, true, true, true, true]);
    assert.deepEqual(see(4 * HZ, false), [true, false, true, true, false, true]);
    assert.deepEqual(see(60 * HZ, false), [false, false, false, false, false, false]);
    for (const part of flow.mesh.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) assert.ok(part.material.transparent && !part.material.depthWrite);
  }
});
