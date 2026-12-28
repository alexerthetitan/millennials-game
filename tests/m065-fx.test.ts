import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { HZ } from '../shared/constants.ts';
import { TOP } from '../shared/level/stairs.ts';
import { taps } from '../shared/level/apartment.ts';
import { gpuKit } from '../shared/gpu/kit.ts';
import { outlet, runningWater, mouths } from '../shared/fx/water.ts';
import { frozen } from '../shared/fx/ice.ts';
import type { Fx } from '../shared/fx/textures.ts';

function maps(gpu = false): Fx {
  const sky = new THREE.CubeTexture();
  return { material: gpu ? gpuKit.fx : undefined, phone: !gpu,
    water: new THREE.Texture(), frost: new THREE.Texture(), probe: () => sky, dispose() {} };
}
const state = (tick: number, floor?: number, odd: string[] = [], water: string[] = [], tub?: { at: number; level: number }) =>
  ({ tick, dark: [], temperature: 18, water, tub, stairs: floor === undefined ? undefined : { floor, odd, since: 0, here: 1, all: 1, gate: false } });

test('M-065: all four outlets, and no new tap, including the phone pack without tap nodes', () => {
  assert.deepEqual(taps.map((p) => p.id).sort(), Object.keys(mouths).sort());
  for (const { id, box } of taps) {
    const [x, y, z, bottom] = mouths[id];
    assert.ok(x > box.x && x < box.x + box.w && z > box.z && z < box.z + box.d && y > bottom, id);
    const flow = runningWater(maps(), id, id.startsWith('bath2') ? 'bath2' : 'bath', false)!;
    assert.deepEqual(flow.mesh.children[0].position.toArray(), [x, y, z]);
    assert.equal(flow.update(state(0), false), false);
  }
  assert.equal(runningWater({ ...maps(), probe: () => undefined }, 'bathtub', 'bath', true), undefined);
});

test('M-065: the stream ends at the rising surface, draining leaves no stream, black only follows the outstanding find', () => {
  const tub = runningWater(maps(), 'bathtub', 'bath', false)!;
  const [stream, water] = tub.mesh.children as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  tub.update(state(8 * HZ, undefined, [], ['bathtub'], { at: 0, level: 0 }), true);
  assert.equal(stream.position.y - stream.material.uniforms.size.value.y, water.position.y);
  assert.equal(tub.update(state(9 * HZ, undefined, [], [], { at: 8 * HZ, level: .2 }), false), true);
  assert.ok(!stream.visible && water.visible);
  assert.equal(tub.update(state(10 * HZ, TOP, ['tub']), false), true);
  assert.equal(water.material.uniforms.black.value, 1);
  assert.equal(tub.update(state(11 * HZ, TOP, ['feet']), false), false);
  assert.equal(tub.update(state(12 * HZ, TOP - 1, ['tub']), false), false);
});

test('M-065: all ice layers leave together and hits reuse one material', () => {
  const ice = frozen(maps(), false);
  const material = ice.block.material as THREE.ShaderMaterial;
  for (let hits = 0; hits <= 3; hits++) {
    ice.update(true, hits, true);
    assert.ok(ice.block.visible && ice.frost.visible && ice.steam.visible);
    assert.equal(ice.block.material, material);
    assert.equal(material.uniforms.cracks.value, hits);
  }
  ice.update(false, 4, true);
  assert.ok(!ice.block.visible && !ice.frost.visible && !ice.steam.visible);
});

test('M-065: all WebGPU effects use transparent nodes and leave depth intact', () => {
  const fx = maps(true), ice = frozen(fx, true), tub = runningWater(fx, 'bathtub', 'bath', true)!;
  for (const part of [ice.block, ice.frost, ice.steam, ...tub.mesh.children]) {
    const material = (part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material;
    assert.ok('isNodeMaterial' in material && material.isNodeMaterial);
    assert.ok(material.transparent && !material.depthWrite);
  }
});

test('M-065: fallback streams stay attached without maps and all replacement parts warm up', () => {
  const parent = new THREE.Group(), plain = new THREE.Mesh(new THREE.CylinderGeometry(), new THREE.MeshBasicMaterial());
  parent.add(plain);
  const tap = outlet('bathtub', 'bath', plain, true);
  assert.equal(tap.attach(), false);
  assert.equal(tap.mesh, plain);
  assert.ok(tap.update(state(0), true));
  assert.equal(tap.attach(maps()), true);
  assert.equal(plain.parent, null);
  assert.equal(tap.mesh.parent, parent);
  assert.equal(tap.update(state(0), false), false);
  const restore: THREE.Object3D[] = [];
  tap.warm(restore);
  assert.equal(restore.length, 3);
  assert.ok(restore.every((part) => part.visible && !part.frustumCulled));
});
