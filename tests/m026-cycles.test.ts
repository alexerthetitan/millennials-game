import assert from 'node:assert/strict';
import test from 'node:test';
import { Sebi, TEA, WARNINGS } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { CYCLE, HARD, HZ, LEVELS, SEBI } from '../shared/constants.ts';
import { landmarks, roomAt } from '../shared/level/apartment.ts';
import type { Player } from '../shared/protocol.ts';
import { world } from './places.ts';

// M-026 step 4: Sebi's rhythm (fun pass B): calm → signs → hunt → release (tea), round and round.
type Inner = { cycle: string; cycleLeft: number; pose: { x: number; z: number; yaw: number }; state: string; path: unknown[] };
const inner = (sebi: Sebi) => sebi as unknown as Inner;
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const within = (ticks: number, [min, max]: readonly [number, number]) => ticks >= min * HZ - 1 && ticks <= max * HZ + 1;

function setup(players: Player[] = [], act: 1 | 2 | 3 = 1) {
  const round = new ThermalRound();
  Object.assign(round, { act });
  const sebi = new Sebi(0, { random: seeded(7) });
  const w = world({ round, closed: [], dark: [], players });
  const step = () => { round.tick(); sebi.tick(w); };
  const phase = () => sebi.snapshot().cycle!.phase;
  /** Ticks until the phase changes (max `limit` s). */
  const lasts = (limit: number) => {
    const from = phase();
    let n = 0;
    while (phase() === from && n < limit * HZ) { step(); n++; }
    return n;
  };
  return { round, sebi, step, phase, lasts, w };
}

test('the constants: signs 5–8 s (horror 3–4), hunt 20–30 s, tea 30–40 s, calm 80–110 / 60–80 (Greu) / 35–50 s', () => {
  assert.deepEqual(CYCLE.signs, [5, 8]);
  assert.deepEqual(CYCLE.signsHorror, [3, 4]);
  assert.deepEqual(CYCLE.hunt, [20, 30]);
  assert.deepEqual(CYCLE.release, [30, 40]);
  assert.deepEqual(CYCLE.calm, [35, 50]);
  assert.deepEqual(LEVELS[HARD].calm, { 1: [80, 110], 2: [60, 80] });
});

test('act 1: calm, then signs (he stops, warning line), a hunt, tea in the kitchen, calm again', () => {
  const t = setup();
  assert.equal(t.phase(), 'calm');
  const calm = t.lasts(200);
  // The calm may run over while he reads the gas bill (nothing pulls him away from it).
  assert.ok(calm >= LEVELS[HARD].calm[1][0] * HZ - 1, `calm ${calm / HZ} s`);
  assert.equal(t.phase(), 'signs');
  assert.equal(t.sebi.snapshot().state, 'Signs');
  assert.ok(WARNINGS.includes(t.sebi.snapshot().say?.id as never), 'a warning line (pool H, M-026 step 8)');
  const at = { ...inner(t.sebi).pose };
  let moved = 0, signs = 0;
  while (t.phase() === 'signs' && signs < 20 * HZ) {
    t.step();
    signs++;
    if (t.phase() === 'signs') moved = Math.max(moved, Math.hypot(inner(t.sebi).pose.x - at.x, inner(t.sebi).pose.z - at.z));
  }
  assert.ok(within(signs, CYCLE.signs), `signs ${signs / HZ} s`);
  assert.ok(moved < .01, 'he stood still');
  assert.equal(t.phase(), 'hunt');
  assert.equal(t.sebi.snapshot().state, 'Hunt');
  const hunt = t.lasts(60);
  assert.ok(within(hunt, LEVELS[HARD].hunt), `hunt ${hunt / HZ} s`);
  assert.equal(t.phase(), 'release');
  assert.equal(t.sebi.snapshot().state, 'Tea');
  let tea = 0;
  while (t.phase() === 'release' && tea < 60 * HZ) { t.step(); tea++; }
  assert.ok(within(tea + 1, CYCLE.release), `tea ${tea / HZ} s`);
  assert.equal(t.phase(), 'calm');
  assert.notEqual(t.sebi.snapshot().state, 'Tea', 'back to his routine');
});

test('the tea is made in the kitchen with a tea line', () => {
  const t = setup();
  inner(t.sebi).cycle = 'hunt';
  inner(t.sebi).cycleLeft = 1;
  t.step();
  assert.equal(t.phase(), 'release');
  let said: string | undefined;
  for (let i = 0; i < 30 * HZ && t.sebi.snapshot().state === 'Tea'; i++) {
    t.step();
    said ??= TEA.includes(t.sebi.snapshot().say?.id as never) ? t.sebi.snapshot().say!.id : undefined;
  }
  assert.equal(roomAt(t.sebi.snapshot()), 'kitchen');
  assert.ok(Math.hypot(t.sebi.snapshot().x - landmarks.lecture.sebi.x, t.sebi.snapshot().z - landmarks.lecture.sebi.z) < .3);
  assert.ok(TEA.includes(said as never), 'a tea line');
});

test('in a hunt anyone he sees is caught (act 1 too); in the calm a player in the hall is not', () => {
  const t = setup();
  // Alex stands right in front of him in the hall.
  const here = inner(t.sebi);
  here.pose = { x: 6.5, z: 6.8, yaw: Math.PI / 2 };
  here.path = [];
  const alex = { character: 'alex', connected: true, x: 5.4, z: 6.8, yaw: 0 } as Player;
  t.w.players.push(alex);
  here.state = 'Investigate';
  t.step();
  assert.ok(t.sebi.snapshot().seen.includes('alex'));
  assert.notEqual(t.sebi.snapshot().state, 'EjectPlayer', 'calm: seen in the hall is fine');
  here.cycle = 'hunt';
  here.cycleLeft = 20 * HZ;
  here.state = 'Hunt';
  here.pose = { x: 6.5, z: 6.8, yaw: Math.PI / 2 };
  t.step();
  assert.equal(t.sebi.snapshot().state, 'EjectPlayer', 'hunt: seen = caught');
});

test('during the tea nobody is caught, even in front of him', () => {
  const t = setup();
  const here = inner(t.sebi);
  here.cycle = 'release';
  here.cycleLeft = 30 * HZ;
  here.state = 'Tea';
  here.path = [];
  here.pose = { ...landmarks.lecture.sebi };
  const front = { x: here.pose.x - Math.sin(here.pose.yaw) * 1, z: here.pose.z - Math.cos(here.pose.yaw) * 1 };
  t.w.players.push({ character: 'rada', connected: true, ...front, yaw: 0 } as Player);
  for (let i = 0; i < 5 * HZ; i++) t.step();
  assert.ok(t.sebi.snapshot().seen.includes('rada'));
  assert.equal(t.sebi.snapshot().state, 'Tea');
});

test('act 3 calm: he catches only whoever he walks into (≤ 1.6 m); in a hunt, anyone he sees', () => {
  const t = setup([], 3);
  const here = inner(t.sebi);
  here.cycleLeft = 60 * HZ;
  here.state = 'Hunt';
  (here as unknown as { pause: number }).pause = 10 * HZ;
  here.path = [];
  here.pose = { x: 6.0, z: 9.5, yaw: 0 };
  const alex = { character: 'alex', connected: true, x: 6.0, z: 7.5, yaw: 0 } as Player;
  t.w.players.push(alex);
  t.step();
  assert.ok(t.sebi.snapshot().seen.includes('alex'), 'seen at 2 m');
  assert.notEqual(t.sebi.snapshot().state, 'EjectPlayer', 'not caught at 2 m in the calm');
  alex.z = 8.3;
  here.pose = { x: 6.0, z: 9.5, yaw: 0 };
  here.state = 'Hunt';
  (here as unknown as { pause: number }).pause = 10 * HZ;
  t.step();
  assert.equal(t.sebi.snapshot().state, 'EjectPlayer', 'caught at 1.2 m');
});

test('a hunt heads for a room with a player in it, at hunting speed', () => {
  const t = setup([{ character: 'klax', connected: true, x: 4.7, z: 10.4, yaw: 0 } as Player]);
  inner(t.sebi).cycle = 'signs';
  inner(t.sebi).cycleLeft = 1;
  inner(t.sebi).state = 'Signs';
  t.step();
  assert.equal(t.phase(), 'hunt');
  assert.equal((t.sebi as unknown as { huntRoom: string }).huntRoom, 'gaming');
  const before = { ...inner(t.sebi).pose };
  for (let i = 0; i < HZ; i++) t.step();
  const moved = Math.hypot(inner(t.sebi).pose.x - before.x, inner(t.sebi).pose.z - before.z);
  assert.ok(moved > SEBI.walk * 1.05, `faster than his walk (${moved.toFixed(2)} m in 1 s)`);
});

test('alerts wait for the calm: a hunt is not broken off for the thermostat', () => {
  const t = setup();
  inner(t.sebi).cycle = 'hunt';
  inner(t.sebi).cycleLeft = 10 * HZ;
  inner(t.sebi).state = 'Hunt';
  t.round.temperature = 6;
  for (let i = 0; i < 5 * HZ; i++) { t.step(); assert.notEqual(t.sebi.snapshot().state, 'GoToThermostat'); }
  for (let i = 0; i < 60 * HZ && t.sebi.snapshot().state !== 'GoToThermostat'; i++) t.step();
  assert.equal(t.sebi.snapshot().state, 'GoToThermostat', 'after the tea he goes');
  assert.equal(t.phase(), 'calm');
});

test('the snapshot carries the phase and the seconds left', () => {
  const t = setup();
  const c = t.sebi.snapshot().cycle!;
  assert.equal(c.phase, 'calm');
  assert.ok(c.left >= LEVELS[HARD].calm[1][0] && c.left <= LEVELS[HARD].calm[1][1]);
});
