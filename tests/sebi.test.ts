import assert from 'node:assert/strict';
import test from 'node:test';
import { sees } from '../server/navigation.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HZ, ROUND } from '../shared/constants.ts';
import { roomAt, walls } from '../shared/level/apartment.ts';
import { door, farHall, piece, world } from './places.ts';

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

/** Seconds one holder takes for a degree. */
const degreeSeconds = ROUND.riseTicks / HZ;

function simulate(variant: 0 | 1) {
  const round = new ThermalRound();
  const sebi = new Sebi(variant);
  const closed = ['sebi'];
  const snapshot = () => sebi.snapshot();
  // Hold-to-heat: a scripted holder keeps USE down from startHeating() until Sebi reaches the thermostat
  // (in v2 he no longer switches it off; the scripted player lets go when he arrives).
  let on = false;

  function until(predicate: () => boolean, seconds: number, message: string) {
    for (let tick = 0; tick < seconds * HZ && !predicate(); tick++) {
      const visits = sebi.snapshot().visits;
      round.tick({ holders: on ? 1 : 0, windows: 0, away: false });
      sebi.tick(world({ round, closed, dark: [], players: [] }));
      if (sebi.snapshot().visits > visits) on = false;
    }
    assert.ok(predicate(), message);
  }

  function investigateAwayFromThermostat() {
    sebi.investigate(farHall);
    until(() => roomAt(snapshot()) === 'hall', 12, 'Sebi should reach the hallway');
    assert.equal(snapshot().state, 'Investigate');
  }

  function startHeating() {
    assert.equal(on, false);
    on = true;
    sebi.heatingStarted();
  }

  function openBait() {
    investigateAwayFromThermostat();
    startHeating();
    assert.equal(snapshot().state, 'GoToThermostat');
    assert.equal(snapshot().alerts, 0);
    const openingSpeed = snapshot().speed;
    until(() => snapshot().visits === 1, 12, 'Sebi should reach the thermostat on the first activation');
    assert.equal(on, false, 'the holder let go when he arrived');
    assert.equal(snapshot().state, 'Routine');
    return openingSpeed;
  }

  return { round, heating: () => on, snapshot, until, startHeating, openBait, investigateAwayFromThermostat };
}

test('the first heating activation interrupts investigation and Sebi switches it off only after reaching the thermostat', () => {
  const scenario = simulate(0);
  scenario.openBait();
  scenario.investigateAwayFromThermostat();
  scenario.startHeating();
  assert.equal(scenario.heating(), true);
  assert.equal(scenario.snapshot().state, 'Investigate');
  assert.equal(scenario.snapshot().visits, 1);
});

test('watch alerts through the 23 degree finale compound Sebi’s response speed by 10 percent', () => {
  const scenario = simulate(1);
  const openingSpeed = scenario.openBait();
  // M-024 step 2: from 16 °C he hunts and walks to the heat every 25 s at most, so the one-trip-per-alert count only
  // holds in acts 1-2; the act 3 alerts are checked for the speed-up and the count only.
  const temperatures = [5, 10, 13];

  for (const [index, threshold] of temperatures.entries()) {
    assert.equal(scenario.snapshot().nextAlert, threshold);
    scenario.investigateAwayFromThermostat();
    scenario.startHeating();
    // One holder: a degree per ROUND.riseTicks (20 s), from wherever the last step left the temperature.
    const degrees = threshold - 1 - scenario.round.temperature;
    scenario.until(() => scenario.round.temperature === threshold - 1, degrees * degreeSeconds + 2, `temperature should reach ${threshold - 1} degrees`);
    assert.equal(scenario.snapshot().alerts, index);
    assert.equal(scenario.snapshot().visits, index + 1);
    scenario.until(() => scenario.round.temperature === threshold, degreeSeconds + 2, `temperature should reach ${threshold} degrees`);
    // At 20 s a degree his routine has moved on by now: if he is reading a bill the alert waits until he is done.
    scenario.until(() => scenario.snapshot().state === 'GoToThermostat', 30, `Sebi should answer the ${threshold} degree alert`);
    const response = scenario.snapshot();
    assert.equal(response.state, 'GoToThermostat');
    assert.equal(response.alerts, index + 1);
    assert.ok(Math.abs(response.speed - openingSpeed * 1.1 ** (index + 1)) < 1e-8, `unexpected speed at ${threshold} degrees`);
    scenario.until(() => scenario.snapshot().visits === index + 2, 12, `Sebi should reach the thermostat after the ${threshold} degree alert`);
    assert.equal(scenario.heating(), false);
  }

  for (let i = 0; i < 200 && scenario.round.phase === 'playing'; i++) {
    if (!scenario.heating()) scenario.startHeating();
    // Up to three degrees between two alerts (13 → 16 °C), plus the part of a degree kept from the hold before.
    scenario.until(() => scenario.round.phase !== 'playing' || !scenario.heating(), 4 * degreeSeconds, 'heats on');
    const { alerts, speed } = scenario.snapshot();
    assert.ok(Math.abs(speed - openingSpeed * 1.1 ** alerts) < 1e-8 || scenario.snapshot().state !== 'GoToThermostat');
  }
  assert.equal(scenario.round.phase, 'won', 'heating reaches and holds the final target after all alerts');
  assert.equal(scenario.snapshot().alerts, 7);
  assert.equal(scenario.snapshot().nextAlert, null);
});
