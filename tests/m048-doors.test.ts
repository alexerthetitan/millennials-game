import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room } from '../server/room.ts';
import { route } from '../server/navigation.ts';
import { DOOR_ROOMS, doors, landmarks, NO_DOORS, roomAt, rooms } from '../shared/level/apartment.ts';
import { prediction } from '../client/prediction.ts';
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

/** The room a door opens into. */
const inner = (id: string) => DOOR_ROOMS.get(id)!.find((room) => room !== 'hall')!;
/** Floor cells one can walk to from the hall with every door open. */
const STEP = .04;
function reached() {
  const seen = new Set<string>(), from = landmarks.patrol.hall, list = [[Math.round(from.x / STEP), Math.round(from.z / STEP)]];
  while (list.length) {
    const [i, j] = list.pop()!;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(a + ',' + b) || blocked({ x: a * STEP, z: b * STEP }, [])) continue;
      seen.add(a + ',' + b);
      list.push([a, b]);
    }
  }
  return (at: { x: number; z: number }) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) =>
    seen.has((Math.round(at.x / STEP) + a) + ',' + (Math.round(at.z / STEP) + b))));
}

test('M-048: wherever a door opens onto a player, they end on free floor with a way out', () => {
  type Pose = { x: number; z: number; yaw: number };
  const room = playing(), out = reached();
  const inside = room as unknown as { sessions: Map<string, { character?: string; pose: Pose }>; sebi: unknown; closed: string[]; shutBefore: string[]; swing(): void };
  const me = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  inside.sebi = undefined;
  for (const { id } of doors) {
    for (const a of rooms.find((r) => r.id === inner(id))!.areas) for (let x = a.x; x < a.x + a.w; x += .1) for (let z = a.z; z < a.z + a.d; z += .1) {
      if (blocked({ x, z }, [id]) || roomAt({ x, z }) !== inner(id) || !inSweep(id, { x, z }, RADIUS)) continue;
      me.pose = { x, z, yaw: 0 };
      inside.shutBefore = [id];
      inside.closed = [];
      for (let i = 0; i < 9; i++) inside.swing();
      const where = `${id} from ${x.toFixed(2)}, ${z.toFixed(2)}`;
      assert.equal(blocked(me.pose, []), false, where);
      assert.ok(out(me.pose), where + ': shut in');
    }
  }
});

test('M-048: the phone follows the server out of a leaf, also to its other side', () => {
  const leaf = openLeaves.get('bath')!, x = leaf.x + leaf.w / 2, z = leaf.z + .1;
  for (const from of [x, x + RADIUS + leaf.w]) {
    const player = { x: from, z, yaw: 0 } as Parameters<typeof prediction>[0];
    const local = prediction(player, 0), to = { ...player, x: x - RADIUS - leaf.w };
    let at = { x: from, z };
    for (let t = 16; t < 1500; t += 16) {
      if (t % 48 === 0) { local.sent(t, t); local.reconcile({ ...to, ack: t }, [], t); }
      at = local.frame({ x: 0, z: 0, yaw: 0 }, [], t);
    }
    assert.ok(Math.hypot(at.x - to.x, at.z - to.z) < .03, `from ${from}: ${at.x}, ${at.z}`);
  }
});
