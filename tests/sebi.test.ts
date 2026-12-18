import assert from 'node:assert/strict';
import test from 'node:test';
import { sees } from '../server/navigation.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HZ } from '../shared/constants.ts';
import { roomAt, walls } from '../shared/level/apartment.ts';
import { door, farHall, piece } from './places.ts';

test('Sebi sees forward within a 90 degree cone and five metre range', () => {
  // In the open living room, over the rug.
  const facingNorth = { x: 9.5, z: 3.8, yaw: 0 };
  assert.equal(roomAt(facingNorth), 'living');
  assert.equal(sees(facingNorth, { x: 10.45, z: 2.7 }, [], []), true);
  assert.equal(sees(facingNorth, { x: 10.65, z: 2.8 }, [], []), false);
  assert.equal(sees(facingNorth, { x: 9.5, z: 4.2 }, [], []), false);

  // From the living room straight south through the open living door into the hall.
  const living = door('living');
  const facingSouth = { x: living.x + living.w / 2, z: .9, yaw: Math.PI };
  assert.equal(roomAt({ ...facingSouth, z: facingSouth.z + 4.9 }), 'hall');
  assert.equal(sees(facingSouth, { x: facingSouth.x, z: facingSouth.z + 4.9 }, [], []), true);
  assert.equal(sees(facingSouth, { x: facingSouth.x, z: facingSouth.z + 5.1 }, [], []), false);
});

test('walls, closed doors and tall furniture block sight, and low furniture allows it', () => {
  // From the hall north through the living door; 0.5 m west the line hits the wall beside the door.
  const living = door('living');
  const opening = { x: living.x + living.w / 2, z: 5.4, yaw: 0 };
  const inLiving = { x: opening.x, z: 4.0 };
  assert.equal(roomAt(opening), 'hall');
  assert.equal(roomAt(inLiving), 'living');
  assert.equal(sees(opening, inLiving, [], []), true, 'through the open doorway');
  assert.equal(sees(opening, inLiving, ['living'], []), false);
  const beside = { x: living.x - .13 };
  assert.ok(walls.some((w) => beside.x > w.x && beside.x < w.x + w.w && w.z < living.z + living.d && w.z + w.d > living.z));
  assert.equal(sees({ ...opening, ...beside }, { ...inLiving, ...beside }, [], []), false);

  // The 2.4 m built-in wardrobe in the west hall cuts a diagonal; the straight line beside it is clear.
  const wardrobe = piece('builtInWardrobe');
  assert.ok(wardrobe.height >= 1.53);
  const south = { x: 5.6, z: 10.2, yaw: 0 };
  assert.equal(roomAt(south), 'hall');
  assert.equal(sees(south, { x: 6.42, z: 8.5 }, [], []), false);
  assert.equal(sees(south, { x: 5.6, z: 8.5 }, [], []), true);
  // Over the low coffee table.
  const table = piece('coffeeTable').box;
  assert.ok(piece('coffeeTable').height < 1.53);
  assert.equal(sees({ x: 9.6, z: table.z + table.d + 1, yaw: 0 }, { x: 9.6, z: table.z - .4 }, [], []), true);
});

test('switching off a room shortens vision to 1.2 metres', () => {
  const facingEast = { x: 5.6, z: 5.6, yaw: -Math.PI / 2 };
  const distant = { x: 6.85, z: 5.6 };
  assert.equal(roomAt(facingEast), 'hall');
  assert.equal(roomAt(distant), 'hall');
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
    sebi.investigate(farHall);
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
