// M-033: act 3's blood and dirt at home, and the numbers that turn the night look on and off.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redBlood, REDNESS } from '../host/redblood.ts';
import { GORE_FLOOR } from '../shared/decor/floors.ts';
import { GORE } from '../shared/decor/gore-data.ts';
import { goreShape, type GoreId } from '../shared/decor/dresser.ts';
import { HOME_MARKS, RED_MARKS, RED_SET } from '../shared/decor/horror.ts';
import { STAINS } from '../shared/decor/pictures.ts';
import { HERDS } from '../shared/decor/walks-data.ts';
import { newStep, readWalks, walk } from '../shared/decor/walks.ts';
import { fromRed, furniture, rooms } from '../shared/level/apartment.ts';
import { DIGIT, digitSpot } from '../shared/level/digits.ts';
import { currentLook, roomLight, setCleanFloor, setLook, setOldLook, setTheme, SOAKED_NOW, TONE, WET } from '../shared/level/look.ts';
import { clues, redPoints } from '../shared/level/red.ts';
import { DIGIT_ROOMS } from '../shared/level/stairs.ts';

test('M-033: every mark lies in its own room and none covers one of the four digits', () => {
  for (const { room, id, at, normal, size = 1 } of HOME_MARKS) {
    assert.ok(id in STAINS, id);
    const inside = rooms.find((r) => r.id === room)!.areas.some((a) => at[0] > a.x - .1 && at[0] < a.x + a.w + .1 && at[2] > a.z - .1 && at[2] < a.z + a.d + .1);
    assert.ok(inside, `${id} at ${at} is not in ${room}`);
    if (Math.abs(normal[1]) > .5 || !(DIGIT_ROOMS as readonly string[]).includes(room)) continue;
    const spot = digitSpot(room);
    if (spot.normal.x * normal[0] + spot.normal.z * normal[2] < .5) continue;
    const { wide, high } = STAINS[id], along = Math.abs(normal[0]) ? Math.abs(at[2] - spot.z) : Math.abs(at[0] - spot.x);
    assert.ok(along > (wide * size + DIGIT.w) / 2 || Math.abs(at[1] - spot.y) > (high * size + DIGIT.h) / 2, `${id} in ${room} covers the digit`);
  }
});

test('M-033: the same picture is not stamped twice the same way within two metres', () => {
  HOME_MARKS.forEach((a, i) => HOME_MARKS.slice(i + 1).forEach((b) => {
    if (a.id !== b.id || a.room !== b.room || Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]) > 2) return;
    assert.ok(!!a.flip !== !!b.flip || Math.abs((a.turn ?? 0) - (b.turn ?? 0)) > .2, `${a.id} twice in ${a.room}`);
  }));
});

test('M-033: the night look is on in act 3 only, and never with ?look=old', () => {
  setLook(false, []);
  assert.deepEqual([WET.value, TONE.value, roomLight('living').cap.value], [0, 1, 0]);
  setLook(true, ['living']);
  assert.deepEqual([WET.value, TONE.value], [1, 0]);
  assert.ok(roomLight('living').cap.value > 0 && roomLight('kitchen').cap.value === 0, 'only a dark room loses the baked daylight');
  setOldLook(true);
  assert.deepEqual([WET.value, roomLight('living').cap.value], [0, 0]);
  setOldLook(false);
  setLook(false, []);
  assert.equal(WET.value, 0);
});

test('M-033: the gore set: whole, small, and standing on the floor', () => {
  let triangles = 0;
  for (const id of Object.keys(GORE) as GoreId[]) {
    const g = goreShape(id), size = (g.computeBoundingBox(), g.boundingBox!);
    assert.equal(g.index!.count, GORE[id].triangles * 3);
    assert.ok(Math.max(...g.index!.array) < GORE[id].corners);
    assert.ok(Math.abs(size.min.y) < .004 && size.max.y < .1, `${id} stands on y = 0 and nobody trips over it`);
    triangles += GORE[id].triangles;
  }
  assert.ok(triangles < 8000, `${triangles} triangles`);
});

const solidAt = ({ x, z }: { x: number; z: number }) => furniture.some(({ solid, box }) => solid && x > box.x && x < box.x + box.w && z > box.z && z < box.z + box.d);

test('M-033: the gore lies on free floor, off the rats and off the way to the ice', () => {
  for (const { room, id, at } of [...GORE_FLOOR, ...RED_SET]) assert.ok(!solidAt({ x: at[0], z: at[2] }), `${id} in ${room} is inside something`);
  const step = newStep();
  // Cockroaches are everywhere, and walk over it.
  for (const herd of HERDS) if (herd.kind === 'rat') for (const one of readWalks(herd)) for (let t = 0; t < 40; t += .05) {
    const { at } = walk(one, t, step);
    if (one.normal.y > .5) for (const piece of GORE_FLOOR) if (piece.room === herd.room && at.y < .1)
      assert.ok(Math.hypot(at.x - piece.at[0], at.z - piece.at[2]) > .1, `a ${herd.kind} runs through the ${piece.id} in ${herd.room}`);
  }
  const ice = fromRed(redPoints.stand), door = fromRed(redPoints.entry);
  for (const { id, at } of RED_SET) {
    assert.ok(Math.hypot(at[0] - ice.x, at[2] - ice.z) > .6 && Math.hypot(at[0] - door.x, at[2] - door.z) > .8, id);
    for (const clue of clues.map(fromRed)) assert.ok(Math.hypot(at[0] - clue.x, at[2] - clue.z) > .5, id);
  }
  for (const { id, at } of RED_MARKS) if (at[1] > .1 && at[1] < 2.5) for (const clue of clues) {
    const real = fromRed(clue);
    assert.ok(Math.hypot(at[0] - real.x, at[1] - clue.y, at[2] - real.z) > .45, `${id} on ${clue.id}`);
  }
});

test('M-033: red blood on the cameras is off unless asked for, and keeps blood, not wood or skin', () => {
  assert.equal(redBlood(''), false);
  assert.equal(redBlood('?renderer=webgl&blood=red'), true);
  const kept = (r: number, g: number, b: number) => REDNESS.red * r + REDNESS.rest * (g + b) / 2 + REDNESS.from;
  assert.ok(kept(.25, .04, .035) > .9, 'blood');
  assert.ok(kept(.5, .36, .24) < 0 && kept(.3, .22, .17) < 0, 'wood and skin stay grey');
  assert.ok(kept(.2, .2, .2) < 0);
});

test('M-033: the win scene, the reflections of acts 1-2 and the climb\'s clean floors keep the old dark', () => {
  const all = rooms.map(({ id }) => id), now = () => [WET.value, SOAKED_NOW.value, roomLight('living').cap.value > 0 ? 1 : 0];
  try {
    setLook(true, all, false);
    assert.deepEqual([...now(), TONE.value], [0, 0, 0, 0], 'the win scene in the dark');
    assert.equal(currentLook().night, false);
    setTheme('gore');
    assert.deepEqual(now(), [0, 0, 0], 'a theme does not bring the night back');
    setTheme(undefined);
    setLook(true, all);
    assert.deepEqual(now(), [1, 1, 1]);
    setCleanFloor(true);
    assert.deepEqual(now(), [0, 1, 0], 'floor 23: only he is bloody');
    setCleanFloor(false);
    setTheme('gore');
    assert.deepEqual(now(), [1, 1, 0], 'floor 3: wet, and as bright as its own gain');
  } finally { setTheme(undefined); setCleanFloor(false); setLook(false, []); }
});
