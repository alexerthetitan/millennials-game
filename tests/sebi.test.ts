import assert from 'node:assert/strict';
import test from 'node:test';
import { sees } from '../server/navigation.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HZ } from '../shared/constants.ts';
import { roomAt } from '../shared/level/apartment.ts';

test('Sebi sees forward within a 90 degree cone and five metre range', () => {
  const facingNorth = { x: 7, z: 6, yaw: 0 };
  assert.equal(sees(facingNorth, { x: 7.95, z: 4.9 }, [], []), true);
  assert.equal(sees(facingNorth, { x: 8.15, z: 5 }, [], []), false);
  assert.equal(sees(facingNorth, { x: 7, z: 7 }, [], []), false);

  const facingEast = { x: 4.65, z: 7.6, yaw: -Math.PI / 2 };
  assert.equal(sees(facingEast, { x: 9.55, z: 7.6 }, [], []), true);
  assert.equal(sees(facingEast, { x: 9.75, z: 7.6 }, [], []), false);
});

test('walls, closed doors and tall furniture block sight, and low furniture allows it', () => {
  const opening = { x: 4.1, z: 4.1, yaw: -Math.PI / 2 };
  const hallway = { x: 5.3, z: 4.1 };
  assert.equal(sees(opening, hallway, [], []), true);
  assert.equal(sees(opening, hallway, ['living'], []), false);
  assert.equal(sees({ ...opening, z: 3.65 }, { ...hallway, z: 3.65 }, [], []), false);

  const behindWardrobe = { x: 9.51, z: 11.35, yaw: 0 };
  assert.equal(sees(behindWardrobe, { x: 9.51, z: 8.6 }, [], []), false);
  assert.equal(sees({ ...behindWardrobe, x: 10.15 }, { x: 10.15, z: 8.6 }, [], []), true);
  assert.equal(sees({ x: 2.4, z: 3.73, yaw: 0 }, { x: 2.4, z: 1.85 }, [], []), true);
});

test('switching off a room shortens vision to 1.2 metres', () => {
  const facingEast = { x: 5.6, z: 5.6, yaw: -Math.PI / 2 };
  const distant = { x: 6.85, z: 5.6 };
  assert.equal(sees(facingEast, distant, [], []), true);
  assert.equal(sees(facingEast, distant, [], ['hall']), false);
  assert.equal(sees(facingEast, { x: 6.75, z: 5.6 }, [], ['hall']), true);
});

function simulate(variant: 0 | 1) {
  const round = new ThermalRound();
  const sebi = new Sebi(variant);
  const closed = ['sebi'];
  const snapshot = () => sebi.snapshot();

  function until(predicate: () => boolean, seconds: number, message: string) {
    for (let tick = 0; tick < seconds * HZ && !predicate(); tick++) {
      round.tick();
      sebi.tick(round, closed, [], []);
    }
    assert.ok(predicate(), message);
  }

  function investigateAwayFromThermostat() {
    sebi.investigate({ x: 8.4, z: 5.9 });
    until(() => roomAt(snapshot()) === 'hall', 12, 'Sebi should reach the hallway');
    assert.equal(snapshot().state, 'Investigate');
  }

  function startHeating() {
    assert.equal(round.heating, false);
    round.toggle();
    sebi.heatingStarted();
  }

  function openBait() {
    investigateAwayFromThermostat();
    startHeating();
    assert.equal(snapshot().state, 'GoToThermostat');
    assert.equal(snapshot().alerts, 0);
    const openingSpeed = snapshot().speed;
    until(() => snapshot().visits === 1, 12, 'Sebi should reach the thermostat on the first activation');
    assert.equal(round.heating, false);
    assert.equal(snapshot().state, 'Routine');
    return openingSpeed;
  }

  return { round, snapshot, until, startHeating, openBait, investigateAwayFromThermostat };
}

test('the first heating activation interrupts investigation and Sebi switches it off only after reaching the thermostat', () => {
  const scenario = simulate(0);
  scenario.openBait();
  scenario.investigateAwayFromThermostat();
  scenario.startHeating();
  assert.equal(scenario.round.heating, true);
  assert.equal(scenario.snapshot().state, 'Investigate');
  assert.equal(scenario.snapshot().visits, 1);
});

test('watch alerts through the 23 degree finale compound Sebi’s response speed by 10 percent', () => {
  const scenario = simulate(1);
  const openingSpeed = scenario.openBait();
  const temperatures = [5, 10, 13, 16, 19, 22, 23];

  for (const [index, threshold] of temperatures.entries()) {
    assert.equal(scenario.snapshot().nextAlert, threshold);
    scenario.investigateAwayFromThermostat();
    scenario.startHeating();
    scenario.until(() => scenario.round.temperature === threshold - 1, 30, `temperature should reach ${threshold - 1} degrees`);
    assert.equal(scenario.snapshot().alerts, index);
    assert.equal(scenario.snapshot().visits, index + 1);
    scenario.until(() => scenario.round.temperature === threshold, 4, `temperature should reach ${threshold} degrees`);
    const response = scenario.snapshot();
    assert.equal(response.state, 'GoToThermostat');
    assert.equal(response.alerts, index + 1);
    assert.ok(Math.abs(response.speed - openingSpeed * 1.1 ** (index + 1)) < 1e-8, `unexpected speed at ${threshold} degrees`);
    scenario.until(() => scenario.snapshot().visits === index + 2, 12, `Sebi should reach the thermostat after the ${threshold} degree alert`);
    assert.equal(scenario.round.heating, false);
  }

  assert.equal(scenario.snapshot().nextAlert, null);
  scenario.startHeating();
  scenario.until(() => scenario.round.phase === 'won', 30, 'heating should reach and hold the final target after all alerts');
  assert.equal(scenario.snapshot().alerts, 7);
  assert.equal(scenario.snapshot().visits, 8);
});
