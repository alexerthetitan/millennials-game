// M-130: walls that end short of each other are joined when the flat is loaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { closeCorners } from '../shared/level/corners.ts';

/** Upright rectangles: the plane's axis and place, from and to along the other one. */
function walls(name: string, ...sides: ['x' | 'z', number, number, number][]) {
  const position = sides.flatMap(([axis, at, from, to]) => [[from, 0], [to, 0], [to, 2.6], [from, 0], [to, 2.6], [from, 2.6]].flatMap(([s, y]) => axis === 'x' ? [at, y, s] : [s, y, at]));
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  const mesh = new THREE.Mesh(geometry); mesh.name = name; mesh.position.set(3, 0, 1); mesh.scale.setScalar(2);
  const root = new THREE.Group(); root.add(mesh); return { root, mesh };
}
const spans = (mesh: THREE.Mesh) => { const p = mesh.geometry.getAttribute('position'), out: number[][] = []; for (let i = 0; i < p.count; i += 6) { const xs = [0, 1, 2].map((k) => p.getX(i + k)), zs = [0, 1, 2].map((k) => p.getZ(i + k)); out.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)].map((v) => +v.toFixed(4))); } return out; };

test('a wall that ends a few millimetres short goes on to the next one; a wide gap and a wall that meets stay', () => {
  // (In metres twice as much: the mesh is scaled.)
  const { root, mesh } = walls('shell__bath__walls', ['x', 0, 0, .996], ['z', 1, 0, 1], ['x', 1, 0, .98], ['z', 0, -.002, .5]);
  assert.ok(closeCorners(root) > 0);
  assert.deepEqual(spans(mesh), [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 0, .98], [-.002, .5, 0, 0]]);
  assert.equal(closeCorners(root), 0, 'once is enough');
});
test('only walls of the shell', () => {
  const { root } = walls('bath__shelf', ['x', 0, 0, .996], ['z', 1, 0, 1]);
  assert.equal(closeCorners(root), 0);
});
