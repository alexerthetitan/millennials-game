// M-203: the part of a mirror's picture that its glass shows is drawn alone, every pixel where it was.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { cornersOf, mirrorPart } from '../shared/level/mirrorpart.ts';

const W = 512, H = 236;
function eye(x: number, z: number, yaw = 0) {
  const camera = new THREE.PerspectiveCamera(70, W / H, .05, 40);
  camera.position.set(x, 1.5, z);
  camera.rotation.y = yaw;
  camera.updateMatrixWorld();
  return camera;
}
const glass = new THREE.Matrix4().makeTranslation(0, 1.2, -3), corners = cornersOf(new THREE.PlaneGeometry(.6, 2));
/** Where a point of the flat lands, in pixels of the whole picture. */
function pixel(p: THREE.Vector3, projection: THREE.Matrix4, camera: THREE.Camera, x = 0, y = 0, w = W, h = H) {
  const c = p.clone().applyMatrix4(camera.matrixWorldInverse).applyMatrix4(projection);
  return [x + (c.x + 1) / 2 * w, y + (c.y + 1) / 2 * h, c.z];
}
test('a point drawn in the part lands on the same pixel, at the same depth', () => {
  const camera = eye(.3, 0, .1), part = mirrorPart(corners, glass, camera, W, H)!;
  assert.ok(part.w * part.h < W * H / 3, 'a small part');
  const cut = camera.projectionMatrix.clone().premultiply(part.crop);
  for (const p of [new THREE.Vector3(0, 1.2, -3), new THREE.Vector3(.2, .4, -5), new THREE.Vector3(-.3, 2, -8)]) {
    pixel(p, cut, camera, part.x, part.y, part.w, part.h).forEach((n, i) => assert.ok(Math.abs(n - pixel(p, camera.projectionMatrix, camera)[i]) < 1e-6));
  }
  for (const corner of corners) {
    const [x, y] = pixel(corner.clone().applyMatrix4(glass), camera.projectionMatrix, camera);
    assert.ok(x < 0 || x > W || x >= part.x && x <= part.x + part.w);
    assert.ok(y < 0 || y > H || y >= part.y && y <= part.y + part.h);
  }
});
test('beside the eye or behind it: the whole picture, as before', () => {
  assert.equal(mirrorPart(corners, glass, eye(0, -3.5), W, H), undefined);
  assert.equal(mirrorPart(corners, glass, eye(0, -2.9), W, H), undefined);
});
