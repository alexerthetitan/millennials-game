// M-128: a clip's heads and hands against walls, panes, doors and furniture (shared/level/clearance.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { along, clearPath, HEAD, OVER, within } from '../shared/level/clearance.ts';
import { doors, furniture, landmarks, roomAt, rooms, type Point } from '../shared/level/apartment.ts';
import { blocked, RADIUS } from '../shared/level/motion.ts';
import { clips, pathOf, skeleton, thin } from './clip-path.ts';

const all = doors.map((door) => door.id);
test('along: a place that looks along -z has its left at -x and what is ahead at smaller z', () => {
  const [p] = along({ x: 5, z: 5, yaw: 0 }, [[.3, 1]]);
  assert.deepEqual([+p.x.toFixed(3), +p.z.toFixed(3)], [4.7, 4]);
  const [q] = along({ x: 5, z: 5, yaw: Math.PI / 2 }, [[.3, 1]]);
  assert.deepEqual([+q.x.toFixed(3), +q.z.toFixed(3)], [4, 5.3]);
});

test('free floor for the feet is not enough: ahead of every wall there is a place where the head would be through it', () => {
  const living = rooms.find((r) => r.id === 'living')!.areas[0], z = landmarks.patrol.living.z;
  const at = (x: number) => ({ x, z, yaw: -Math.PI / 2 });
  let feet = 0, head = 0;
  for (let x = landmarks.patrol.living.x; x < living.x + living.w; x += .05) { if (!blocked(at(x), [])) feet = x; if (clearPath(at(x), [[0, 0], [0, .5]], [], 'living')) head = x; }
  assert.ok(feet > 0 && head > 0 && feet - head > .3, `${feet} ${head}`);
});

test('doors: an open doorway lets a path through, a shut one does not, and a room given keeps it in', () => {
  let through = 0, shut = 0;
  for (const room of rooms) for (const a of room.areas) for (let x = a.x + .1; x < a.x + a.w; x += .2) for (let z = a.z + .1; z < a.z + a.d; z += .2) for (let i = 0; i < 4; i++) {
    const at = { x, z, yaw: i * Math.PI / 2 }, path = Array.from({ length: 13 }, (_, k) => [0, k * .1] as const), end = along(at, path).at(-1)!;
    if (roomAt(at) !== room.id || roomAt(end) === room.id || !within(end) || !clearPath(at, path, [])) continue;
    through++;
    if (!clearPath(at, path, all)) shut++;
    assert.ok(!clearPath(at, path, [], room.id), 'kept in its room');
  }
  // (Not every opening has a door.)
  assert.ok(through > 5 && shut > through / 2, `${through} ${shut}`);
});

test('furniture: a head goes over what is low and not through what is high; feet keep their distance from both', () => {
  let low = 0, high = 0;
  for (const piece of furniture) {
    const at: Point = { x: piece.box.x + piece.box.w / 2, z: piece.box.z + piece.box.d / 2 };
    if (!blocked(at, [])) continue;
    if (piece.height > OVER) { assert.ok(blocked(at, [], HEAD, OVER), piece.id); high++; } else if (!blocked(at, [], HEAD, OVER)) low++;
  }
  assert.ok(low > 3 && high > 3, `${low} ${high}`);
});

test('blocked: without the new numbers it is what it was', () => {
  for (let x = 1; x < 13; x += .23) for (let z = .6; z < 13; z += .23) assert.equal(blocked({ x, z }, []), blocked({ x, z }, [], RADIUS, 0));
});

test('a path from a clip: his head gets well past his feet, and the short list stands for all of it', async () => {
  const path = pathOf(skeleton('shared/sebi/phone/sebi.glb'), await clips('shared/sebi/moves.glb'), 'Pull_Rada', 1.3, 3.25), list = thin(path);
  assert.ok(Math.max(...path.map((p) => p.ahead)) > 1.7);
  assert.ok(list.length < path.length);
  for (const p of path) assert.ok(list.some(([left, ahead]) => Math.hypot(left - p.left, ahead - p.ahead) < .06));
});
