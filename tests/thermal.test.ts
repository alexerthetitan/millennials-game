import assert from 'node:assert/strict';
import test from 'node:test';
import { ThermalRound, type Heat } from '../server/thermal.ts';
import { ACTS, HEAT, HZ, ROUND } from '../shared/constants.ts';

// M-026, core loop v3: open radiators heat (hold-to-heat is gone). n open radiators warm n times as fast.
/** One radiator's degree; every time below is derived from it. */
const degree = HEAT.degreeTicks;
const degreeWith = (radiators: number) => Math.ceil(degree / radiators);
const target = 23;
const holdDuration = 15 * HZ;
const roundDuration = 15 * 60 * HZ;
const none: Heat = { radiators: 0, windows: 0, away: false };
const held = (radiators = 1): Heat => ({ radiators, windows: 0, away: false });

function advance(round: ThermalRound, ticks: number, heat: Heat = none) {
  for (let elapsed = 0; elapsed < ticks; elapsed++) round.tick(heat);
}
/** Ticks until the next degree with this heat, counted from a fresh start. */
function ticksPerDegree(radiators: number) {
  const round = new ThermalRound();
  let ticks = 0;
  while (round.temperature === 0 && ticks < 10 * degree) { round.tick(held(radiators)); ticks++; }
  return ticks;
}

// M-026 step 9 (pacing): 150 s a degree for one radiator (was 90 s: bots that play well won at minute 8.9).
test('the constants match the design: 150 s a degree for one radiator, 2.5 s valve, 6 s tape, 15 s finale', () => {
  assert.equal(HEAT.degreeTicks, 150 * HZ);
  assert.equal(HEAT.valveTicks, 2.5 * HZ);
  assert.equal(HEAT.untapeTicks, 6 * HZ);
  assert.equal(ROUND.holdTicks, holdDuration);
  assert.equal(ACTS.unease, 10);
  assert.equal(ACTS.horror, 16);
  assert.equal(ACTS.stareTicks, 4 * HZ);
  assert.equal('riseTicks' in ROUND, false, 'no hold-to-heat constant left');
});

test('a round starts at zero in act 1 and only warms while a radiator heats', () => {
  const round = new ThermalRound();
  assert.equal(round.phase, 'playing');
  assert.equal(round.temperature, 0);
  assert.equal(round.heating, false);
  assert.equal(round.act, 1);
  advance(round, 3 * degree);
  assert.equal(round.temperature, 0, 'no radiator: nothing happens');
  advance(round, degree - 1, held());
  assert.equal(round.heating, true);
  assert.equal(round.temperature, 0);
  round.tick(held());
  assert.equal(round.temperature, 1, 'one radiator: +1 °C per degreeTicks');
  assert.ok(Math.abs(round.progress) < 1e-9, 'a fresh degree starts at zero');
});

test('the heat stopping keeps the partial degree; the temperature does not fall by itself', () => {
  const round = new ThermalRound();
  advance(round, degree - 1, held());
  round.tick(none);
  assert.equal(round.heating, false);
  advance(round, 2 * degree);
  assert.equal(round.temperature, 0, 'no cooling without windows or the thermostat away');
  round.tick(held());
  assert.equal(round.temperature, 1, 'the part warmed before still counts');
});

test('n open radiators heat n times as fast', () => {
  assert.equal(ticksPerDegree(1), degree);
  for (const n of [2, 3, 4, 8]) assert.equal(ticksPerDegree(n), degreeWith(n), `${n} radiators`);
});

test('the thermostat away from its wall does not heat', () => {
  const round = new ThermalRound();
  advance(round, 3 * degree, { radiators: 2, windows: 0, away: true });
  assert.equal(round.heating, false);
  assert.equal(round.temperature, 0);
});

test('acts latch on the highest temperature: act 2 from 10 °C, act 3 (the flip) from 16 °C, once', () => {
  // All eight radiators: one radiator alone never gets the flat past ~10 °C in a 15 min round (by design).
  const fast = degreeWith(8);
  const round = new ThermalRound();
  advance(round, 9 * fast, held(8));
  assert.equal(round.temperature, 9);
  assert.equal(round.act, 1);
  advance(round, fast, held(8));
  assert.equal(round.temperature, 10);
  assert.equal(round.act, 2);
  advance(round, ROUND.windowTicks, { radiators: 0, windows: 1, away: false });
  assert.equal(round.temperature, 9);
  assert.equal(round.act, 2, 'act 2 stays after cooling under 10 °C');
  while (round.temperature < 15) round.tick(held(8));
  assert.equal(round.act, 2);
  while (round.temperature < 16) round.tick(held(8));
  assert.equal(round.act, 3);
  assert.equal(round.flipTick, round.elapsed);
  const flip = round.flipTick;
  advance(round, 3 * fast, held(8));
  assert.equal(round.flipTick, flip, 'the flip happens once');
});

test('open windows cool a degree per 15 s each, the thermostat away a degree per 20 s, never under zero', () => {
  const round = new ThermalRound();
  advance(round, 4 * degreeWith(8), held(8));
  assert.equal(round.temperature, 4);
  advance(round, ROUND.windowTicks - 1, { radiators: 0, windows: 1, away: false });
  assert.equal(round.temperature, 4);
  round.tick({ radiators: 0, windows: 1, away: false });
  assert.equal(round.temperature, 3, 'one window: -1 °C per 15 s');
  advance(round, ROUND.windowTicks / 2, { radiators: 0, windows: 2, away: false });
  assert.equal(round.temperature, 2, 'two windows: twice as fast');
  advance(round, ROUND.awayTicks, { radiators: 0, windows: 0, away: true });
  assert.equal(round.temperature, 1, 'thermostat away: -1 °C per 20 s');
  advance(round, 10 * ROUND.windowTicks, { radiators: 0, windows: 3, away: true });
  assert.equal(round.temperature, 0, 'never under the starting temperature');
});

test('M-209: from the flip on nothing cools the flat', () => {
  const round = new ThermalRound();
  advance(round, 17 * degreeWith(8), held(8));
  assert.equal(round.temperature, 17);
  advance(round, 20 * ROUND.windowTicks, { radiators: 0, windows: 3, away: true });
  assert.equal(round.temperature, 17, 'neither windows nor the thermostat being away');
});

test('at 23 °C the finale counts only while heated, drains at the same speed without heat, 15 s wins', () => {
  const round = new ThermalRound();
  while (round.temperature < target) round.tick(held(8));
  assert.equal(round.holdTicks, 0);
  advance(round, 10 * HZ, held());
  assert.equal(round.holdTicks, 10 * HZ);
  advance(round, 4 * HZ);
  assert.equal(round.holdTicks, 6 * HZ, 'no heat drains one tick per tick');
  assert.equal(round.temperature, target, 'and does not cool the room');
  advance(round, holdDuration - 6 * HZ - 1, held());
  assert.equal(round.phase, 'playing');
  round.tick(held());
  assert.equal(round.phase, 'won');
  advance(round, roundDuration, held(3));
  assert.equal(round.phase, 'won', 'the result is frozen');
});

test('M-123: no clock loses a round; on from a death at the temperature it had, the ticks going on', () => {
  const round = new ThermalRound();
  advance(round, 4 * roundDuration);
  assert.equal(round.phase, 'playing');
  round.fail();
  advance(round, 5);
  assert.deepEqual([round.phase, round.allOut, round.elapsed], ['lost', true, 4 * roundDuration]);
  round.resume(18);
  round.tick(none);
  assert.deepEqual([round.phase, round.allOut, round.act, round.temperature, round.elapsed], ['playing', false, 3, 18, 4 * roundDuration + 1]);
});
