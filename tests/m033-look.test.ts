// M-033: act 3's blood and dirt at home, and the numbers that turn the night look on and off.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOME_MARKS } from '../shared/decor/horror.ts';
import { STAINS } from '../shared/decor/pictures.ts';
import { rooms } from '../shared/level/apartment.ts';
import { DIGIT, digitSpot } from '../shared/level/digits.ts';
import { roomLight, setLook, setOldLook, TONE, WET } from '../shared/level/look.ts';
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
