import assert from 'node:assert/strict';
import test from 'node:test';
import { ThermalRound, type Heat } from '../server/thermal.ts';
import { ACTS, HZ, ROUND } from '../shared/constants.ts';

// Hold-to-heat (gameplay v2, M-024 step 1): the temperature rises only while USE is held on the thermostat.
/** One holder's degree (20 s since the M-024 pacing change); every time below is derived from it. */
const degree = ROUND.riseTicks;
/** Ticks a degree takes with this many holders: each extra one adds `extraHolder` of the speed, up to four. */
const degreeWith = (holders: number) => Math.ceil(degree / (1 + (Math.min(holders, 4) - 1) * ROUND.extraHolder));
const target = 23;
const holdDuration = 15 * HZ;
const roundDuration = 15 * 60 * HZ;
const none: Heat = { holders: 0, windows: 0, away: false };
const held = (holders = 1): Heat => ({ holders, windows: 0, away: false });

function advance(round: ThermalRound, ticks: number, heat: Heat = none) {
  for (let elapsed = 0; elapsed < ticks; elapsed++) round.tick(heat);
}
/** Ticks until the next degree with this heat, counted from a fresh start. */
function ticksPerDegree(holders: number) {
  const round = new ThermalRound();
  let ticks = 0;
  while (round.temperature === 0 && ticks < 10 * degree) { round.tick(held(holders)); ticks++; }
  return ticks;
}

test('the constants match the design: 20 s a degree, half speed per extra holder, 15 s finale, 15 min round, acts at 10 and 16 °C', () => {
  assert.equal(ROUND.riseTicks, 20 * HZ);
  assert.equal(ROUND.extraHolder, .5);
  assert.equal(ROUND.holdTicks, holdDuration);
  assert.equal(ROUND.durationTicks, roundDuration);
  assert.equal(ACTS.unease, 10);
  assert.equal(ACTS.horror, 16);
  assert.equal(ACTS.stareTicks, 4 * HZ);
});

test('a round starts at zero in act 1 and only warms while someone holds the thermostat', () => {
  const round = new ThermalRound();
  assert.equal(round.phase, 'playing');
  assert.equal(round.temperature, 0);
  assert.equal(round.heating, false);
  assert.equal(round.act, 1);
  assert.equal(round.flipTick, undefined);
  advance(round, 3 * degree);
  assert.equal(round.temperature, 0, 'nobody holding: nothing happens');

  advance(round, degree - 1, held());
  assert.equal(round.heating, true);
  assert.equal(round.temperature, 0);
  round.tick(held());
  assert.equal(round.temperature, 1, 'one holder: +1 °C per degree (20 s)');
  advance(round, degree, held());
  assert.equal(round.temperature, 2);
});

test('letting go stops the rise and keeps the partial degree; the temperature does not fall by itself', () => {
  const round = new ThermalRound();
  advance(round, degree - 1, held());
  round.tick(none);
  assert.equal(round.heating, false);
  advance(round, 10 * degree);
  assert.equal(round.temperature, 0, 'no cooling without windows or the thermostat away');
  round.tick(held());
  assert.equal(round.temperature, 1, 'the part warmed before the release still counts: one more tick makes the degree');
  advance(round, degree - 1, held());
  assert.equal(round.temperature, 1);
  round.tick(held());
  assert.equal(round.temperature, 2);
});

test('each extra holder adds half the speed, capped at four holders', () => {
  assert.equal(ticksPerDegree(1), degree);
  assert.equal(ticksPerDegree(2), degreeWith(2), 'two holders: 1.5x, 13.35 s a degree');
  assert.equal(ticksPerDegree(3), degreeWith(3), 'three holders: 2x');
  assert.equal(ticksPerDegree(4), degreeWith(4), 'four holders: 2.5x');
  assert.equal(ticksPerDegree(6), degreeWith(4), 'more than four count as four');
  assert.ok(ticksPerDegree(2) < ticksPerDegree(1) && ticksPerDegree(4) < ticksPerDegree(3));
});

test('the thermostat away from its wall does not heat even when held', () => {
  const round = new ThermalRound();
  advance(round, 3 * degree, { holders: 2, windows: 0, away: true });
  assert.equal(round.heating, false);
  assert.equal(round.temperature, 0);
});

test('acts latch on the highest temperature: act 2 from 10 °C, act 3 (the flip) from 16 °C, once', () => {
  const round = new ThermalRound();
  advance(round, 9 * degree, held());
  assert.equal(round.temperature, 9);
  assert.equal(round.act, 1);
  advance(round, degree, held());
  assert.equal(round.temperature, 10);
  assert.equal(round.act, 2);
  // Cooling back under 10 keeps act 2. (+1 tick: the first cooled degree lands a tick late, float sum; see report.)
  advance(round, ROUND.windowTicks + 1, { holders: 0, windows: 1, away: false });
  assert.equal(round.temperature, 9);
  assert.equal(round.act, 2, 'act 2 stays after cooling under 10 °C');
  advance(round, 7 * degree - 1, held());
  assert.equal(round.temperature, 15);
  assert.equal(round.act, 2);
  round.tick(held());
  assert.equal(round.temperature, 16);
  assert.equal(round.act, 3);
  assert.equal(round.flipTick, round.elapsed, 'flipTick is the tick 16 °C was reached');
  const flip = round.flipTick;
  advance(round, 3 * degree, held());
  assert.equal(round.flipTick, flip, 'the flip happens once');
  assert.equal(round.act, 3);
});

test('open windows cool a degree per 15 s each, the thermostat away a degree per 20 s, never under zero', () => {
  const round = new ThermalRound();
  advance(round, 4 * degree, held());
  assert.equal(round.temperature, 4);
  advance(round, ROUND.windowTicks - 1, { holders: 0, windows: 1, away: false });
  assert.equal(round.temperature, 4);
  round.tick({ holders: 0, windows: 1, away: false });
  assert.equal(round.temperature, 3, 'one window: -1 °C per 15 s');
  advance(round, ROUND.windowTicks - 1, { holders: 0, windows: 1, away: false });
  assert.equal(round.temperature, 3);
  round.tick({ holders: 0, windows: 1, away: false });
  assert.equal(round.temperature, 2, 'then exactly every 15 s');
  advance(round, 2 * degree, held());
  assert.equal(round.temperature, 4, 'heating again in between');
  advance(round, ROUND.windowTicks / 2, { holders: 0, windows: 2, away: false });
  assert.equal(round.temperature, 3, 'two windows: twice as fast');
  advance(round, ROUND.awayTicks - 1, { holders: 0, windows: 0, away: true });
  assert.equal(round.temperature, 3);
  round.tick({ holders: 0, windows: 0, away: true });
  assert.equal(round.temperature, 2, 'thermostat away: -1 °C per 20 s');
  advance(round, 10 * ROUND.windowTicks, { holders: 0, windows: 3, away: true });
  assert.equal(round.temperature, 0, 'never under the starting temperature');
});

test('a window can out-cool a holder: heating and cooling add up', () => {
  const round = new ThermalRound();
  // One holder (+1 per riseTicks) against four windows (-1 per windowTicks / 4): net cooling once warm.
  assert.ok(ROUND.windowTicks / 4 < degree, 'four windows cool faster than one holder heats');
  advance(round, 5 * degree, held());
  assert.equal(round.temperature, 5);
  advance(round, 60 * HZ, { holders: 1, windows: 4, away: false });
  assert.ok(round.temperature < 5, `four windows beat one holder (got ${round.temperature})`);
});

test('after the flip the temperature never falls under 16 °C', () => {
  const round = new ThermalRound();
  advance(round, 17 * degree, held());
  assert.equal(round.temperature, 17);
  assert.equal(round.act, 3);
  advance(round, 20 * ROUND.windowTicks, { holders: 0, windows: 3, away: true });
  assert.equal(round.temperature, ACTS.horror, 'floor 16 in act 3');
  assert.equal(round.act, 3);
});

test('at 23 °C the finale counts only while held, drains at the same speed when let go, 15 s wins', () => {
  const round = new ThermalRound();
  advance(round, target * degree - 1, held());
  assert.equal(round.temperature, target - 1);
  round.tick(held());
  assert.equal(round.temperature, target);
  assert.equal(round.holdTicks, 0);

  advance(round, 10 * HZ, held());
  assert.equal(round.holdTicks, 10 * HZ);
  advance(round, 4 * HZ);
  assert.equal(round.holdTicks, 6 * HZ, 'letting go drains one tick per tick');
  assert.equal(round.temperature, target, 'and does not cool the room');
  advance(round, 10 * HZ);
  assert.equal(round.holdTicks, 0, 'drains to zero, not below');
  advance(round, holdDuration - 1, held());
  assert.equal(round.phase, 'playing');
  assert.equal(round.holdTicks, holdDuration - 1);
  round.tick(held());
  assert.equal(round.phase, 'won');
  assert.equal(round.holdTicks, holdDuration);

  advance(round, roundDuration, held(3));
  assert.equal(round.phase, 'won', 'the result is frozen');
  assert.equal(round.holdTicks, holdDuration);
});

test('the temperature caps at 23 °C', () => {
  const round = new ThermalRound();
  advance(round, target * degree + 5 * HZ, held(4));
  assert.equal(round.temperature, target);
});

test('an unfinished round loses at 15 minutes and freezes the result', () => {
  const round = new ThermalRound();
  advance(round, roundDuration - 2 * degree);
  advance(round, 2 * degree - 1, held());
  assert.equal(round.temperature, 1);
  assert.equal(round.phase, 'playing');
  round.tick(held());
  assert.equal(round.phase, 'lost');
  const finalTemperature = round.temperature;
  advance(round, degree * 5, held());
  assert.equal(round.phase, 'lost');
  assert.equal(round.temperature, finalTemperature);
  assert.equal(round.elapsed, roundDuration);
});
