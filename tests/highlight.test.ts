import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { OUTLINE, outlineState, pulse, PULSE, shapeKey, useLabel } from '../shared/highlight.ts';
import { targetShapes } from '../shared/level/blockout.ts';
import { hullGeometry } from '../client/outline.ts';
import { doors, landmarks, roomAt, rooms, walls, widen } from '../shared/level/apartment.ts';
import { byAndreiBed, piece } from './places.ts';
import { blocked, hideSpots, nearby, targetInView } from '../shared/level/motion.ts';
import { Room } from '../server/room.ts';

const lit = { heating: false, dark: [] as never[] };

test('outline colours: thermostat and lights show on/off, doors and items are yellow', () => {
  // M-026: the thermostat's own switch (on and untaped = on); a radiator is on while open.
  const stat = (on: boolean, tape = 0) => ({ heating: false, dark: [], heat: { open: ['living'], thermostat: { room: 'sebi' as const, on, tape } } });
  assert.equal(outlineState('thermostat', 'sebi', stat(true)), 'on');
  assert.equal(outlineState('thermostat', 'sebi', stat(false)), 'off');
  assert.equal(outlineState('thermostat', 'sebi', stat(true, 40)), 'off', 'taped');
  assert.equal(outlineState('radiator', 'living', stat(true)), 'on');
  assert.equal(outlineState('radiator', 'kitchen', stat(true)), 'off');
  assert.equal(outlineState('light', 'living', lit), 'on');
  assert.equal(outlineState('light', 'living', { heating: false, dark: ['living'] as never[] }), 'off');
  assert.equal(outlineState('light', 'kitchen', { heating: false, dark: ['living'] as never[] }), 'on', 'only that room is dark');
  for (const door of doors) assert.equal(outlineState('door', door.id, { heating: true, dark: [door.id] as never[] }), 'neutral');
  assert.equal(outlineState('item', 'any', lit), 'neutral');
  assert.equal(outlineState('hide', 'any', lit), 'neutral');
  assert.deepEqual(OUTLINE, { on: '#2fe37a', off: '#ff3348', neutral: '#ffd21f', shut: '#8d939c' });
  assert.equal(new Set(Object.values(OUTLINE)).size, 4);
});

test('every usable object is outlined along its own visible shape, never a box frame', () => {
  const shapes = targetShapes();
  for (const room of rooms) {
    const shape = shapes.get(shapeKey('light', room.id, []))!;
    shape.computeBoundingBox();
    const b = shape.boundingBox!;
    // The switch itself (9-10 cm), not an enlarged proxy.
    assert.ok(b.max.x - b.min.x <= .11 && b.max.z - b.min.z <= .11 && b.min.y >= 1.14 && b.max.y <= 1.31, room.id);
    assert.ok(b.min.x < room.switch.x && b.max.x > room.switch.x && b.min.z < room.switch.z && b.max.z > room.switch.z);
  }
  const thermostat = shapes.get(shapeKey('thermostat', 'sebi', []))!;
  thermostat.computeBoundingBox();
  assert.ok(thermostat.boundingBox!.min.y >= 1.3 && thermostat.boundingBox!.max.y <= 1.5, 'the thermostat on the wall');
  for (const door of doors) {
    assert.equal(shapeKey('door', door.id, [door.id]), `door:${door.id}:closed`);
    assert.equal(shapeKey('door', door.id, []), `door:${door.id}:open`);
    assert.ok(shapes.get(`door:${door.id}:closed`), 'closed: the leaf');
    assert.ok(shapes.get(`door:${door.id}:open`), 'open: the frame around the gap');
  }
  // The red room's spots are outlined from its own meshes (shared/redroom.ts redShapes), not the blockout.
  for (const spot of hideSpots.filter((s) => !s.id.startsWith('red'))) assert.ok(shapes.get(shapeKey('hide', spot.id, [])), spot.id);
  // The hull is the welded shape itself: same extent, smoothed normals for a gap-free rim.
  const hull = hullGeometry(shapes.get(shapeKey('light', 'living', []))!);
  hull.computeBoundingBox();
  const shape = shapes.get(shapeKey('light', 'living', []))!;
  assert.ok(hull.boundingBox!.equals(shape.boundingBox!));
  assert.ok(hull.getAttribute('position').count < shape.getAttribute('position').count, 'welded');
  const outline = readFileSync('client/outline.ts', 'utf8');
  assert.doesNotMatch(outline, /BoxGeometry|EDGES|LineSegments/, 'no geometric frame');
  assert.match(outline, /side: THREE.BackSide/);
  // Rim only outside the target's own visible pixels (stencil mask), still depth-tested against walls.
  assert.match(outline, /stencilFunc: THREE.NotEqualStencilFunc/);
  assert.match(outline, /stencilZPass: THREE.ReplaceStencilOp/);
  assert.match(readFileSync('client/play.ts', 'utf8'), /stencil: !eyes/);
});

test('the outline pulses softly once per second', () => {
  assert.equal(PULSE.hz, 1);
  assert.equal(pulse(0), PULSE.min);
  assert.ok(Math.abs(pulse(500) - PULSE.max) < 1e-9);
  assert.ok(Math.abs(pulse(1000) - PULSE.min) < 1e-9);
  assert.ok(PULSE.min >= .5, 'soft: never fades out');
});

test('the USE button reads HIDE at a hiding spot, EXIT while hidden, TURN ON/HOLD/TURN on the heating, otherwise "USE"', () => {
  assert.equal(useLabel(undefined, false), 'USE');
  assert.equal(useLabel({ kind: 'door' }, false), 'USE');
  assert.equal(useLabel({ kind: 'light' }, false), 'USE');
  assert.equal(useLabel({ kind: 'thermostat' }, false), 'TURN ON', 'M-026: a tap switches the heating on');
  assert.equal(useLabel({ kind: 'thermostat' }, false, true), 'HOLD', 'taped: hold to pull the tape off');
  assert.equal(useLabel({ kind: 'thermostat' }, false, false, true), 'ON', 'M-030: on and untaped, a read-only label');
  assert.equal(useLabel({ kind: 'radiator' }, false), 'TURN', 'hold to turn the valve');
  assert.equal(useLabel({ kind: 'hide' }, false), 'HIDE');
  assert.equal(useLabel({ kind: 'hide' }, true), 'EXIT');
  assert.equal(useLabel(undefined, true), 'EXIT');
  assert.deepEqual([useLabel({ kind: 'search' }, false), useLabel({ kind: 'search' }, false, false, false, true), useLabel({ kind: 'string' }, false), useLabel({ kind: 'aerial' }, false)], ['HOLD', 'USE', 'HOLD', 'TUNE'], 'M-119: locked, a tap rattles');
  // Real targets: by Andrei's bed the label switches; turned to the door it is USE again.
  const bed = targetInView(byAndreiBed, byAndreiBed.yaw);
  assert.equal(bed?.kind, 'hide');
  assert.equal(useLabel(bed, false), 'HIDE');
  const play = readFileSync('client/play.ts', 'utf8');
  assert.match(play, /useLabel\(selected, !!hidden, taped, working, selected\?\.kind === 'search' && !unlocked\(\)\)/);
});

test('the aim dot (M-091) is the players\' own: none on the TV', () => {
  assert.match(readFileSync('client/play.ts', 'utf8'), /id="dot"/);
  for (const file of ['host/main.ts', 'host/style.css', 'host/cameras.ts', 'host/overlay.ts']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /reticle|crosshair|aim-dot|id="dot"/i, file);
  }
});

test('only an object in reach is outlined: the switch near the living door, nothing on the couch', () => {
  const facingEast = -Math.PI / 2, facingSouth = Math.PI;
  // Inside the living room by its door (the switch is on the south wall, east of the door).
  const bySwitch = { x: widen(7.95), z: 4.1 }, byDoor = { x: widen(7.2), z: 4.3 };
  assert.equal(roomAt(bySwitch), 'living');
  assert.equal(roomAt(byDoor), 'living');
  const atSwitch = targetInView(bySwitch, facingSouth)!;
  assert.deepEqual([atSwitch.kind, atSwitch.id], ['light', 'living']);
  assert.equal(targetInView(byDoor, facingSouth)?.kind, 'door');
  assert.equal(targetInView(landmarks.thermostat, facingEast, { heat: { open: [], thermostat: { room: 'sebi', on: false } } })?.kind, 'thermostat');
  const couch = piece('livingSofa').box;
  const onCouch = { x: widen(9.5), z: couch.z + couch.d + .37 };
  assert.equal(roomAt(onCouch), 'living');
  for (const yaw of [0, facingEast, facingSouth, -facingEast]) assert.equal(targetInView(onCouch, yaw), undefined);
  assert.equal(targetInView(bySwitch, 0), undefined, 'nothing behind the player');
  assert.deepEqual(nearby(onCouch), { light: undefined, door: undefined, thermostat: false });
});

test('facing decides between a door and its switch: facing the door picks the door, facing the switch the switch', () => {
  const door = doors.find((d) => d.id === 'living')!.box;
  const switchAt = rooms.find((r) => r.id === 'living')!.switch;
  const doorAt = { x: door.x + door.w / 2, z: door.z + door.d / 2 };
  const face = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
  let both = 0;
  for (let x = widen(6.8); x < widen(8.4); x += .05) {
    for (let z = 3.3; z < 4.6; z += .05) {
      const at = { x, z };
      if (roomAt(at) !== 'living' || blocked(at, [])) continue;
      const near = nearby(at);
      if (near.door !== 'living' || near.light !== 'living') continue;
      // Only where the two are clearly apart as seen from here (over 25 degrees).
      const a = face(at, doorAt), b = face(at, switchAt);
      const apart = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      if (apart < Math.PI * 25 / 180) continue;
      both++;
      assert.equal(targetInView(at, a)?.kind, 'door', `facing the door from (${x.toFixed(2)}, ${z.toFixed(2)})`);
      assert.equal(targetInView(at, b)?.kind, 'light', `facing the switch from (${x.toFixed(2)}, ${z.toFixed(2)})`);
    }
  }
  assert.ok(both > 50, `standing points with both in reach: ${both}`);
});

test('a nearer door off to the side does not hide the door straight ahead', () => {
  // Hall, just south of the living room's glass door, with the kitchen door nearer but off to the side.
  const at = { x: widen(7.43), z: 5.6 };
  assert.equal(roomAt(at), 'hall');
  assert.equal(nearby(at).door, 'kitchen', 'the kitchen door is the nearest');
  const target = targetInView(at, 0);
  assert.deepEqual([target?.kind, target?.id], ['door', 'living']);
});

test('the server toggles the door the player targeted, not just the nearest one', () => {
  const room = new Room('ABCD');
  room.join('a', 'ABCD'); room.pick('a', 'alex');
  room.join('b', 'ABCD'); room.pick('b', 'rada');
  room.start();
  const sessions = (room as unknown as { sessions: Map<string, { character: string | null; pose: { x: number; z: number; yaw: number } }> }).sessions;
  for (const s of sessions.values()) if (s.character === 'alex') s.pose = { x: widen(7.43), z: 5.6, yaw: 0 };
  room.use('a', { kind: 'door', yaw: 0, id: 'living' });
  assert.deepEqual(room.snapshot().closed, ['living']);
  // A stale id (not in reach) does nothing: the player saw something else lit up.
  room.use('a', { kind: 'door', yaw: 0, id: 'andrei' });
  assert.deepEqual(room.snapshot().closed, ['living']);
  room.use('a', { kind: 'door', yaw: 0 });
  assert.deepEqual(room.snapshot().closed, [], 'older clients without an id still work');
});

test('no switch or thermostat through a wall: the hall switch from the other side of the dividing wall', () => {
  const hall = rooms.find((r) => r.id === 'hall')!.switch;
  assert.equal(nearby({ x: 7.0, z: 10.5 }).light, undefined, 'reviewer probe (7.00, 10.50)');
  let probed = 0, reachable = 0;
  for (let x = hall.x - 1.3; x <= hall.x + 1.3; x += .05) {
    for (let z = hall.z - 1.3; z <= hall.z + 1.3; z += .05) {
      const at = { x, z };
      if (roomAt(at) !== 'hall' || blocked(at, []) || Math.hypot(x - hall.x, z - hall.z) >= 1.25) continue;
      probed++;
      const clear = !walls.some((w) => segmentHits(at, hall, w));
      if (nearby(at).light === 'hall') { reachable++; assert.ok(clear, `through a wall from (${x.toFixed(2)}, ${z.toFixed(2)})`); }
    }
  }
  assert.ok(probed > 50 && reachable > 20, `probed ${probed}, reachable ${reachable}`);
});

/** Does a→b pass through wall r, stopping 5 cm short of b (the switch sits on a wall face)? */
function segmentHits(a: { x: number; z: number }, b: { x: number; z: number }, r: { x: number; z: number; w: number; d: number }) {
  const len = Math.hypot(b.x - a.x, b.z - a.z), end = Math.max(0, (len - .05) / len);
  for (let t = 0; t <= end; t += .01 / len) {
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    if (x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d) return true;
  }
  return false;
}
