import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HZ } from '../shared/constants.ts';
import { rooms } from '../shared/level/apartment.ts';
import { EYES, EYE_SPOTS, eyesAt, RISEN } from '../shared/level/house.ts';
import { FIRST, House, type HouseStage } from '../server/house.ts';

const all = rooms.map((r) => r.id);
/** In the hall before the living room's open door, the spot at the edge of the picture. */
function stage(now: number, more: Partial<HouseStage> = {}): HouseStage {
  const spot = EYE_SPOTS.find((s) => s.id === 'living-door')!, x = 7.9, z = 9.2;
  return { now, act: 3, flipTick: 0, alone: true, dark: all, closed: [], eyes: [{ who: 'alex', x, z, yaw: Math.atan2(-(spot.x - x), -(spot.z - z)) + .7 }], ...more };
}
function run(house: House, from: number, to: number, more: Partial<HouseStage> = {}) { for (let now = from; now <= to; now++) house.tick(stage(now, more)); }

test('M-112: the eyes come once, only when the players are alone after the flip', () => {
  const house = new House();
  run(house, 0, FIRST - 1);
  assert.equal(house.view(), undefined);
  run(house, FIRST, FIRST + 60 * HZ, { alone: false });
  assert.equal(house.view(), undefined);
  const from = FIRST + 60 * HZ + 1;
  run(house, from, from + 30 * HZ);
  const seen = house.view()!.eyes!;
  assert.ok(seen.out !== undefined, 'they leave on their own');
  assert.ok(seen.out - seen.since >= RISEN, 'not before they stand');
  run(house, from + 30 * HZ, from + 200 * HZ);
  assert.deepEqual(house.view()!.eyes, seen, 'never a second time');
});
test('M-112: they go out when somebody comes near, or Sebi does', () => {
  for (const near of [true, false]) {
    const house = new House();
    run(house, FIRST, FIRST + 5);
    const spot = EYE_SPOTS.find((s) => s.id === house.view()!.eyes!.spot)!;
    assert.ok(house.on);
    house.tick(stage(FIRST + 6, near ? { eyes: [{ who: 'alex', x: spot.x + .5, z: spot.z - .5, yaw: 0 }] } : { alone: false }));
    assert.equal(house.view()!.eyes!.out, FIRST + 6);
  }
});
test('M-112: each time they open again they are higher', () => {
  assert.equal(eyesAt(1).height, EYES.heights[0]);
  assert.equal(eyesAt(4.5).height, EYES.heights[1]);
  assert.equal(eyesAt(9).height, EYES.heights[2]);
  for (let t = 0, last = eyesAt(0); t < 10; t += 1 / 60) { const next = eyesAt(t); if (next.height !== last.height) assert.ok(next.open < .2, 'they rise with the lids shut'); last = next; }
});
