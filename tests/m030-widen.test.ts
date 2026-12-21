// M-030 step 9: the Blender scene is the plan as measured; the game stretches it (apartment.ts WIDEN). unwiden() takes a
// game x back, for the layout the bake applies and the export the Blender scripts build from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { furniture, unwiden, widen } from '../shared/level/apartment.ts';
import { widenModel } from '../shared/level/model.ts';

test('unwiden undoes widen on both sides of the band and inside it', () => {
  for (const x of [0, 3.2, 6.69, 6.71, 6.74, 6.77, 6.9, 7.3, 10.3, 13]) assert.ok(Math.abs(unwiden(widen(x)) - x) < 1e-9, String(x));
});

test('the Blender layout is the plan as measured (pre-widen), with every collider of the game', () => {
  const layout = JSON.parse(readFileSync(new URL('../tools/layout/apartment.json', import.meta.url), 'utf8'));
  const ids = new Set(layout.furniture.map((f: { id: string }) => f.id));
  for (const piece of furniture) assert.ok(ids.has(piece.id), piece.id);
  // The kitchen stool: plan x 717 px = (717 - 73) / 66 m as measured; 0.485 m more in the game.
  const stool = layout.furniture.find((f: { id: string }) => f.id === 'kitchenStoolWest');
  assert.ok(Math.abs(stool.box.x - (717 - 73) / 66) < 2e-3, String(stool.box.x));
  const game = furniture.find((f) => f.id === 'kitchenStoolWest')!;
  assert.ok(Math.abs(game.box.x - stool.box.x - 32 / 66) < 2e-3);
});

test('a piece the bake stood at unwiden(x) lands on x after the stretch, riders with it, the shell still stretches', () => {
  const root = new THREE.Group();
  const box = (name: string, x: number, w: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, .5, .3), new THREE.MeshBasicMaterial());
    mesh.name = name; mesh.position.set(x, .25, 4.95); return mesh;
  };
  // The cube shelf of the layout: game x 7.05, inside the band (6.697-7.258 after the stretch).
  const shelf = box('hall__cubeShelf', unwiden(7.05), .89);
  shelf.userData.layout = [7.05, 4.95, 0];
  const rider = box('hall__plush', unwiden(7.05) + .2, .2);
  rider.userData.layout = [7.05, 4.95, 0];
  const wall = box('shell__hall__walls', unwiden(6.9), .3);   // across the band: stretched, not moved whole
  const east = box('living__sofa', 9, 1);                        // east of it: moved by the whole shift
  root.add(shelf, rider, wall, east);
  root.updateMatrixWorld(true);
  widenModel(root);
  root.updateMatrixWorld(true);
  const centre = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).x;
  assert.ok(Math.abs(centre(shelf) - 7.05) < 1e-3, String(centre(shelf)));
  assert.ok(Math.abs(centre(rider) - (7.05 + .2)) < 1e-3, String(centre(rider)));
  assert.ok(Math.abs(centre(east) - widen(9)) < 1e-3, String(centre(east)));
  const size = new THREE.Box3().setFromObject(wall).getSize(new THREE.Vector3()).x;
  assert.ok(size > .3 + .4, String(size));
});
