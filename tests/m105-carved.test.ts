// M-105: floor 3's digits are burnt into the wall: every one has its cuts inside its piece of wall, and none hangs behind a towel rail.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cutsOf } from '../shared/carved.ts';
import { heaters } from '../shared/level/apartment.ts';
import { DIGIT, DIGIT_SPOTS } from '../shared/level/digits.ts';

test('each digit is cut inside its piece of wall, from the first cut to the last', () => {
  for (let digit = 0; digit < 10; digit++) {
    const cuts = cutsOf(digit);
    assert.equal(cuts[0].from, 0);
    assert.ok(Math.abs(cuts[cuts.length - 1].to - 1) < 1e-9);
    for (const { a, b } of cuts) for (const [x, y] of [a, b]) assert.ok(x > .03 && x < DIGIT.w - .03 && y > .03 && y < DIGIT.h - .1, `${digit}: ${x}, ${y}`);
  }
});

test('no digit hangs behind a radiator that the packed flat does not have', () => {
  for (const [room, spots] of Object.entries(DIGIT_SPOTS)) for (const s of spots) for (const h of heaters) {
    if (h.shell || h.room !== room || h.normal.x !== s.normal.x || h.normal.z !== s.normal.z) continue;
    const beside = s.normal.x ? Math.abs(h.box.z + h.box.d / 2 - s.z) - h.box.d / 2 : Math.abs(h.box.x + h.box.w / 2 - s.x) - h.box.w / 2;
    assert.ok(beside > DIGIT.w / 2 || s.y - DIGIT.h / 2 > 1.25, `${room} ${s.y} ${s.z}`);
  }
});
