import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { doors, furniture, landmarks, p, roomAt, rooms, spawns, walls, WALL_HEIGHT, WIDEN, widen, type Point, type Rect } from '../shared/level/apartment.ts';
import { blocked, move, nearby, RADIUS, targetInView } from '../shared/level/motion.ts';
import { door, lightSwitch, piece, walkTo } from './places.ts';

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

/** Free span [west face, east face] of a room area along its middle row (areas run to the middle of the walls). */
function faces(area: Rect) {
  const z = area.z + area.d / 2;
  const solid = (x: number) => walls.some((w) => x >= w.x && x <= w.x + w.w && z >= w.z && z <= w.z + w.d);
  let x0 = area.x + area.w / 2, x1 = x0;
  while (x0 > area.x - .1 && !solid(x0 - .001)) x0 -= .001;
  while (x1 < area.x + area.w + .1 && !solid(x1 + .001)) x1 += .001;
  return [x0, x1] as const;
}
/** Width as plan v3 measured it: between the wall faces where the area touches the thick hall wall line (step 7),
 *  otherwise to the middle of the walls as before. */
function inner(area: Rect) {
  const seam = { x0: p(WIDEN.from, 0).x, x1: p(WIDEN.to, 0).x };
  if (area.x >= seam.x1 || area.x + area.w <= seam.x0) return area.w;
  const [x0, x1] = faces(area);
  return x1 - x0;
}

test('plan v3 sets the rooms, footprint and the legend sizes', () => {
  assert.equal(rooms.length, 8);
  assert.equal(doors.length, 8, 'one per room, and the balcony\'s (M-075)');
  assert.equal(WALL_HEIGHT, 2.6);
  assert.equal(new Set(rooms.map((room) => room.id)).size, rooms.length);
  assert.equal(new Set(doors.map((door) => door.id)).size, doors.length);
  assert.equal(new Set(furniture.map((item) => item.id)).size, furniture.length);
  close(Math.min(...walls.map((wall) => wall.x)), 0, 'west wall', 0.05);
  close(Math.min(...walls.map((wall) => wall.z)), 0, 'north wall', 0.05);
  // Step 7: the thick hall wall makes the flat half a metre wider (everything east of it moved).
  close(Math.max(...walls.map((wall) => wall.x + wall.w)), widen(12.27), 'east wall', 0.05);
  close(Math.max(...walls.map((wall) => wall.z + wall.d)), 12.18, 'south wall', 0.05);
  // Legend sizes of plan v3 (estimated ±10-15 %). Sebi's area also holds the 0.8 m closed balcony.
  const legend = { living: [4.6, 4.6], kitchen: [4.2, 2.4], bath: [1.8, 2.6], sebi: [3.8 + .8, 4.4], andrei: [3.4, 3.4], gaming: [3.4, 3.4] } as const;
  for (const [id, [w, d]] of Object.entries(legend)) {
    const area = rooms.find((room) => room.id === id)!.areas[0];
    // Width between the wall faces: since step 7 the thick hall wall line takes a larger slice of the areas beside it.
    close(inner(area), w, `${id} width`, w * .08);
    close(area.d, d, `${id} depth`, d * .08);
  }
  for (const id of ['livingDesk', 'livingSofa', 'livingWardrobe', 'livingRug', 'coffeeTable', 'livingTvUnit', 'fridge',
    'cornerBench', 'kitchenTable', 'kitchenStoolWest', 'kitchenStoolSouth', 'kitchenCounter', 'cubeShelf', 'washingMachine',
    'builtInWardrobe', 'shoeCabinet', 'bathtub', 'bathSink', 'bathToilet', 'sebiShelf', 'sebiBed', 'sebiPlant', 'sebiDresser',
    'thermostat', 'andreiOpenWardrobe', 'andreiCrate', 'clothesDryer', 'andreiChair', 'andreiBed', 'andreiDesk',
    'gamingWardrobe', 'gamingBookcase', 'gamingBed', 'gamingChair', 'gamingDesk']) {
    assert.ok(furniture.some((item) => item.id === id), id);
  }
  const bed = furniture.find((item) => item.id === 'sebiBed')!.box;
  close(Math.min(bed.w, bed.d), 1.6, 'Sebi’s bed is a 160', .1);
  for (const id of ['andreiBed', 'gamingBed']) {
    const b = furniture.find((item) => item.id === id)!.box;
    close(Math.min(b.w, b.d), .9, `${id} is a 90`, .05);
  }
});

test('bath 2 follows plan v3.5: WC by the door, shower tray in the SE corner, sink in the SW corner', () => {
  const room = rooms.find((r) => r.id === 'bath2')!.areas[0];
  const ids = furniture.filter((item) => roomAt(center(item.box)) === 'bath2').map((item) => item.id).sort();
  assert.deepEqual(ids, ['bath2Shower', 'bath2Sink', 'bath2Toilet']);
  const toilet = piece('bath2Toilet').box, shower = piece('bath2Shower').box, sink = piece('bath2Sink').box;
  close(inner(room), 1.42, 'bath 2 width', .1);
  close(room.d, 1.85, 'bath 2 depth', .1);
  close(shower.w, .8, 'shower tray width', .05);
  close(shower.d, .8, 'shower tray depth', .05);
  const eastFace = faces(room)[1];
  assert.ok(toilet.x + toilet.w > eastFace - .1 && toilet.z < room.z + room.d / 2, 'WC on the east wall near the door');
  assert.ok(shower.x + shower.w > eastFace - .1 && shower.z + shower.d > room.z + room.d - .05, 'shower in the SE corner');
  assert.ok(sink.x < room.x + .05 && sink.z + sink.d > room.z + room.d - .05, 'sink in the SW corner');
});

test('no furniture overlaps a wall and no solid piece narrows a doorway below 0.6 m', () => {
  const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w - .005 && b.x < a.x + a.w - .005 && a.z < b.z + b.d - .005 && b.z < a.z + a.d - .005;
  for (const item of furniture) {
    for (const wall of walls) assert.ok(!overlap(item.box, wall), `${item.id} overlaps a wall`);
  }
  for (const door of doors) {
    const vertical = door.box.w < door.box.d;
    const span = vertical ? door.box.d : door.box.w;
    // 0.4 m either side of the doorway the free width across it must stay at least 0.6 m.
    for (const side of [-1, 1]) {
      let free = 0;
      for (let t = .01; t < 1; t += .02) {
        const along = vertical ? door.box.z + t * span : door.box.x + t * span;
        const at = vertical ? { x: center(door.box).x + side * .4, z: along } : { x: along, z: center(door.box).z + side * .4 };
        if (!furniture.some((item) => item.solid && contains(item.box, at))) free += span * .02;
      }
      assert.ok(free >= .6, `${door.id} side ${side}: ${free.toFixed(2)} m free`);
    }
  }
});

test('all four spawns clear solid obstacles and each other', () => {
  const livingRoom = 'living';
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
  // Beside the head of Sebi's bed, walking north into the exterior wall.
  const start = { x: 1.75, z: 0.8 };
  assert.equal(roomAt(start), 'sebi');
  assert.equal(blocked(start, []), false);
  const north = walls.find((w) => w.x <= start.x && w.x + w.w >= start.x && w.z + w.d < start.z && w.z + w.d > start.z - .5)!;
  const face = north.z + north.d;
  const result = move(start, 0, -0.5, []);
  assert.ok(result.z < start.z && result.z >= face + RADIUS - epsilon, 'Walk must stop at the exterior wall');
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
      assert.ok(target.x >= 0 && target.x <= 12.27 && target.z >= 0 && target.z <= 12.18, 'Walk escaped the exterior walls');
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
  const alex = () => room.snapshot().players.find((player) => player.character === 'alex')!;
  const walk = (to: Point) => assert.ok(walkTo(to, alex, (x, z) => room.input('one', { x, z, yaw: 0 }), () => room.tick()), 'walked there');

  room.interact('one', 'light');
  assert.deepEqual(room.snapshot().dark, []);
  // Walk to the living-room switch beside its door, and to the doorway just inside the room.
  const atSwitch = { x: lightSwitch('living').x + .1, z: lightSwitch('living').z - .45 };
  const living = door('living');
  const inDoorway = { x: living.x + living.w / 2, z: living.z - .3 };
  assert.equal(roomAt(atSwitch), 'living');
  assert.equal(roomAt(inDoorway), 'living');
  walk(atSwitch);
  room.interact('one', 'light');
  assert.deepEqual(room.snapshot().dark, ['living']);
  room.interact('two', 'light');
  assert.deepEqual(room.snapshot().dark, ['living']);
  room.interact('one', 'light');
  assert.deepEqual(room.snapshot().dark, []);

  walk(inDoorway);
  room.interact('one', 'door');
  assert.deepEqual(room.snapshot().closed, ['living']);
  advance(0, 1, 8);
  const stopped = room.snapshot().players.find((player) => player.character === 'alex');
  assert.ok(stopped);
  assert.equal(roomAt(stopped), 'living');
  assert.equal(blocked(stopped, ['living']), false);

  room.interact('one', 'door');
  assert.deepEqual(room.snapshot().closed, []);
  // The leaf swung into the room: Alex has stepped aside, and walks back to the doorway.
  walk(inDoorway);
  advance(0, 1, 8);
  const crossed = room.snapshot().players.find((player) => player.character === 'alex');
  assert.ok(crossed);
  assert.equal(roomAt(crossed), 'hall');
});

test('USE picks the closest visible control and ignores unreachable or off-camera targets', () => {
  const east = -Math.PI / 2, south = Math.PI;
  // Where Sebi stands to switch it off, facing the thermostat on the wall left of his door.
  const thermostat = landmarks.thermostat;
  // M-026: the thermostat is a target while it is off (or taped); M-030: on, it is still one (a read-only label).
  const statOff = { heat: { open: [], thermostat: { room: 'sebi', on: false } } };
  assert.equal(targetInView(thermostat, east, statOff)?.kind, 'thermostat');
  assert.equal(targetInView(thermostat, east)?.kind, 'thermostat', 'on: the read-only label');
  assert.equal(targetInView(thermostat, -east, statOff), undefined);
  // In the bath, right behind the same wall, facing it: out of reach through the wall.
  const throughWall = { x: 5.1, z: thermostat.z };
  assert.equal(roomAt(throughWall), 'bath');
  assert.equal(targetInView(throughWall, -east, statOff), undefined);
  // In the living room by its door: the switch is closer, then the door is.
  assert.equal(targetInView({ x: widen(7.95), z: 4.1 }, south)?.kind, 'light');
  assert.equal(targetInView({ x: widen(7.2), z: 4.3 }, south)?.kind, 'door');
  // Next to the couch nothing is in reach.
  const couch = piece('livingSofa').box;
  assert.equal(targetInView({ x: widen(9.5), z: couch.z + couch.d + .37 }, east), undefined);
});

test('the bath 2 door cannot be used through the hall dividing wall', () => {
  const byFrontDoor = { x: widen(8.25), z: 9.8 };
  assert.equal(roomAt(byFrontDoor), 'hall');
  assert.equal(blocked(byFrontDoor, []), false);
  assert.notEqual(nearby(byFrontDoor).door, 'bath2');
  for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 8) {
    assert.notEqual(targetInView(byFrontDoor, yaw)?.id, 'bath2');
  }
  // Control: the same door is still usable from the corridor in front of it.
  const inFront = { x: 6.0, z: 9.9 };
  assert.equal(nearby(inFront).door, 'bath2');
});
