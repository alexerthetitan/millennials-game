import assert from 'node:assert/strict';
import test from 'node:test';
import { ThermalRound } from '../server/thermal.ts';
import { HZ } from '../shared/constants.ts';

const heatInterval = 3 * HZ;
const coolInterval = 10 * HZ;
const target = 23;
const holdDuration = 15 * HZ;
const roundDuration = 8 * 60 * HZ;

function advance(round: ThermalRound, ticks: number) {
  for (let elapsed = 0; elapsed < ticks; elapsed++) round.tick();
}

test('a round starts at zero with heating off and rises one degree every three seconds with heating on', () => {
  const round = new ThermalRound();
  assert.equal(round.phase, 'playing');
  assert.equal(round.temperature, 0);
  assert.equal(round.heating, false);
  assert.equal(round.holdTicks, 0);
  advance(round, heatInterval);
  assert.equal(round.temperature, 0);

  round.toggle();
  assert.equal(round.heating, true);
  advance(round, heatInterval - 1);
  assert.equal(round.temperature, 0);
  round.tick();
  assert.equal(round.temperature, 1);
  advance(round, heatInterval);
  assert.equal(round.temperature, 2);
});

test('temperature drops one degree every ten seconds with heating off and stops at zero', () => {
  const round = new ThermalRound();
  round.toggle();
  advance(round, 2 * heatInterval);
  assert.equal(round.temperature, 2);

  round.toggle();
  assert.equal(round.heating, false);
  advance(round, coolInterval - 1);
  assert.equal(round.temperature, 2);
  round.tick();
  assert.equal(round.temperature, 1);
  advance(round, coolInterval);
  assert.equal(round.temperature, 0);
  advance(round, 2 * coolInterval);
  assert.equal(round.temperature, 0);
});

test('temperature caps at 23 and the round wins after 15 full seconds of heating at the target', () => {
  const round = new ThermalRound();
  round.toggle();
  advance(round, target * heatInterval - 1);
  assert.equal(round.temperature, target - 1);
  assert.equal(round.holdTicks, 0);
  round.tick();
  assert.equal(round.temperature, target);
  assert.equal(round.holdTicks, 0);

  advance(round, holdDuration - 1);
  assert.equal(round.temperature, target);
  assert.equal(round.holdTicks, holdDuration - 1);
  assert.equal(round.phase, 'playing');
  round.tick();
  assert.equal(round.phase, 'won');
  assert.equal(round.holdTicks, holdDuration);

  round.toggle();
  advance(round, roundDuration);
  assert.equal(round.phase, 'won');
  assert.equal(round.temperature, target);
  assert.equal(round.heating, true);
  assert.equal(round.holdTicks, holdDuration);
});

test('switching off at the target resets the hold before the room has time to cool', () => {
  const round = new ThermalRound();
  round.toggle();
  advance(round, target * heatInterval + holdDuration - 1);
  assert.equal(round.phase, 'playing');
  assert.equal(round.holdTicks, holdDuration - 1);

  round.toggle();
  assert.equal(round.holdTicks, 0);
  round.tick();
  assert.equal(round.temperature, target);
  assert.equal(round.phase, 'playing');
  round.toggle();
  advance(round, holdDuration - 1);
  assert.equal(round.phase, 'playing');
  round.tick();
  assert.equal(round.phase, 'won');
});

test('an unfinished round loses at eight minutes and freezes the result', () => {
  const round = new ThermalRound();
  advance(round, roundDuration - 2 * heatInterval);
  round.toggle();
  advance(round, 2 * heatInterval - 1);
  assert.equal(round.temperature, 1);
  assert.equal(round.phase, 'playing');
  round.tick();
  assert.equal(round.phase, 'lost');

  const finalTemperature = round.temperature;
  round.toggle();
  advance(round, roundDuration);
  assert.equal(round.phase, 'lost');
  assert.equal(round.temperature, finalTemperature);
  assert.equal(round.heating, true);
  assert.equal(round.holdTicks, 0);
});
