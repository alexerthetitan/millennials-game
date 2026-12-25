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
  back.show(0);
  assert.equal(mesh.geometry.index!.count, 72, 'seat and armrest stay');
  const ys = [...mesh.geometry.index!.array].map((i) => mesh.geometry.attributes.position.getY(i));
  assert.ok(Math.max(...ys) < .7);
  // On its way: half its height over the seat, in the flat's own axes.
  back.show(.5);
  const part = mesh.children[0] as THREE.Mesh, top = new THREE.Box3().setFromObject(part).max.y;
  assert.ok(part.visible && Math.abs(top - (.47 + (1.05 - .47) / 2)) < .001, `${top}`);
  back.show(1);
  assert.ok(mesh.geometry === whole && !part.visible);
  const steps = [0, .1, .2, .3, .4, .5, .8].map((x) => back.height({ x: 3 + x, z: 5 }));
  assert.ok(steps[1] < .001 && steps[5] > .999 && steps[6] === 1 && steps.every((k, i) => !i || k >= steps[i - 1]), steps.join());
  back.show(0); back.dispose();
  assert.ok(mesh.geometry === whole && !mesh.children.length);
});
