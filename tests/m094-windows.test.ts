import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cues, draftLevel } from '../shared/cues.ts';
import { RADIUS } from '../shared/level/motion.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { AIRING, createWindows, givesWay } from '../shared/windows.ts';

const G = .23;
test('M-094: a sash stops before whoever stands in its way, and opens freely past anybody out of its reach', () => {
  assert.equal(givesWay(1.3, .9, .9, 1.2, false, G), 1.3, 'out of reach');
  const before = givesWay(1.3, .9, .5, .5, false, G);
  assert.ok(before < Math.PI / 4 && before > 0, 'stops short of them');
  assert.ok(Math.sin(Math.PI / 4 - before) * Math.hypot(.5, .5) >= G - 1e-9, 'and touches nobody');
  assert.ok(givesWay(.8, .9, .5, .5, true, G) > Math.PI / 4, 'from behind it is pushed out');
  assert.ok(givesWay(1.3, .9, .05, .3, true, G) <= AIRING.most, 'never into the wall');
});
test('M-094: the wind blows while a window is open, louder near it, and the sash is heard when it shuts', () => {
  const at = (windows: string[], x: number, tick = 1) => ({ phase: 'playing', tick, windows, players: [{ character: 'rada', x, z: 2.4 }], closed: [], water: [], clothes: [], dark: [], act: 1 }) as unknown as Snapshot;
  assert.equal(draftLevel(at([], 11), 'rada'), 0);
  assert.ok(draftLevel(at(['living'], 11), 'rada') > draftLevel(at(['living'], 8), 'rada'));
  assert.ok(draftLevel(at(['living'], 11)) > 0, 'on the TV too');
  const on = (floor: number) => draftLevel({ ...at(['living'], 11), stairs: { floor } } as unknown as Snapshot, 'rada');
  assert.ok(on(HOME) > 0 && on(0) > 0 && on(TOP) === 0, 'in the real flat only');
  assert.ok(cues(at(['living'], 11), at([], 11, 2), 'rada').some((cue) => cue.name === 'cupboardClose'));
});

/** A window as tools/blender/shell.py builds it, in an east wall, in one mesh. */
function flat() {
  const root = new THREE.Group(), box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const parts = [[-1.06, 1.06, 0, .065], [-1.06, 1.06, 1.385, 1.45], [-1.06, -.995, .065, 1.385], [.995, 1.06, .065, 1.385], [-.04, .04, .065, 1.385]].map(([z0, z1, y0, y1]) => box(11.9, 11.97, .85 + y0, .85 + y1, 2.4 + z0, 2.4 + z1));
  for (const [a, b] of [[-.991, -.044], [.044, .991]]) for (const [z0, z1, y0, y1] of [[a, b, .069, .124], [a, b, 1.326, 1.381], [a, a + .055, .124, 1.326], [b - .055, b, .124, 1.326]]) parts.push(box(11.888, 11.945, .85 + y0, .85 + y1, 2.4 + z0, 2.4 + z1));
  const frame = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial()), room = new THREE.Mesh(box(0, 12, -.1, 0, 0, 12), new THREE.MeshBasicMaterial());
  frame.name = 'shell__living__window0_frame';
  root.add(room, frame);
  return { root, frame };
}
test('M-094: the sashes swing into the room, shut again, and go through nobody who walks there', () => {
  const { root, frame } = flat(), whole = frame.geometry, windows = createWindows(root), [w] = windows.list;
  assert.equal(w.sashes.length, 2);
  assert.equal(w.sashes[0].pivot.children.length, 1);
  let now = 0;
  const step = (open: boolean, at?: { x: number; z: number }) => { now += 1000 / 60; windows.update({ windows: open ? ['living'] : [], players: at ? [{ character: 'rada', ...at }] : [] } as unknown as Parameters<typeof windows.update>[0], now); };
  step(false);
  assert.equal(frame.geometry, whole, 'shut: one piece');
  for (let i = 0; i < 180; i++) step(true);
  root.updateMatrixWorld(true);
  for (const s of w.sashes) {
    assert.ok(s.pivot.visible && s.angle > 1);
    const box = new THREE.Box3(), leaf = s.pivot.children[0] as THREE.Mesh, at = leaf.geometry.getAttribute('position');
    // Only the vertices this sash draws: the whole window shares them.
    for (const i of leaf.geometry.index!.array) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(leaf.matrixWorld));
    assert.ok(box.min.x < 11.888 - .8 && box.max.x < 11.97, 'into the room, not into the street');
  }
  const clear = (at: { x: number; z: number }) => Math.min(...w.sashes.map((s) => {
    const along = (s.hinge - at.z) * s.sign, out = w.plane - at.x, l = THREE.MathUtils.clamp(along * Math.cos(s.angle) + out * Math.sin(s.angle), 0, s.width);
    return Math.hypot(along - l * Math.cos(s.angle), out - l * Math.sin(s.angle));
  }));
  const walk = (from: [number, number], to: [number, number]) => {
    const n = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 1.8 * 60);
    let least = Infinity;
    for (let i = 0; i <= n; i++) { const at = { x: from[0] + (to[0] - from[0]) * i / n, z: from[1] + (to[1] - from[1]) * i / n }; step(true, at); least = Math.min(least, clear(at)); }
    return least;
  };
  for (const z of [1.7, 2, 2.4, 2.8, 3.1]) {
    for (let i = 0; i < 120; i++) step(true);
    const there = walk([10, z], [11.6, z]), back = walk([11.6, z], [10, z]);
    assert.ok(Math.min(there, back) >= RADIUS - .01, `to the window and back at z ${z}: ${there.toFixed(2)} ${back.toFixed(2)}`);
  }
  for (let i = 0; i < 120; i++) step(true);
  // North of the window the wardrobe stands: nobody walks on past there.
  const past = walk([11.2, 4.4], [11.2, 1.2]);
  assert.ok(past >= RADIUS - .01, `along the wall ${past.toFixed(2)}`);
  // On their own phone the camera is ahead of the snapshots: the sash keeps clear of the camera.
  for (let x = 10; x <= 11.5; x += .03) {
    now += 1000 / 60;
    windows.update({ windows: ['living'], players: [{ character: 'rada', x: x - .25, z: 1.9 }] } as unknown as Parameters<typeof windows.update>[0], now, { character: 'rada', x, z: 1.9 });
    assert.ok(clear({ x, z: 1.9 }) >= RADIUS - .01, `own eye at ${x.toFixed(2)}`);
  }
  // The outline is the frame's: no sash in it, wherever they stand.
  const shape = new THREE.Box3().setFromBufferAttribute(windows.shape('living')!.getAttribute('position') as THREE.BufferAttribute);
  assert.ok(shape.min.x >= 11.9 - 1e-4 && shape.max.z - shape.min.z > 2.1);
  for (let i = 0; i < 60; i++) step(false);
  assert.equal(frame.geometry, whole);
  assert.ok(w.sashes.every((s) => !s.pivot.visible && s.angle === 0));
});
