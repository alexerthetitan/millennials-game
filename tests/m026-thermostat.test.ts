import assert from 'node:assert/strict';
import test from 'node:test';
import { MOVE_LINES, Sebi, TAPE_LINE } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HEAT, HZ } from '../shared/constants.ts';
import { RED } from '../shared/level/apartment.ts';
import { mountStand } from '../shared/level/motion.ts';
import { calm, heatWorld, world } from './places.ts';

// M-026 step 7: from act 2 on, each switch-off ends with the thermostat taped to another room's wall.
function setup(act: 1 | 2 | 3, seed = 5) {
  const round = new ThermalRound();
  Object.assign(round, { act, phase: 'playing' });
  let s = seed;
  const sebi = new Sebi(0, { random: () => { s = (s * 16807) % 2147483647; return s / 2147483647; } });
  calm(sebi);
  const heat = heatWorld(['living']);
  const w = world({ round, closed: [], dark: [], players: [], heat: heat.controls });
  const step = () => { round.tick({ radiators: heat.heating(), windows: 0, away: false }); sebi.tick(w); };
  const said: string[] = [];
  /** Send him to the thermostat and run until he is done with it (or `seconds` pass). */
  const stoodAt: { x: number; z: number }[] = [];
  const trip = (seconds = 60) => {
    stoodAt.length = 0;
    sebi.summon(w);
    for (let i = 0; i < seconds * HZ; i++) {
      step();
      const id = sebi.snapshot().say?.id;
      if (sebi.snapshot().state === 'Relocate' && stoodAt.length === 0) stoodAt.push({ ...sebi.snapshot() });
      if (id && said.at(-1) !== id) said.push(id);
      if (sebi.snapshot().state !== 'GoToThermostat' && sebi.snapshot().state !== 'Relocate' && i > 5) break;
    }
  };
  return { round, sebi, heat, step, trip, said, stoodAt };
}

test('act 1: he switches it off and leaves it where it is', () => {
  const t = setup(1);
  t.trip();
  assert.equal(t.heat.log.offs, 1);
  assert.equal(t.heat.stat.room, 'sebi');
  assert.equal(t.heat.stat.tape, 0);
  assert.equal(t.sebi.moves, 0);
});

test('act 2: off, carried (nothing on it while he walks), taped in another room with T1 then T2', () => {
  const t = setup(2);
  t.sebi.summon();
  let carried = false;
  for (let i = 0; i < 60 * HZ && t.sebi.snapshot().state !== 'Relocate'; i++) t.step();
  assert.equal(t.sebi.snapshot().state, 'Relocate');
  assert.equal(t.heat.stat.carried, true);
  assert.equal(t.heat.stat.on, false);
  assert.equal(t.heat.heating(), 0, 'no heat while it is in his hands');
  // T1 or T3: at once, or when the alert line he is still saying ends (the news line waits for his sentence).
  let lift = false;
  for (let i = 0; i < 60 * HZ && t.sebi.snapshot().state === 'Relocate'; i++) {
    lift ||= MOVE_LINES.includes(t.sebi.snapshot().say?.id as never);
    t.step();
    carried ||= t.heat.stat.carried;
  }
  assert.ok(lift, 'T1 or T3 while he carries it');
  assert.ok(carried);
  assert.equal(t.heat.stat.carried, false);
  assert.notEqual(t.heat.stat.room, 'sebi');
  assert.equal(t.heat.stat.tape, HEAT.untapeTicks, 'taped: 6 s to free it');
  assert.equal(t.sebi.snapshot().say?.id, TAPE_LINE);
  assert.deepEqual(t.heat.log.moves, [t.heat.stat.room]);
});

test('never the same room twice in a row, never back where it just was', () => {
  for (const seed of [1, 7, 42, 99]) {
    const t = setup(2, seed);
    const rooms: string[] = ['sebi'];
    for (let n = 0; n < 6; n++) {
      // The helpers free it and switch it on; then he comes back for it.
      Object.assign(t.heat.stat, { on: true, tape: 0 });
      const stand = mountStand(t.heat.stat.room);
      t.trip();
      // He went to the wall it really hung on.
      assert.ok(t.stoodAt.some((p) => Math.hypot(p.x - stand.x, p.z - stand.z) < .3), `seed ${seed}: at the ${rooms.at(-1)} wall`);
      rooms.push(t.heat.stat.room);
    }
    for (let i = 1; i < rooms.length; i++) {
      assert.notEqual(rooms[i], rooms[i - 1], `seed ${seed}: ${rooms.join(' > ')}`);
      if (i > 1) assert.notEqual(rooms[i], rooms[i - 2], `seed ${seed}: ${rooms.join(' > ')}`);
    }
  }
});

test('act 3: never behind the red door', () => {
  for (const seed of [2, 3, 5, 8, 13, 21]) {
    const t = setup(3, seed);
    for (let n = 0; n < 4; n++) {
      Object.assign(t.heat.stat, { on: true, tape: 0 });
      t.trip();
      assert.notEqual(t.heat.stat.room, RED.door);
    }
  }
});

test('nothing distracts him while he carries it (no catch, no phase change)', () => {
  const t = setup(2);
  t.sebi.summon();
  for (let i = 0; i < 60 * HZ && t.sebi.snapshot().state !== 'Relocate'; i++) t.step();
  (t.sebi as unknown as { cycleLeft: number }).cycleLeft = 1;
  for (let i = 0; i < 5 * HZ && t.sebi.snapshot().state === 'Relocate'; i++) {
    t.step();
    assert.equal(t.sebi.snapshot().cycle?.phase, 'calm');
  }
});

test('act 3: once hung back, the objective gives way when Sebi switches it off, carries or tapes it again', async () => {
  const { redObjective } = await import('../shared/highlight.ts');
  const { redDoor } = await import('../shared/strings.ro.ts');
  const red = { thermostat: 'hung' as const, hits: 0, knocks: 0, searched: [], opened: true };
  const base = { red, players: [] };
  assert.equal(redObjective({ ...base, heat: { open: [], thermostat: { room: 'sebi', on: true } } }), redDoor.hung);
  assert.equal(redObjective({ ...base, heat: { open: [], thermostat: { room: 'sebi', on: false } } }), '');
  assert.equal(redObjective({ ...base, heat: { open: [], thermostat: { room: 'sebi', on: false, carried: true } } }), '');
  assert.equal(redObjective({ ...base, heat: { open: [], thermostat: { room: 'kitchen', on: false, tape: 1 } } }), '');
  assert.doesNotMatch(redDoor.hung, /ține-l apăsat/, 'no hold-to-heat wording left');
});
