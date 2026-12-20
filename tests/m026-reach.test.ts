import assert from 'node:assert/strict';
import test from 'node:test';
import { route } from '../server/navigation.ts';
import { heaters, landmarks, roomAt, windows, type Point, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked, distanceTo, heaterInReach, targetsInView, windowInReach } from '../shared/level/motion.ts';

// M-026 step 9 (found by the pacing bots): every radiator and window can be used from floor a player can walk to,
// and an open window is the target over the radiator under it.
const nearest = (box: { x: number; z: number; w: number; d: number }, from: Point) =>
  ({ x: Math.min(Math.max(from.x, box.x), box.x + box.w), z: Math.min(Math.max(from.z, box.z), box.z + box.d) });
const face = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/** Walkable floor (reachable from the room's middle) where `ok` holds. */
function spots(box: { x: number; z: number; w: number; d: number }, room: RoomId, ok: (at: Point) => boolean) {
  const found: Point[] = [];
  for (let x = box.x - 2.2; x <= box.x + box.w + 2.2; x += .1) {
    for (let z = box.z - 2.2; z <= box.z + box.d + 2.2; z += .1) {
      const at = { x, z };
      if (roomAt(at) === room && !blocked(at, []) && ok(at) && route(landmarks.patrol[room], at).length) found.push(at);
    }
  }
  return found;
}

test('every radiator can be opened from walkable floor (the kitchen one reaches over the counter)', () => {
  for (const h of heaters) {
    const room = h.room as RoomId;
    const ok = spots(h.box, room, (at) => heaterInReach(at)?.room === room);
    assert.ok(ok.length > 0, `${room}: no walkable floor in reach`);
    const at = ok.sort((a, b) => distanceTo(a, h.box) - distanceTo(b, h.box))[0];
    assert.ok(targetsInView(at, face(at, nearest(h.box, at)), {}).some((t) => t.kind === 'radiator' && t.id === room), `${room}: not a target`);
  }
});

test('every window can be closed from walkable floor, and an open window wins over the radiator under it', () => {
  for (const w of windows) {
    const ok = spots(w.box, w.room, (at) => windowInReach(at, [w.room])?.room === w.room);
    assert.ok(ok.length > 0, `${w.room}: no walkable floor in reach`);
    for (const at of ok) {
      for (const turn of [0]) {
        const options = targetsInView(at, face(at, nearest(w.box, at)) + turn * .2, { windows: [w.room] });
        const win = options.findIndex((t) => t.kind === 'window'), rad = options.findIndex((t) => t.kind === 'radiator');
        if (win >= 0 && rad >= 0) assert.ok(win < rad, `${w.room}: the radiator wins at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
      }
    }
  }
});

test('the window rule only moves the radiator: an open window scores plainly, so it takes nothing else\'s place', () => {
  // A plain score is angle + 0.25/m (motion.ts PER_METRE) to the window's nearest point: a bonus on the window (the
  // first try) let it steal the top target from beds and wardrobes.
  for (const w of windows) {
    for (const at of spots(w.box, w.room, () => true)) {
      for (let k = 0; k < 16; k++) {
        const yaw = k * Math.PI / 8;
        const win = targetsInView(at, yaw, { windows: [w.room] }).find((t) => t.kind === 'window');
        if (!win) continue;
        const p = nearest(w.box, at), dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz);
        const angle = Math.acos(Math.min(1, (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / d));
        assert.ok(Math.abs(win.score - (angle + .25 * d)) < 1e-9, `${w.room} at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
      }
    }
  }
});

test('the kitchen radiator reaches over the counter, not through a wall or from another room', () => {
  const h = heaters.find((x) => x.room === 'kitchen')!;
  for (let x = h.box.x - 2; x <= h.box.x + 1; x += .05) {
    for (let z = h.box.z - 2; z <= h.box.z + h.box.d + 2; z += .05) {
      const at = { x, z };
      if (roomAt(at) !== 'kitchen' && !blocked(at, [])) assert.notEqual(heaterInReach(at)?.room, 'kitchen', `from ${roomAt(at)} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
  }
});

test('Sebi closes every radiator (and answers a ghost knock on it) from floor he can walk to, in its own room (he closed the kitchen one from the hall)', async () => {
  const { radiatorStand } = await import('../server/navigation.ts');
  for (const h of heaters) {
    const room = h.room as RoomId, at = radiatorStand(room);
    assert.equal(roomAt(at), room, room);
    assert.ok(route(landmarks.patrol.hall, at).length > 0, `${room}: no route from the hall`);
    assert.ok(distanceTo(at, h.box) < 2, `${room}: ${distanceTo(at, h.box).toFixed(2)} m off`);
  }
});

test('the plain spot in front of the kitchen radiator is cut off: walking there would have ended where he stood', () => {
  const kitchen = heaters.find((h) => h.room === 'kitchen')!;
  assert.equal(route(landmarks.patrol.hall, approach(kitchen.box, 'kitchen')).length, 0);
});
