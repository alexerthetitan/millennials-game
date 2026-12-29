// M-203: what the phones leave out of the picture is never in sight: checked against straight lines through the plan's walls.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BALCONY, doors, frontDoor, roomAt, rooms, walls, type Point, type Rect } from '../shared/level/apartment.ts';
import { boxInSight, pictureOf, sightsOf } from '../shared/level/behindwalls.ts';

let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const somewhere = (): Point => { const areas = rooms.flatMap((r) => [...r.areas]), a = areas[Math.floor(random() * areas.length)]; return { x: a.x + random() * a.w, z: a.z + random() * a.d }; };
function crosses(a: Point, b: Point, box: Rect) {
  let enter = 0, exit = 1;
  for (const [from, to, low, size] of [[a.x, b.x, box.x, box.w], [a.z, b.z, box.z, box.d]]) {
    const d = to - from;
    if (Math.abs(d) < 1e-9) { if (from < low || from > low + size) return false; continue; }
    const t = [(low - from) / d, (low + size - from) / d].sort((p, q) => p - q);
    enter = Math.max(enter, t[0]); exit = Math.min(exit, t[1]);
  }
  return enter <= exit;
}
const solid = (at: Point) => walls.some((w) => at.x >= w.x && at.x <= w.x + w.w && at.z >= w.z && at.z <= w.z + w.d);

test('M-203: whatever a straight line reaches is drawn, with any doors shut, and much of the rest is not', () => {
  let seen = 0, left = 0, unseen = 0;
  for (let n = 0; n < 60000; n++) {
    const eye = somewhere(), at = somewhere();
    if (solid(eye) || solid(at)) continue;
    const shut = doors.filter((d) => d.id !== BALCONY && !d.glass && random() < .4), closed = shut.map((d) => d.id as string);
    if (shut.some((d) => crosses(eye, eye, d.box) || crosses(at, at, d.box))) continue;
    const drawn = boxInSight(sightsOf(eye, roomAt(eye), undefined, (id) => closed.includes(id)), eye, { ...at, w: .01, d: .01 });
    if (![...walls, frontDoor, ...shut.map((d) => d.box)].some((w) => crosses(eye, at, w))) { seen++; assert.ok(drawn, JSON.stringify({ eye, at, closed })); }
    else { unseen++; if (!drawn) left++; }
  }
  assert.ok(seen > 5000);
  assert.ok(left / unseen > .8, `${left} of ${unseen}`);
});

test('M-203: what the camera has in its picture is within its reach on the plan, whichever way it looks', () => {
  const camera = new THREE.PerspectiveCamera(70, 2.1, .05, 60), p = new THREE.Vector3();
  let behind = 0;
  for (let n = 0; n < 20000; n++) {
    if (n % 20 === 0) {
      const eye = somewhere();
      camera.position.set(eye.x, 1.5, eye.z);
      camera.rotation.set((random() - .5) * 2.6, random() * 7 - 3.5, (random() - .5) * .6, 'YXZ');
      camera.updateMatrixWorld();
    }
    const at = somewhere(), eye = { x: camera.position.x, z: camera.position.z };
    if (solid(eye) || solid(at) || roomAt(at) === roomAt(eye) || walls.some((w) => crosses(eye, at, w))) continue;
    p.set(at.x, random() * 2.6, at.z).project(camera);
    const drawn = boxInSight(sightsOf(eye, roomAt(eye), pictureOf(camera)), eye, { ...at, w: .01, d: .01 });
    if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1) assert.ok(drawn, JSON.stringify({ at, eye, rotation: camera.rotation }));
    else if (!drawn) behind++;
  }
  assert.ok(behind > 500, String(behind));
  // A mirror's: its near plane is the glass, the sides stay.
  const plain = pictureOf(camera), depth = camera.projectionMatrix.elements;
  depth[2] = .4; depth[6] = -.2; depth[10] = .7; depth[14] = -.9;
  assert.deepEqual(pictureOf(camera), plain);
});
