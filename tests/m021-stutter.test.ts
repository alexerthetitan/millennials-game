// M-021 step 0b: the TV camera wall stuttered in a real game. Frame-time based auto preset, half-rate feeds on the
// lower presets, per-feed room culling, one-time shader/lightmap upload and static batching keep it steady.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { QUALITIES, shouldStepDown } from '../shared/quality.ts';
import * as THREE from 'three';
import { doors, rooms, DOOR_ROOMS, WALL_HEIGHT } from '../shared/level/apartment.ts';
import { feeds, onCamera } from '../shared/level/cameras.ts';
import { batch } from '../shared/level/model.ts';
import { createWorld, SEEN_FROM } from '../shared/world.ts';

const frames = (ms: number, n = 180) => Array.from({ length: n }, () => ms);

test('auto preset reads frame times, not just mean fps', () => {
  assert.equal(shouldStepDown(frames(8.3, 360)), false, '120 Hz');
  assert.equal(shouldStepDown(frames(16.7)), false, '60 Hz');
  assert.equal(shouldStepDown(frames(20, 150)), false, 'a 50 Hz TV at its vsync never steps down');
  // The judder the playtest saw: alternating 16.7 / 25 ms frames average 48 fps but hitch every other frame.
  assert.equal(shouldStepDown(Array.from({ length: 140 }, (_, i) => i % 2 ? 25 : 16.7)), true, 'judder');
  assert.equal(shouldStepDown(frames(25, 120)), true, '40 fps');
  // One stall in a 3 s window (a GC, a texture) is not a slow TV.
  assert.equal(shouldStepDown([...frames(16.7, 179), 200]), false, 'one stall');
  assert.equal(shouldStepDown([30, 30]), false, 'too few frames to judge');
});

test('presets: high draws the focused feed every frame with post; lower ones draw half the feeds per frame', () => {
  assert.deepEqual([QUALITIES.high.stride, QUALITIES.medium.stride, QUALITIES.low.stride], [1, 2, 2]);
  assert.deepEqual([QUALITIES.high.others, QUALITIES.medium.others, QUALITIES.low.others], [2, undefined, undefined], 'M-040: WebGPU, feeds out of focus');
  const monitor = readFileSync('host/monitor.ts', 'utf8');
  assert.match(monitor, /offscreen && !full && \(index \+ frames\) % stride\) continue/, 'skipped feeds keep last frame; all redraw after a resize');
  assert.match(monitor, /world\.prepare\(renderer, cameras\[0\]/, 'shaders and lightmaps upload before the round');
  assert.match(monitor, /matrixWorldAutoUpdate = false/);
});

test('each feed draws its room and the rooms behind its doors; the hall sees all', () => {
  assert.deepEqual([...SEEN_FROM.get('hall')!].sort(), rooms.map((r) => r.id).sort());
  for (const { id } of rooms) {
    const seen = SEEN_FROM.get(id)!;
    assert.ok(seen.has(id) && seen.has('hall'), id);
    if (id !== 'hall') assert.ok(seen.size <= 3, `${id} draws ${[...seen]}`);
  }
});

test('no feed can see a doorway into a room it does not draw', () => {
  // One-hop culling is safe only while every other door is out of the camera's picture or behind a wall.
  for (const feed of feeds) {
    const seen = SEEN_FROM.get(feed.id)!;
    for (const door of doors) {
      const sides = DOOR_ROOMS.get(door.id)!;
      if (sides.every((room) => seen.has(room))) continue;
      for (const [fx, fz] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]]) {
        for (const h of [.1, 1, 2]) {
          const at = { x: door.box.x + fx * door.box.w, z: door.box.z + fz * door.box.d };
          assert.equal(onCamera(feed.id, at, h, 1), false, `${feed.id} sees door ${door.id} (${sides}) at ${h} m`);
        }
      }
    }
  }
  assert.ok(WALL_HEIGHT > 2);
});

test('batch() merges a room\'s opaque meshes in world space and leaves leaves, glass and mirrored ones alone', () => {
  const root = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial();
  const glass = new THREE.MeshBasicMaterial({ transparent: true });
  const quantized = (scale: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array([0, 0, 0, 32767, 0, 0, 0, 32767, 0]), 3, true));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array([0, 0, 127, 0, 0, 127, 0, 0, 127]), 3, true));
    g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array([.1, .2, .3, .4, .5, .6]), 2));
    const mesh = new THREE.Mesh(g, paint);
    mesh.scale.setScalar(scale);
    return mesh;
  };
  const a = quantized(2), b = quantized(1);
  b.position.set(5, 0, 0);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(), glass);
  const mirrored = quantized(1);
  mirrored.scale.x = -1;
  const node = new THREE.Group();
  node.add(a, b, pane, mirrored);
  root.add(node);
  root.updateMatrixWorld(true);
  const byRoom = new Map([['living' as const, [node as THREE.Object3D]]]);
  batch(root, byRoom);
  const merged = root.children.find((c) => c.name === 'batch__living') as THREE.Mesh;
  assert.ok(merged, 'one batch');
  const pos = merged.geometry.getAttribute('position');
  assert.equal(pos.count, 6);
  assert.ok(Math.abs(pos.getX(1) - 2) < 1e-3, 'scaled and denormalized');
  assert.ok(Math.abs(pos.getX(3) - 5) < 1e-3, 'translated');
  assert.ok(Math.abs(merged.geometry.getAttribute('normal').getZ(4) - 1) < 1e-6);
  assert.ok(Math.abs(merged.geometry.getAttribute('uv1').getY(5) - .6) < 1e-6, 'lightmap UVs kept');
  assert.equal(pane.parent, node, 'glass stays');
  assert.equal(mirrored.parent, node, 'mirrored stays');
  assert.equal(a.parent, null);
  assert.deepEqual(byRoom.get('living')!.includes(merged), true);
});

test('prepare() compiles with the feeds\' render target bound', async () => {
  // createWorld draws small pictures (the props' labels) on 2D canvases: a do-nothing canvas is enough here.
  const ctx = new Proxy({}, { get: (_t, key) => key === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(key)) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
  const world = createWorld(true);
  const target = { isTarget: true };
  let bound: unknown = null, during: unknown = 'never';
  const renderer = {
    getRenderTarget: () => bound,
    setRenderTarget(t: unknown) { bound = t; },
    initTexture() {},
    compileAsync() { during = bound; return Promise.resolve(); },
  };
  const model = { root: new THREE.Group(), leaves: new Map(), shapes: new Map(), byRoom: new Map(), surfaces: () => [], coat: () => new THREE.MeshBasicMaterial(), relight() {}, lightmaps: [], views: [], showView: () => false,
    setDark() {}, dispose() {} };
  world.attach(model as never);
  await world.prepare(renderer as never, new THREE.PerspectiveCamera(), target as never);
  assert.equal(during, target);
  assert.equal(bound, null, 'restored');
});
