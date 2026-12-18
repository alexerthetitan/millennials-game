import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { doors, furniture, roomAt, rooms, spawns, walls, WALL_HEIGHT, type Point, type Rect } from '../shared/level/apartment.ts';
import { blocked, move, nearby, RADIUS, targetInView } from '../shared/level/motion.ts';

const epsilon = 1e-8;
const step = 0.1;

function close(actual: number, expected: number, label: string, tolerance = epsilon) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected}, found ${actual}`);
}

function center(box: Rect): Point {
  return { x: box.x + box.w / 2, z: box.z + box.d / 2 };
}

function contains(box: Rect, point: Point): boolean {
  return point.x >= box.x && point.x <= box.x + box.w && point.z >= box.z && point.z <= box.z + box.d;
}

test('plan v2 sets the room count, footprint and furniture scale', () => {
  assert.equal(rooms.length, 8);
  assert.equal(doors.length, 7);
  assert.equal(WALL_HEIGHT, 2.6);
  assert.equal(new Set(rooms.map((room) => room.id)).size, rooms.length);
  assert.equal(new Set(doors.map((door) => door.id)).size, doors.length);
  assert.equal(new Set(furniture.map((item) => item.id)).size, furniture.length);
  close(Math.min(...walls.map((wall) => wall.x)), 0, 'west wall', 0.15);
  close(Math.min(...walls.map((wall) => wall.z)), 0, 'north wall', 0.15);
  close(Math.max(...walls.map((wall) => wall.x + wall.w)), 12.38, 'east wall', 0.15);
  close(Math.max(...walls.map((wall) => wall.z + wall.d)), 11.68, 'south wall', 0.15);

  const landmarks = [
    { name: 'living room couch', x: 8, z: 175, w: 138, d: 215 },
    { name: 'living room coffee table', x: 212, z: 215, w: 72, d: 135 },
    { name: 'kitchen table', x: 665, z: 80, w: 105, d: 165 },
    { name: 'Sebi bathroom tub', x: 15, z: 590, w: 430, d: 75 },
    { name: 'Sebi bed', x: 8, z: 905, w: 312, d: 205 },
    { name: 'Andrei bed', x: 612, z: 890, w: 92, d: 270 },
    { name: 'Marică desk', x: 1048, z: 803, w: 140, d: 62 },
  ];
  for (const { name, ...landmark } of landmarks) {
    assert.ok(furniture.some(({ box }) => (
      Math.abs(box.x - landmark.x / 100) < epsilon && Math.abs(box.z - landmark.z / 100) < epsilon
      && Math.abs(box.w - landmark.w / 100) < epsilon && Math.abs(box.d - landmark.d / 100) < epsilon
    )), `Missing plan footprint for ${name}`);
  }
});

test('the orange dashed furniture marks are represented as uncertain', () => {
  const marks = [
    { name: 'living room cabinet', x: 77, z: 69 },
    { name: 'entry strip fixture', x: 493, z: 185.5 },
    { name: 'kitchen bar', x: 927.5, z: 181.5 },
    { name: 'kitchen cooking area', x: 1120, z: 181.5 },
    { name: 'hallway shoe cabinet', x: 492, z: 570 },
    { name: 'Sebi bathroom washer', x: 54, z: 504 },
    { name: 'Sebi bathroom laundry basket', x: 152.5, z: 498 },
    { name: 'Marică bathroom sink', x: 1205, z: 470 },
    { name: 'Marică bathroom WC tank', x: 1218, z: 543 },
    { name: 'Marică bathroom WC bowl', x: 1188, z: 543 },
    { name: 'Marică bathroom shower', x: 1165, z: 665 },
    { name: 'Andrei wardrobe', x: 831, z: 980 },
    { name: 'Marică wardrobe', x: 954.5, z: 995 },
  ];
  for (const mark of marks) {
    const point = { x: mark.x / 100, z: mark.z / 100 };
    assert.ok(furniture.some((item) => item.uncertain && contains(item.box, point)), `Missing uncertain mark for ${mark.name}`);
  }
});

test('all four spawns clear solid obstacles and each other', () => {
  const livingRoom = roomAt({ x: 1.8, z: 2.8 });
  assert.ok(livingRoom);
  assert.equal(spawns.length, 4);
  for (const [index, spawn] of spawns.entries()) {
    assert.equal(roomAt(spawn), livingRoom, `Spawn ${index + 1} must be in the living room`);
    assert.ok(Number.isFinite(spawn.yaw), `Spawn ${index + 1} must face a finite yaw`);
    assert.equal(blocked(spawn, []), false, `Spawn ${index + 1} is blocked`);
    for (const other of spawns.slice(index + 1)) {
      assert.ok(Math.hypot(spawn.x - other.x, spawn.z - other.z) >= 2 * RADIUS, `Spawn ${index + 1} overlaps another spawn`);
    }
  }
});

test('capsules collide with walls and solid furniture and clear rounded corners', () => {
  const start = { x: 2, z: 0.3 };
  assert.equal(blocked(start, []), false);
  const result = move(start, 0, -0.5, []);
  assert.ok(result.z < start.z && result.z >= RADIUS, 'Walk must stop at the exterior wall');
  assert.equal(blocked(result, []), false);

  const coffeeTable = furniture.find((item) => item.id === 'coffeeTable');
  assert.ok(coffeeTable);
  assert.equal(blocked(center(coffeeTable.box), []), true);
  const { x, z } = coffeeTable.box;
  assert.equal(blocked({ x: x - 0.1, z: z - 0.1 }, []), true);
  assert.equal(blocked({ x: x - 0.14, z: z - 0.14 }, []), false);
});

test('open doors admit a capsule and closed doors stop it in either direction', () => {
  for (const door of doors) {
    const middle = center(door.box);
    const vertical = door.box.w < door.box.d;
    const normal = vertical ? { x: 1, z: 0 } : { x: 0, z: 1 };
    assert.equal(blocked(middle, []), false, `Open ${door.id} is obstructed`);
    assert.equal(blocked(middle, [door.id]), true, `Closed ${door.id} allows overlap`);

    for (const side of [-1, 1]) {
      const start = { x: middle.x + 0.4 * side * normal.x, z: middle.z + 0.4 * side * normal.z };
      assert.equal(blocked(start, []), false, `No approach to ${door.id} from side ${side}`);
      let open = start;
      let closed = start;
      for (let stride = 0; stride < 8; stride++) {
        open = move(open, -step * side * normal.x, -step * side * normal.z, []);
        closed = move(closed, -step * side * normal.x, -step * side * normal.z, [door.id]);
      }
      close(open.x, middle.x - 0.4 * side * normal.x, `Open ${door.id} crossing x`);
      close(open.z, middle.z - 0.4 * side * normal.z, `Open ${door.id} crossing z`);
      const distanceFromDoor = vertical ? closed.x - middle.x : closed.z - middle.z;
      assert.ok(distanceFromDoor * side >= RADIUS, `Crossed closed ${door.id} from side ${side}`);
      assert.equal(blocked(closed, [door.id]), false, `Capsule embedded in closed ${door.id}`);
    }
  }
});

test('a simulated walk reaches all rooms and gets within reach of each switch', (context) => {
  const origin = spawns[0];
  const pending = [{ x: 0, z: 0 }];
  const visited = new Set(['0,0']);
  const reachable = new Map<string, number>();
  const distances = new Map<string, number>();
  const directions = [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: 0, z: 1 }];

  for (let index = 0; index < pending.length; index++) {
    const cell = pending[index];
    const position = { x: origin.x + cell.x * step, z: origin.z + cell.z * step };
    const roomId = roomAt(position);
    const room = rooms.find(({ id }) => id === roomId);
    if (room) {
      reachable.set(room.id, (reachable.get(room.id) ?? 0) + 1);
      if (nearby(position).light === room.id) {
        const distance = Math.hypot(position.x - room.switch.x, position.z - room.switch.z);
        distances.set(room.id, Math.min(distances.get(room.id) ?? Infinity, distance));
      }
    }

    for (const direction of directions) {
      const next = { x: cell.x + direction.x, z: cell.z + direction.z };
      const key = `${next.x},${next.z}`;
      if (visited.has(key)) continue;
      const target = { x: origin.x + next.x * step, z: origin.z + next.z * step };
      const result = move(position, target.x - position.x, target.z - position.z, []);
      if (Math.hypot(result.x - target.x, result.z - target.z) > epsilon) continue;
      assert.ok(target.x >= 0 && target.x <= 12.38 && target.z >= 0 && target.z <= 11.68, 'Walk escaped the exterior walls');
      visited.add(key);
      pending.push(next);
    }
  }

  for (const room of rooms) {
    const cells = reachable.get(room.id) ?? 0;
    const distance = distances.get(room.id) ?? Infinity;
    context.diagnostic(`${room.id}: ${cells} reachable cells, switch approach ${distance.toFixed(2)} m`);
    assert.ok(cells > 0, `Cannot walk to ${room.id} from the living room`);
    assert.ok(distance <= 0.6, `Cannot reach the switch in ${room.id}`);
  }
});

test('the server toggles a nearby room light and enforces a closed door during play', () => {
  const room = new Room('ABCD');
  assert.equal(room.join('one', 'ABCD').ok, true);
  assert.equal(room.pick('one', 'alex').ok, true);
  assert.equal(room.join('two', 'ABCD').ok, true);
  assert.equal(room.pick('two', 'rada').ok, true);
  assert.equal(room.start().ok, true);

  const advance = (x: number, z: number, ticks: number) => {
    for (let tick = 0; tick < ticks; tick++) {
      room.input('one', { x, z, yaw: 0 });
      room.tick();
    }
  };

  room.interact('one', 'light');
  assert.deepEqual(room.snapshot().dark, []);
  advance(0, -1, 2);
  advance(1, 0, 16);
  advance(0, 1, 17);
  room.interact('one', 'light');
  assert.deepEqual(room.snapshot().dark, ['living']);
  room.interact('two', 'light');
  assert.deepEqual(room.snapshot().dark, ['living']);
  room.interact('one', 'light');
  assert.deepEqual(room.snapshot().dark, []);

  advance(0, 1, 6);
  advance(1, 0, 8);
  room.interact('one', 'door');
  assert.deepEqual(room.snapshot().closed, ['living']);
  advance(1, 0, 8);
  const stopped = room.snapshot().players.find((player) => player.character === 'alex');
  assert.ok(stopped);
  assert.equal(roomAt(stopped), 'living');
  assert.equal(blocked(stopped, ['living']), false);

  room.interact('one', 'door');
  assert.deepEqual(room.snapshot().closed, []);
  advance(1, 0, 8);
  const crossed = room.snapshot().players.find((player) => player.character === 'alex');
  assert.ok(crossed);
  assert.equal(roomAt(crossed), 'hall');
});

test('USE picks the closest visible control and ignores unreachable or off-camera targets', () => {
  const east = -Math.PI / 2;
  assert.equal(targetInView({ x: 4.9, z: 10 }, east, -.13)?.kind, 'thermostat');
  assert.equal(targetInView({ x: 4.9, z: 10 }, -east, -.13), undefined);
  assert.equal(targetInView({ x: 4.9, z: 10 }, east, 1), undefined);
  assert.equal(targetInView({ x: 5.85, z: 10 }, -east, -.13), undefined);
  assert.equal(targetInView({ x: 3.9, z: 3.69 }, east, -.24)?.kind, 'light');
  assert.equal(targetInView({ x: 3.9, z: 4.12 }, east, -.24)?.kind, 'door');
  assert.equal(targetInView({ x: 1.77, z: 1.97 }, east, -.13), undefined);
});
