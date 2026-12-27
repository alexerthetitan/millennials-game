// M-167: chase 9, the tall man made of cockroaches: which mistakes are death, and that he is where the scene needs him.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chase } from '../server/chase.ts';
import { createMan, newBody, stands } from '../shared/roachman/man.ts';
import * as THREE from 'three';

/** Plays it. `pick`: 0 LIGHT, 1 RUN, none: silent. `miss`: which of the three rings are missed. */
function play(pick: 0 | 1 | undefined, miss: readonly number[]) {
  const it = new Chase('roachman', 'alex', 0), parts: string[] = [];
  for (let now = 0; now < 1200; now++) {
    const v = it.view();
    if (parts.at(-1) !== v.part) parts.push(v.part);
    if (v.part === 'stands' && pick !== undefined && now === v.at + 20) it.act({ part: v.part, at: now, pick }, now);
    v.marks?.forEach((m, i) => { if (m.at === now && !miss.includes(i)) it.act({ part: v.part, at: now }, now); });
    if (it.tick(now, true)) break;
  }
  return { parts, won: it.view().end?.won, dead: it.dead };
}

test('M-167: both ways lead to the door, and the first miss is not death', () => {
  assert.deepEqual(play(0, []), { parts: ['run', 'stands', 'light', 'brush', 'out'], won: true, dead: false });
  assert.deepEqual(play(1, [1]), { parts: ['run', 'stands', 'through', 'brush', 'out'], won: true, dead: false });
});
test('M-167: the second one is', () => {
  assert.deepEqual(play(1, [0, 1]), { parts: ['run', 'stands', 'through', 'brush', 'taken'], won: false, dead: true });
  assert.deepEqual(play(undefined, [2]).parts.at(-1), 'taken');
});
test('M-167: he stands taller than a door is high, and every one of his cockroaches is drawn once', () => {
  const geometry = Array.from({ length: 16 }, () => new THREE.BufferGeometry()), man = createMan(400, geometry, new THREE.Material(), new THREE.Material()), body = newBody();
  stands(body, { x: 8, z: 9, yaw: Math.PI, t: 0 });
  man.update({ body, gathers: Infinity }, 1);
  const bugs = (man.group.children as THREE.InstancedMesh[]).slice(0, 16), at = new THREE.Matrix4(); let n = 0, top = 0;
  for (const mesh of bugs) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, at); n++; top = Math.max(top, at.elements[13]); assert.ok(at.elements.every(Number.isFinite)); }
  assert.equal(n, 400);
  assert.ok(top > 2.1 && top < 2.6, `${top}`);
});
