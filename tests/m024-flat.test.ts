// M-024 step 7 (Gameplay v2 §6b): the wall between the inner hall and the entrance hall is about 0.6 m thick.
// Everything east of it (entrance hall, kitchen, living room) moved east as a whole; nothing got smaller.
import assert from 'node:assert/strict';
import test from 'node:test';
import { doors, furniture, landmarks, p, PLAN, roomAt, rooms, spawns, straddlers, walls, WIDEN, widen, type Point, type Rect }
  from '../shared/level/apartment.ts';
import { feeds, onCamera } from '../shared/level/cameras.ts';
import { blocked, exitSpot, hideSpots, spotRoom, standSpot } from '../shared/level/motion.ts';
import { route } from '../server/navigation.ts';
import { routines } from '../server/routines.ts';
import { piece } from './places.ts';

const seam = { x0: p(WIDEN.from, 0).x, x1: p(WIDEN.to, 0).x };
const px = (n: number) => n / PLAN.pxPerMetre;
const solid = (at: Point) => walls.some((w) => at.x >= w.x && at.x <= w.x + w.w && at.z >= w.z && at.z <= w.z + w.d);

/** Free span between the wall faces along a row through `at`. */
function span(at: Point) {
  let x0 = at.x, x1 = at.x;
  while (!solid({ x: x0 - .001, z: at.z })) x0 -= .001;
  while (!solid({ x: x1 + .001, z: at.z })) x1 += .001;
  return x1 - x0;
}

test('step 7: the living room, the kitchen and the entrance hall keep their plan v3 width', () => {
  // Wall faces as plan v3 draws them (pixels): living 520-826, kitchen 601-880, entrance hall 520-593.
  const cases: [string, Point, number][] = [
    ['living', p(700, 250), px(826 - 520)],
    ['kitchen', p(700, 420), px(880 - 601)],
    ['entrance hall', p(560, 650), px(593 - 520)],
  ];
  for (const [label, at, width] of cases) {
    assert.ok(Math.abs(span(at) - width) < .01, `${label}: ${span(at).toFixed(3)} m, plan ${width.toFixed(3)} m`);
  }
  for (const id of ['living', 'kitchen'] as const) {
    const area = rooms.find((r) => r.id === id)!.areas[0];
    assert.ok(area.x >= seam.x0, `${id} lies east of the seam`);
    assert.equal(roomAt(landmarks.patrol[id]), id);
  }
});

test('step 7: the hall dividing wall is about 0.6 m thick (five times the plan), the whole depth of the flat', () => {
  const divider = walls.find((w) => w.x <= seam.x0 && w.x + w.w >= seam.x1 - .001 && w.z < p(0, 600).z && w.z + w.d > p(0, 700).z)!;
  assert.ok(divider, 'the dividing wall between the two halls');
  assert.ok(divider.w > .55 && divider.w < .7, `thickness ${divider.w.toFixed(3)} m`);
  assert.ok(divider.w / px(520 - 511) > 4, `${(divider.w / px(520 - 511)).toFixed(1)}x the plan`);
  // The same line between the bath and the living room and east of bath 2 is just as thick (one wall line).
  for (const at of [p(517, 200), p(517, 800)]) assert.ok(solid(at) && solid({ x: at.x + .25, z: at.z }), `solid at ${at.x}, ${at.z}`);
  // The passage north of it (inner hall <-> entrance hall) stays open: a capsule fits through the whole stretch.
  for (let x = seam.x0 - .3; x <= seam.x0 + px(WIDEN.to - WIDEN.from + WIDEN.by) + .3; x += .05) {
    assert.equal(blocked({ x, z: p(0, 450).z }, []), false, `passage at x ${x.toFixed(2)}`);
  }
});

test('step 7: every door is passable both ways and Sebi has a route between all room patrol points', () => {
  for (const { id, box } of doors) {
    const vertical = box.w < box.d;
    const c = { x: box.x + box.w / 2, z: box.z + box.d / 2 };
    const a = vertical ? { x: c.x - .4, z: c.z } : { x: c.x, z: c.z - .4 };
    const b = vertical ? { x: c.x + .4, z: c.z } : { x: c.x, z: c.z + .4 };
    assert.equal(blocked(a, []) || blocked(b, []) || blocked(c, []), false, `${id} doorway free`);
    assert.ok(route(a, b).length > 0 && route(a, b).length < 20, `${id}: through the doorway`);
  }
  const points = Object.entries(landmarks.patrol);
  for (const [from, a] of points) {
    assert.equal(blocked(a, []), false, `patrol ${from} on free floor`);
    for (const [to, b] of points) if (from !== to) assert.ok(route(a, b).length > 0, `route ${from} -> ${to}`);
  }
});

test('step 7: Sebi’s routine stops, lecture and eject points and the spawns stand on free floor in their rooms', () => {
  for (const stop of routines.flat()) assert.equal(blocked(stop, []), false, `${stop.activity} stop`);
  assert.equal(roomAt(landmarks.mirror), 'hall');
  assert.equal(roomAt(landmarks.cooking), 'kitchen');
  assert.equal(roomAt(landmarks.airLiving), 'living');
  for (const [label, at] of [['lecture sebi', landmarks.lecture.sebi], ['lecture player', landmarks.lecture.player],
    ['eject drop', landmarks.ejectDrop], ['thermostat', landmarks.thermostat]] as const) {
    assert.equal(blocked(at, []), false, label);
  }
  for (const spawn of spawns) {
    assert.equal(blocked(spawn, []), false, 'spawn');
    assert.equal(roomAt(spawn), 'living');
  }
  // The mirror stop still stands about 0.42 m in front of the dividing wall's east face (plan: 548 - 520 px).
  const face = walls.find((w) => w.x <= seam.x0 && w.x + w.w >= seam.x1 - .001 && w.z <= landmarks.mirror.z && w.z + w.d >= landmarks.mirror.z)!;
  assert.ok(Math.abs(landmarks.mirror.x - (face.x + face.w) - px(548 - 520)) < .02, 'mirror stop in front of the wall');
});

test('step 7: every flat hiding spot has a stand spot and an exit spot on free floor of its own room', () => {
  const far = { x: -20, z: -20 };
  for (const spot of hideSpots.filter((s) => s.box.x < 20)) {
    const room = spotRoom.get(spot.id)!;
    for (const [label, at] of [['stand', standSpot(spot.id, far)], ['exit', exitSpot(spot.id, far, [], [])]] as const) {
      assert.notDeepEqual(at, far, `${spot.id}: no ${label} spot`);
      assert.equal(blocked(at, []), false, `${spot.id} ${label}`);
      assert.equal(roomAt(at), room, `${spot.id} ${label} room`);
    }
  }
});

test('step 7: no furniture box overlaps a wall, and nothing but the straddlers crosses the stretched band', () => {
  const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w - .005 && b.x < a.x + a.w - .005 && a.z < b.z + b.d - .005 && b.z < a.z + a.d - .005;
  for (const item of furniture) for (const wall of walls) assert.ok(!overlap(item.box, wall), `${item.id} overlaps a wall`);
  const band = { x0: seam.x0, x1: p(WIDEN.to, 0).x };
  const crossing = furniture.filter((item) => item.box.x < band.x1 - .005 && item.box.x + item.box.w > band.x0 + .005);
  // A plain (stretched) box across the band would be the wrong width; only pieces built with `rigid` may cross.
  for (const item of crossing) {
    assert.ok(straddlers.some((s) => Math.abs(s.w - item.box.w) < 1e-6 && Math.abs(s.z - item.box.z) < 1e-6), `${item.id} crosses the band`);
  }
});

test('step 7: the cube shelf keeps its width and stays whole; the glass door keeps its way through', () => {
  const shelf = piece('cubeShelf').box;
  assert.equal(straddlers.length, 1);
  const [measured] = straddlers;
  assert.ok(Math.abs(shelf.w - px(545 - 486)) < 1e-6, `width ${shelf.w}`);
  assert.ok(Math.abs(shelf.w - measured.w) < 1e-6 && Math.abs(shelf.d - measured.d) < 1e-6);
  assert.equal(measured.moved, false, 'its middle is west of the band middle: it stays');
  assert.ok(Math.abs(shelf.x - measured.x) < 1e-6);
  // The living room's glass door keeps at least the 0.68 m way through past the shelf (now it is all free).
  const door = doors.find((d) => d.id === 'living')!.box;
  const way = door.x + door.w - Math.max(door.x, shelf.x + shelf.w);
  assert.ok(way >= .68 - .01, `way through ${way.toFixed(2)} m`);
});

test('step 7: the camera feeds east of the seam moved with their rooms and still look at them', () => {
  for (const feed of feeds) {
    const room = rooms.find((r) => r.id === feed.id)!;
    const east = room.areas.every((area) => area.x >= seam.x0);
    if (!east) continue;
    assert.equal(roomAt(feed), feed.id, `${feed.id} camera inside its room`);
    assert.ok(onCamera(feed.id, landmarks.patrol[feed.id as keyof typeof landmarks.patrol]), `${feed.id} sees its patrol point`);
    const pieces = furniture.filter((item) => roomAt({ x: item.box.x + item.box.w / 2, z: item.box.z + item.box.d / 2 }) === feed.id
      && item.kind !== 'rug');
    // The top of each piece (its own box would hide its middle).
    const seen = pieces.filter((item) => onCamera(feed.id, { x: item.box.x + item.box.w / 2, z: item.box.z + item.box.d / 2 },
      Math.min(item.height + .05, 2.3), 1));
    assert.ok(seen.length >= pieces.length * .6, `${feed.id} sees ${seen.length}/${pieces.length} pieces`);
  }
  // Camera mounts moved exactly by the stretch; west of the seam they did not move.
  const hall = feeds.find((f) => f.id === 'hall')!, living = feeds.find((f) => f.id === 'living')!;
  assert.equal(hall.x, 6.59);
  assert.ok(Math.abs(living.x - 11.3 - px(WIDEN.by)) < 1e-9);
  assert.equal(widen(1), 1);
});

// BUG (step 7, found by the tester): the 0.485 m shift moved the kitchen's air-out stop off the 0.1 m nav grid's
// connected floor (the pocket between the south stool and the bench side is 7 cm wide for the capsule's centre):
// route() returns [] and Sebi "arrives" where he stands (at the bill stop) and opens the window from 1.3 m away.
test('step 7: every routine stop of Sebi is reachable on the nav grid', () => {
  for (const stop of routines.flat()) {
    assert.ok(route(landmarks.anime, stop).length > 0, `route to ${stop.activity} at ${stop.x}, ${stop.z}`);
  }
});
