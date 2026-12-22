import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room } from '../server/room.ts';
import { route } from '../server/navigation.ts';
import { doors, landmarks, NO_DOORS, rooms } from '../shared/level/apartment.ts';
import { blocked, move, RADIUS } from '../shared/level/motion.ts';
import { inSweep, openLeaves } from '../shared/level/swing.ts';

function playing() {
  const room = new Room('ABCD');
  room.join('one', 'ABCD');
  room.pick('one', 'alex');
  room.join('two', 'ABCD');
  room.pick('two', 'rada');
  room.start();
  return room;
}
const alex = (room: Room) => room.snapshot().players.find((p) => p.character === 'alex')!;

test('M-048: with every door open each room is still reached from the hall', () => {
  for (const { id } of rooms) assert.ok(route(landmarks.patrol.hall, landmarks.patrol[id]).length, id);
  for (const { id } of doors) assert.ok(openLeaves.has(id), id);
});

test('M-048: a slam shuts the door once, tells the screens, and moves whoever stands in its way', () => {
  const room = playing();
  const box = doors.find((d) => d.id === 'living')!.box;
  // Walk to just inside the living-room door, in the leaf's way.
  const goal = { x: box.x + box.w / 2, z: box.z - .5 };
  for (let i = 0; i < 400 && Math.hypot(alex(room).x - goal.x, alex(room).z - goal.z) > .08; i++) {
    const at = alex(room), next = route(at, goal).find((p) => Math.hypot(p.x - at.x, p.z - at.z) > .12) ?? goal;
    const d = Math.hypot(next.x - at.x, next.z - at.z);
    room.input('one', { x: (next.x - at.x) / d * .5, z: (next.z - at.z) / d * .5, yaw: 0 });
    room.tick();
  }
  assert.ok(inSweep('living', alex(room), RADIUS), 'stands in the way');
  assert.equal(room.slamDoor('living'), true);
  assert.equal(room.slamDoor('living'), false);
  assert.equal(room.snapshot().slam, 'living');
  for (let i = 0; i < 10; i++) { room.input('one', { x: 0, z: 0, yaw: 0 }); room.tick(); }
  assert.equal(inSweep('living', alex(room), RADIUS - .02), false);
  assert.equal(blocked(alex(room), room.snapshot().closed), false);
});

test('M-048: a ghost passes every door, shut or open, and its open leaf; a player does not', () => {
  for (const { id, box } of doors) {
    const leaf = openLeaves.get(id)!, flat = leaf.w > leaf.d;
    // Straight across the open leaf, near its tip.
    const at = { x: leaf.x + leaf.w / 2 - (flat ? 0 : .3), z: leaf.z + leaf.d / 2 - (flat ? .3 : 0) };
    if (!blocked(at, [NO_DOORS])) {
      const to = move(at, flat ? 0 : .3, flat ? .3 : 0, [NO_DOORS]);
      assert.ok(Math.hypot(to.x - at.x, to.z - at.z) > .29, `${id}: the open leaf`);
    }
    const middle = { x: box.x + box.w / 2, z: box.z + box.d / 2 };
    assert.equal(blocked(middle, [NO_DOORS]), false, `${id}: the opening`);
    assert.equal(blocked(middle, [id]), true, `${id}: shut for a player`);
    assert.equal(blocked({ x: leaf.x + leaf.w / 2, z: leaf.z + leaf.d / 2 }, []), true, `${id}: the leaf for a player`);
  }
});
