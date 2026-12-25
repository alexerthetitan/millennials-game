// M-125: the gaming chair has no back in the picture of who sits on it, and all of it for everybody else.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSeatBack } from '../shared/seat-back.ts';

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

test('only the back goes, and it comes back whole', () => {
  // Who sits there looks along -z (yaw 0): the back is at +z.
  const chair = new THREE.Group(), whole = mergeGeometries([box(.4, .1, .4, 0, .45, 0), box(.4, .6, .08, 0, .75, .25), box(.05, .04, .3, .25, .67, -.02)]);
  const mesh = new THREE.Mesh(whole), seat = { x: 3, z: 5, yaw: 0 };
  chair.add(mesh); chair.position.set(3, 0, 5); chair.updateMatrixWorld(true);
  const back = createSeatBack(chair, seat);
  assert.equal(back.size, 1);
  back.show(false);
  assert.equal(mesh.geometry.index!.count, 72, 'seat and armrest stay');
  const ys = [...mesh.geometry.index!.array].map((i) => mesh.geometry.attributes.position.getY(i));
  assert.ok(Math.max(...ys) < .7);
  back.show(true);
  assert.equal(mesh.geometry, whole);
  assert.ok(back.at({ x: 3.05, z: 5 }) && !back.at({ x: 3.5, z: 5 }));
  back.show(false); back.dispose();
  assert.equal(mesh.geometry, whole);
});
