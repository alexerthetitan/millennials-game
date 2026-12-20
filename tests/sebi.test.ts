import assert from 'node:assert/strict';
import test from 'node:test';
import { sees } from '../server/navigation.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HEAT, HZ, SEBI } from '../shared/constants.ts';
import { heaters, roomAt, walls } from '../shared/level/apartment.ts';
import { calm, door, heatWorld, piece, world } from './places.ts';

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

/** M-026: a degree with every radiator open. */
const degreeSeconds = HEAT.degreeTicks / heaters.length / HZ;

/** All eight radiators open; a scripted player switches the thermostat back on 3 s after he switched it off. */
function simulate(variant: 0 | 1) {
  const round = new ThermalRound();
  const sebi = new Sebi(variant);
  calm(sebi);
  const closed = ['sebi'];
  const snapshot = () => sebi.snapshot();
  const heat = heatWorld(heaters.map((h) => h.room));
  let backAt = Infinity;
  const w = world({ round, closed, dark: [], players: [], heat: heat.controls });
  function until(predicate: () => boolean, seconds: number, message: string) {
    for (let tick = 0; tick < seconds * HZ && !predicate(); tick++) {
      if (!heat.stat.on && backAt === Infinity) backAt = round.elapsed + 3 * HZ;
      // (M-026 step 7: once he has taped it somewhere else, the helper untapes it too.)
      if (round.elapsed >= backAt && snapshot().state !== 'GoToThermostat' && !heat.stat.carried) {
        Object.assign(heat.stat, { on: true, tape: 0 });
        backAt = Infinity;
      }
      round.tick({ radiators: heat.heating(), windows: 0, away: false });
      sebi.tick(w);
    }
    assert.ok(predicate(), message);
  }
  return { round, heat, snapshot, until };
}

test('an alert sends him to the thermostat, and he switches the heating off when he gets there', () => {
  const scenario = simulate(0);
  scenario.until(() => scenario.snapshot().state === 'GoToThermostat', 5 * degreeSeconds + 40, 'the 5 °C alert');
  assert.equal(scenario.heat.stat.on, true, 'still on while he walks');
  scenario.until(() => scenario.snapshot().visits === 1, 20, 'he reaches the thermostat');
  assert.equal(scenario.heat.log.offs, 1);
  assert.equal(scenario.heat.stat.on, false, 'switched off at the dial');
});

test('watch alerts through the 23 degree finale compound Sebi’s response speed by 10 percent, up to ×1.25', () => {
  const scenario = simulate(1);
  scenario.until(() => scenario.snapshot().state === 'GoToThermostat', 5 * degreeSeconds + 40, 'the first alert');
  const openingSpeed = scenario.snapshot().speed / 1.1;
  for (let i = 0; i < 400 && scenario.round.phase === 'playing'; i++) {
    scenario.until(() => scenario.round.phase !== 'playing' || scenario.snapshot().state === 'GoToThermostat', 4 * degreeSeconds + 20, 'heats on');
    const { alerts, speed, state } = scenario.snapshot();
    if (state === 'GoToThermostat') assert.ok(Math.abs(speed - openingSpeed * Math.min(1.1 ** alerts, SEBI.responseCap)) < 1e-8, `speed after ${alerts} alerts`);
    scenario.until(() => scenario.round.phase !== 'playing' || scenario.snapshot().state !== 'GoToThermostat', 30, 'he gets there');
  }
  assert.equal(scenario.round.phase, 'won', 'heating reaches and holds the final target after all alerts');
  assert.equal(scenario.snapshot().alerts, 7);
  assert.equal(scenario.snapshot().nextAlert, null);
});
