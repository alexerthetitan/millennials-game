// M-021 step 0: Xer's playtest bug, a player at a bed in Marică's (gaming) room got stuck and vanished from the TV.
// Every bed and wardrobe, from every spot a player can reach it: hide, come out, and the player stands on free,
// connected floor in their room's camera picture, can walk away, and stays on the TV map the whole time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { roomOccupants } from '../host/cameras.ts';
import { roomAt, spawns, type Point } from '../shared/level/apartment.ts';
import { onCamera } from '../shared/level/cameras.ts';
import { blocked, canHide, exitSpot, hideSpots, move, RADIUS } from '../shared/level/motion.ts';

// Step 6 added the red room's two spots (redBed, redCurtain); they live 30 m east and are tested in m024-reddoor.
const flatSpots = hideSpots.filter((spot) => !spot.id.startsWith('red'));

type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }> };

// Floor reachable on foot from the spawn rug, 10 cm grid (the same move() the server runs).
const G = .1;
const key = (at: Point) => `${Math.round(at.x / G)},${Math.round(at.z / G)}`;
const floor = new Map<string, Point>();
{
  const start = { x: Math.round(spawns[0].x / G) * G, z: Math.round(spawns[0].z / G) * G };
  const queue = [start];
  floor.set(key(start), start);
  while (queue.length) {
    const at = queue.pop()!;
    for (const [dx, dz] of [[G, 0], [-G, 0], [0, G], [0, -G]]) {
      const next = move(at, dx, dz, []);
      if (Math.hypot(next.x - at.x - dx, next.z - at.z - dz) > 1e-3) continue;
      const cell = { x: Math.round(next.x / G) * G, z: Math.round(next.z / G) * G };
      if (floor.has(key(cell))) continue;
      floor.set(key(cell), cell);
      queue.push(cell);
    }
  }
}
const connected = (at: Point) => [...floor.values()].some((c) => Math.hypot(c.x - at.x, c.z - at.z) <= G * .75);

function round() {
  const room = new Room('ABCD');
  room.join('a', 'ABCD'); room.pick('a', 'marica');
  room.join('b', 'ABCD'); room.pick('b', 'rada');
  room.start();
  const sessions = (room as unknown as Inside).sessions;
  const place = (character: string, at: Point) => {
    for (const s of sessions.values()) if (s.character === character) s.pose = { ...s.pose, x: at.x, z: at.z };
  };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  return { room, place, seat };
}

test('every bed and wardrobe: come out on free, connected floor, on camera, and walk away', () => {
  for (const spot of flatSpots) {
    const approaches = [...floor.values()].filter((at) => canHide(at, spot.id));
    assert.ok(approaches.length > 20, `${spot.id} has places to hide from`);
    for (const at of approaches) {
      const { room, place, seat } = round();
      place('marica', at);
      room.hide('a', spot.id);
      assert.equal(seat('marica').hidden, spot.id, `${spot.id} from ${at.x},${at.z}`);
      assert.deepEqual(roomOccupants(room.snapshot(), roomAt(at)).includes('marica'), true, 'hidden: still on the TV map');
      room.hide('a', null);
      const out = seat('marica');
      const where = `${spot.id} from ${at.x.toFixed(2)},${at.z.toFixed(2)} → ${out.x.toFixed(2)},${out.z.toFixed(2)}`;
      assert.equal(out.hidden, undefined, where);
      assert.equal(blocked(out, []), false, 'free floor: ' + where);
      assert.equal(roomAt(out), roomAt(at), 'same room: ' + where);
      assert.ok(onCamera(roomAt(out), out), 'in the room camera picture: ' + where);
      assert.ok(connected(out), 'on floor connected to the rest of the flat: ' + where);
      assert.deepEqual(roomOccupants(room.snapshot(), roomAt(out)).includes('marica'), true, 'on the TV map: ' + where);
    }
  }
});

test('coming out where someone now stands puts the player beside them, never inside', () => {
  for (const spot of flatSpots) {
    const at = [...floor.values()].find((c) => canHide(c, spot.id))!;
    const { room, place, seat } = round();
    place('marica', at);
    room.hide('a', spot.id);
    place('rada', at); // Rada walks up to the bed and stands on the very spot
    room.hide('a', null);
    const out = seat('marica');
    assert.ok(Math.hypot(out.x - at.x, out.z - at.z) >= 2 * RADIUS - 1e-9, `${spot.id}: apart from Rada`);
    assert.equal(blocked(out, []), false);
    assert.ok(onCamera(roomAt(out), out));
  }
});

test('the gaming bed (Marică\'s room): hide, come out, walk away on the server', () => {
  const { room, place, seat } = round();
  const at = [...floor.values()].find((c) => canHide(c, 'gamingBed') && roomAt(c) === 'gaming')!;
  place('marica', at);
  room.hide('a', 'gamingBed');
  for (let i = 0; i < 20; i++) { room.input('a', { x: 0, z: -1, yaw: 0 }); room.tick(); }
  assert.deepEqual([seat('marica').x, seat('marica').z], [at.x, at.z], 'hidden: the stick does nothing');
  room.hide('a', null);
  const out = seat('marica');
  for (let i = 0; i < 20; i++) { room.input('a', { x: 0, z: -1, yaw: 0 }); room.tick(); }
  assert.ok(Math.hypot(seat('marica').x - out.x, seat('marica').z - out.z) > .5, 'walks away after coming out');
});

test('a phone that drops mid-round stays on its feed and the TV map until it is back', () => {
  const { room, seat } = round();
  room.disconnect('a');
  const state = room.snapshot();
  assert.equal(seat('marica').connected, false);
  assert.deepEqual(roomOccupants(state, roomAt(seat('marica'))).includes('marica'), true);
  // In the lobby a dropped player is a reservation, not a character in a room.
  assert.deepEqual(roomOccupants({ ...state, phase: 'lobby' }, roomAt(seat('marica'))).includes('marica'), false);
});

test('exitSpot keeps the spot the player hid from when it is free', () => {
  const at = [...floor.values()].find((c) => canHide(c, 'gamingBed') && onCamera('gaming', c))!;
  assert.deepEqual(exitSpot('gamingBed', at, [], []), { x: at.x, z: at.z });
});
