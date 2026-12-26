// M-067: his attack from 16 °C on (a scratch, or the arm pull where there is floor for it), and his fall on the oil.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { grabbed } from '../client/blood.ts';
import { HZ, ITEMS, SLIP_FAR, STRIKE, STRIKE_OUT, TICK_MS, type Act } from '../shared/constants.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, freeAlong } from '../shared/level/motion.ts';
import { createCatching } from '../shared/players/catching.ts';
import type { SlapClip } from '../shared/players/slaps.ts';
import type { Intent, Player, SebiSnapshot, Snapshot, Strike } from '../shared/protocol.ts';
import { world } from './places.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;

function setup({ act = 3 as Act, strikes = true, seed = 7, from = { x: 6, z: 9.5 }, alexAt = { x: 6, z: 8.3 }, chance = false } = {}) {
  const round = new ThermalRound();
  Object.assign(round, { act });
  const sebi = new Sebi(0, { random: seeded(seed) });
  sebi.slapless = !strikes;
  const alex = { character: 'alex', connected: true, ...alexAt, yaw: .4 } as Player;
  const w = { ...world({ round, closed: [], dark: [], players: [alex] }), chance };
  Object.assign(sebi, { cycle: 'hunt', cycleLeft: 25 * HZ, state: 'Hunt', path: [], pause: 10 * HZ, pose: { ...from, yaw: Math.atan2(-(alexAt.x - from.x), -(alexAt.z - from.z)) } });
  const step = () => {
    round.tick();
    sebi.tick(w);
    const at = sebi.captive();
    if (at) Object.assign(alex, { x: at.x, z: at.z });
    return sebi.snapshot();
  };
  const caught = () => { for (let i = 0; i < 5 * HZ; i++) { const s = step(); if (sebi.takeCaught().length) return s; } throw new Error('no catch'); };
  return { round, sebi, alex, step, caught };
}

test('M-067: from 16 °C on both stand still for his attack, then it is the same walk', () => {
  const run = (strikes: boolean) => {
    const t = setup({ strikes }), log: string[] = [], first = t.caught();
    if (strikes) {
      assert.ok(first.slap?.strike);
      const at = [t.sebi.snapshot().x, t.sebi.snapshot().z, t.alex.x, t.alex.z];
      for (let i = 1; i < STRIKE.ticks; i++) { const s = t.step(); assert.equal(t.sebi.slapping, 'alex'); assert.deepEqual([s.x, s.z, t.alex.x, t.alex.z], at); }
      t.step();
      assert.equal(t.sebi.slapping, undefined);
      assert.equal(t.sebi.frozen(), 'alex');
    } else assert.equal(first.slap, undefined);
    for (let i = 0; i < 6 * HZ; i++) { log.push([t.sebi.snapshot().x, t.sebi.snapshot().z, t.alex.x, t.alex.z].map((v) => v.toFixed(5)).join()); t.step(); }
    if (strikes) assert.equal(t.sebi.snapshot().slap, undefined);
    return log;
  };
  assert.deepEqual(run(true), run(false));
});

test('M-067: the pull only on free floor and the way he leads them; otherwise he scratches', () => {
  const kinds = new Set<string>();
  for (let seed = 1; seed < 40; seed++) for (const flip of [1, -1]) {
    const t = setup({ seed: seed * 7919, from: { x: 6, z: 9 + .7 * flip }, alexAt: { x: 6, z: 9 - .5 * flip } }), strike = t.caught().slap!.strike!;
    kinds.add(strike.kind);
    if (strike.kind !== 'pull') continue;
    assert.equal(freeAlong(strike, strike.yaw, STRIKE.free, []), STRIKE.free);
    const s = t.sebi.snapshot(), away = Math.atan2(-(s.x - t.alex.x), -(s.z - t.alex.z)), off = Math.atan2(Math.sin(strike.yaw - away), Math.cos(strike.yaw - away));
    assert.ok(Math.abs(off) <= STRIKE.turn + 1e-9);
  }
  assert.deepEqual([...kinds].sort(), ['pull', 'scratch']);
});

test('M-067: once Baia 2 has been used they are scratched, and is a ghost after it; a scare instead ends it at once', () => {
  const t = setup();
  t.sebi.lockup.used = true;
  assert.equal(t.caught().slap!.strike!.kind, 'scratch');
  assert.equal(t.sebi.dooming, 'alex');
  assert.deepEqual(t.sebi.takeReleased(), []);
  for (let i = 0; i < STRIKE.ticks; i++) t.step();
  assert.equal(t.sebi.takeReleased()[0]?.outcome, 'ghost');
  assert.equal(t.sebi.frozen(), undefined);
  const scare = setup();
  scare.caught();
  scare.sebi.spareStrike();
  // In the same tick: the blood on their glass goes away when a snapshot says he does not hold them.
  assert.equal(scare.sebi.snapshot().slap, undefined);
  assert.equal(scare.sebi.slapping, undefined);
  assert.equal(scare.sebi.frozen(), 'alex');
});

test('M-067: the blood comes with the ear, or with the ghost after his attack, once', () => {
  const at = (tick: number, player: Partial<Player>, strike?: Strike) => ({ tick, act: 3, phase: 'playing', players: [{ character: 'alex', ...player }],
    sebi: { slap: strike && { victim: 'alex', tick: 0, strike } } }) as unknown as Snapshot, scratch = { kind: 'scratch' } as const;
  assert.equal(grabbed(at(1, {}), at(2, { held: 'slap' }, scratch), 'alex').caught, false);
  assert.equal(grabbed(at(21, { held: 'slap' }, scratch), at(22, { held: 'ear' }, scratch), 'alex').caught, true);
  assert.equal(grabbed(at(21, { held: 'slap' }, scratch), at(22, { ghost: true }, scratch), 'alex').caught, true);
  // M-033 B holds the ghost back behind his face as `held: 'slap'`: that catch had its blood.
  assert.equal(grabbed(at(21, { held: 'slap' }), at(22, { ghost: true }), 'alex').caught, false);
});

test('M-067: he falls where there is floor, never through a wall, and is up when he goes on', () => {
  for (const from of [{ x: 6, z: 9.5 }, { x: 6, z: 8.3 }, { x: 8.6, z: 2.9 }]) for (let i = 0; i < 8; i++) {
    const t = setup({ act: 1, from, alexAt: { x: 1, z: 1 } });
    Object.assign(t.sebi, { state: 'Routine', cycle: 'calm', pose: { ...from, yaw: i * Math.PI / 4 } });
    t.step();
    assert.ok(t.sebi.stun(ITEMS.slipTicks, 'slip'));
    const slip = t.sebi.snapshot().slip!;
    assert.ok(slip.far >= 0 && slip.far <= SLIP_FAR);
    let s: SebiSnapshot = t.sebi.snapshot();
    for (let k = 0; k < ITEMS.slipTicks; k++) { s = t.step(); assert.ok(!blocked(s, []), JSON.stringify(s)); }
    assert.ok(Math.abs(Math.hypot(s.x - slip.x, s.z - slip.z) - slip.far) < .02);
    for (let k = 0; k <= STRIKE_OUT; k++) s = t.step();
    assert.equal(s.slip, undefined);
  }
});

test('M-067: up again he goes on from where he is, not back to where he fell', () => {
  const t = setup({ act: 1, from: { x: 6, z: 10 }, alexAt: { x: 1, z: 1 } });
  Object.assign(t.sebi, { state: 'Routine', cycle: 'calm', pose: { x: 6, z: 10, yaw: 0 }, path: Array.from({ length: 30 }, (_, i) => ({ x: 6, z: 9.9 - i * .1 })) });
  assert.ok(t.sebi.stun(ITEMS.slipTicks, 'slip'));
  const { far, yaw } = t.sebi.snapshot().slip!;
  assert.ok(far > .5 && Math.abs(yaw) < 1e-6, `${far} ${yaw}`);
  let z = 10;
  for (let i = 0; i < ITEMS.slipTicks + HZ; i++) { const s = t.step(); assert.ok(s.z <= z + 1e-6, `tick ${i}: ${z} to ${s.z}`); z = s.z; }
  assert.ok(z < 10 - far - .3, String(z));
});

test('M-067: on the screens: both clips on one place, no jump into it or out of it', () => {
  const clip: SlapClip = [], run = createCatching(() => clip), strike: Strike = { kind: 'pull', x: 5, z: 5, yaw: 1 };
  const victim = { x: 5.2, z: 5.6, yaw: 0 }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  let before = [0, 0, 0, 0], shown = 0;
  for (let ms = 0; ms < 1600; ms += 16) {
    const tick = Math.floor(ms / TICK_MS), sebi: Intent = { x: 5, z: 4.9, yaw: .5 };
    const snap = { tick, phase: 'playing', closed: [], sebi: { ...sebi, ...(tick < STRIKE.ticks + STRIKE_OUT ? { slap: { victim: 'alex', tick: 0, strike } } : {}) } } as unknown as Snapshot;
    const it = run(snap, ms, () => victim), now = it ? [it.sebi.x, it.sebi.z, it.caught!.x, it.caught!.z] : [0, 0, 0, 0];
    now.forEach((v, i) => assert.ok(Math.abs(v - before[i]) < .08, `${ms} ms`));
    before = now;
    if (!it) continue;
    shown++;
    assert.ok(it.sebi.t >= .6 && it.sebi.t <= 1.7 && it.sebi.t === it.caught!.t);
    if (ms > 320 && ms < 1090) {
      assert.ok(Math.hypot(sebi.x + it.sebi.x - 5, sebi.z + it.sebi.z - 5) < 1e-6 && Math.hypot(victim.x + it.caught!.x - 5, victim.z + it.caught!.z - 5) < 1e-6);
      assert.ok(Math.abs(wrap(sebi.yaw + it.sebi.turn - 1)) < 1e-6 && Math.abs(wrap(victim.yaw + it.caught!.turn - 1)) < 1e-6);
    }
  }
  assert.ok(shown > 70);
});
