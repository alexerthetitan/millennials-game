// M-061: before 16 °C a catch starts with a slap: 16 ticks in which both stand still, then everything as before.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { ACTS, CATCH_SLAP, HABIT, HZ, ITEMS, type Act, type Character } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { GRAB } from '../shared/level/ear.ts';
import { useLayout } from '../shared/level/layout.ts';
import { CATCH_CLIP_TICKS, CATCH_HIT_TICKS, smacked } from '../shared/level/slap.ts';
import type { Intent, Player, Snapshot } from '../shared/protocol.ts';
import { world } from './places.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));

const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
type Inner = { cycle: string; cycleLeft: number; pose: Intent; state: string; path: unknown[]; pause: number; lectured: Map<string, number>; held?: unknown; sweep?: unknown };

/** Alex stands in the hall in front of him, he is hunting. `slap`: false is the game as it was. */
function setup({ act = 1 as Act, slap = true, sweep = false } = {}) {
  const round = new ThermalRound();
  Object.assign(round, { act });
  const sebi = new Sebi(0, { random: seeded(7) });
  sebi.slapless = !slap;
  const alex = { character: 'alex', connected: true, x: 6, z: 8.3, yaw: .4 } as Player;
  const w = world({ round, closed: [], dark: [], players: [alex] });
  const here = sebi as unknown as Inner;
  Object.assign(here, { cycle: 'hunt', cycleLeft: 25 * HZ, state: 'Hunt', path: [], pause: 10 * HZ, pose: { x: 6, z: 9.5, yaw: 0 } });
  if (sweep) Object.assign(here, { sweep: { over: false, checks: 0, going: 0 } });
  const step = () => {
    round.tick();
    sebi.tick(w);
    const at = sebi.captive();
    if (at) Object.assign(alex, { x: at.x, z: at.z });
    return sebi.snapshot();
  };
  /** Until he has them (or their sweater is on). */
  const caught = () => { for (let i = 0; i < 5 * HZ; i++) { const s = step(); if (sebi.takeCaught().length) return s; } throw new Error('no catch'); };
  return { round, sebi, alex, w, here, step, caught };
}

test('M-061: the first catch of an act: 16 ticks still, then the ear', () => {
  for (const act of [1, 2] as Act[]) {
    const t = setup({ act }), at = t.caught(), tick = t.round.elapsed, stood = { x: t.alex.x, z: t.alex.z };
    assert.deepEqual(at.slap, { victim: 'alex', tick });
    assert.equal(t.sebi.slapping, 'alex');
    assert.equal(t.sebi.frozen(), 'alex');
    for (let i = 1; i < CATCH_SLAP.ticks; i++) {
      const s = t.step();
      assert.deepEqual([s.x, s.z, s.state, s.moving], [at.x, at.z, 'EjectPlayer', false]);
      assert.deepEqual({ x: t.alex.x, z: t.alex.z }, stood);
      assert.equal(t.sebi.captive()!.yaw, .4, 'their own eyes');
      assert.ok(!t.sebi.hit('alex'), 'no rolling pin yet');
    }
    t.step();
    assert.equal(t.sebi.slapping, undefined);
    assert.equal(t.sebi.captive()!.yaw, undefined);
    assert.ok(t.sebi.snapshot().slap, 'the clips still run');
    while (t.round.elapsed < tick + CATCH_CLIP_TICKS) t.step();
    assert.equal(t.sebi.snapshot().slap, undefined);
    assert.ok(t.sebi.hit('alex'), 'now it works');
  }
  assert.equal(CATCH_SLAP.ticks, 16);
});

test('M-061, M-140: after the slap he pulls at the ear, then it is the same walk to the same lecture', () => {
  const run = (slap: boolean) => {
    const t = setup({ slap });
    t.caught();
    let ticks = 0, far = 0, was = { ...t.here.pose };
    for (; ticks < 20 * HZ && !t.sebi.lecture; ticks++) { t.step(); const { x, z } = t.here.pose; far = Math.max(far, Math.hypot(x - was.x, z - was.z)); was = { ...t.here.pose }; }
    assert.ok(t.sebi.lecture);
    return { ticks, far, at: [t.here.pose.x, t.here.pose.z, t.alex.x, t.alex.z] };
  };
  const before = run(false), after = run(true), more = after.ticks - before.ticks - CATCH_SLAP.ticks;
  assert.deepEqual(after.at, before.at);
  assert.ok(after.far < .2, 'never a jump');
  // (He may have stepped a little further from the kitchen, or nearer.)
  assert.ok(more > GRAB.reach + GRAB.stand - 20 && more < GRAB.reach + GRAB.stand + 25, `${more} ticks more`);
});

test('M-061: the second catch of an act: the slap, then the sweater', () => {
  const t = setup();
  t.here.lectured.set('alex', 1);
  t.caught();
  assert.equal(t.sebi.captive()!.keeps, true);
  for (let i = 1; i < CATCH_SLAP.ticks; i++) { t.step(); assert.equal(t.sebi.takeSweatered(), null); assert.notEqual(t.sebi.snapshot().say?.id, 'S1'); }
  t.step();
  assert.equal(t.sebi.takeSweatered(), 'alex');
  assert.equal(t.sebi.snapshot().say?.id, 'S1');
  assert.equal(t.sebi.frozen(), undefined);
  assert.equal(t.sebi.sweaters, 1);
});

test('M-061: no slap when they came to talk, on the floors, from 16 °C on, or with a file missing', () => {
  const talk = setup();
  Object.assign(talk.here, { cycle: 'calm', state: 'Routine' });
  Object.assign(talk.alex, { x: 6, z: 9 });
  assert.ok(talk.sebi.talk(talk.alex));
  assert.equal(talk.sebi.slapping, undefined);
  assert.equal(talk.step().slap, undefined);
  const missing = setup({ slap: false });
  assert.equal(missing.caught().slap, undefined);
  const sweep = setup({ sweep: true });
  assert.equal(sweep.caught().slap, undefined);
  // From 16 °C on he attacks another way (M-067), and never with a smack.
  const horror = setup({ act: 3 }), before = horror.step(), at = horror.caught();
  assert.ok(at.slap?.strike);
  assert.equal(smacked({ tick: 0, sebi: before } as unknown as Snapshot, { tick: at.slap!.tick + CATCH_HIT_TICKS + 2, sebi: at } as unknown as Snapshot), undefined);
});

test('M-061: found in a hiding spot he says it after the slap, and after them; a pause stops the clock', () => {
  const t = setup();
  const inner = t.sebi as unknown as { startChase(p: Player): void; catch(p: Player, w: unknown, line?: string): void };
  t.step();
  inner.startChase(t.alex);
  inner.catch(t.alex, t.w, 'L16');
  // The round stands still: so do they.
  for (let i = 0; i < 100; i++) t.sebi.tick(t.w);
  assert.equal(t.sebi.slapping, 'alex');
  for (let i = 1; i < CATCH_SLAP.ticks + GRAB.reach + GRAB.says; i++) assert.notEqual(t.step().say?.id, 'L16');
  assert.equal(t.step().say?.id, 'L16');
});

test('M-061: 16 °C during the slap: it is finished, then he stares, as with anybody at his ear', () => {
  const t = setup();
  t.caught();
  t.step(); t.step();
  t.round.tick();
  Object.assign(t.round, { act: 3 });
  const flip = t.round.elapsed;
  t.sebi.flip(undefined, []);
  t.sebi.tick(t.w);
  assert.equal(t.sebi.slapping, 'alex');
  assert.equal(t.sebi.snapshot().cycle?.phase, 'calm', 'the TV still shows him');
  while (t.sebi.slapping) t.step();
  assert.equal(t.sebi.snapshot().state, 'Stare');
  assert.equal(t.sebi.frozen(), undefined);
  while (t.sebi.snapshot().state === 'Stare') t.step();
  assert.equal(t.round.elapsed - flip, ACTS.stareTicks, 'the stare ends when it always did');
});

type Session = { character: Character; pose: Intent; socket: string | null; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: { elapsed: number }; sebi: Inner & { slapping?: string }; tick(): void };
function flat(who: Character[] = ['alex', 'rada']) {
  const random = Math.random;
  Math.random = seeded(5);
  const room = new Room('CATCH');
  who.forEach((c, i) => { room.join('p' + i, 'CATCH'); room.pick('p' + i, c); });
  room.start();
  Math.random = random;
  const inside = room as unknown as Inside, session = (c: Character) => [...inside.sessions.values()].find((s) => s.character === c)!;
  session('alex').pose = { x: 6, z: 8.7, yaw: .4 };
  Object.assign(inside.sebi, { cycle: 'hunt', cycleLeft: 25 * HZ, state: 'Hunt', path: [], pause: 10 * HZ, pose: { x: 6, z: 9.5, yaw: 0 } });
  const until = (done: () => boolean) => { for (let i = 0; i < 20 * HZ; i++) { if (done()) return; room.tick(); } throw new Error('never'); };
  const alex = () => room.snapshot().players.find((p) => p.character === 'alex')!;
  return { room, inside, session, until, alex };
}

test('M-061: in the room: held at once, what they carry falls, the ear, its sound and the notice come after', () => {
  const t = flat();
  t.session('alex').carrying = 'clothes';
  t.until(() => !!t.alex().held);
  assert.equal(t.alex().held, 'slap');
  assert.equal(t.alex().carrying, undefined);
  assert.equal(t.alex().yaw, .4);
  const seen = [t.room.snapshot()], first = seen[0].sebi!.slap!.tick;
  for (let i = 0; i < CATCH_SLAP.ticks + GRAB.reach + 4; i++) { t.room.tick(); seen.push(t.room.snapshot()); }
  const heard = (me?: Character) => seen.slice(1).flatMap((now, i) => cues(seen[i], now, me).filter((c) => c.name === 'slap' || c.name === 'earGrab').map((c) => [c.name, now.tick - first, c.volume] as const));
  assert.deepEqual(heard('alex').map(([name, at]) => [name, at]), [['slap', CATCH_HIT_TICKS + 2], ['earGrab', CATCH_SLAP.ticks + GRAB.reach]]);
  assert.equal(heard('alex')[0][2], 1);
  assert.deepEqual(heard().map(([name]) => name), ['slap', 'earGrab']);
  assert.deepEqual(seen.slice(1).map((now, i) => smacked(seen[i], now)).filter(Boolean), ['alex']);
  assert.equal(seen.at(-1)!.players.find((p) => p.character === 'alex')!.held, 'ear');
});

test('M-061: the sweater still takes nothing from their hands', () => {
  const t = flat();
  t.inside.sebi.lectured.set('alex', 1);
  t.session('alex').carrying = 'clothes';
  t.until(() => t.alex().held === 'slap');
  t.until(() => !t.alex().held);
  assert.equal(t.alex().carrying, 'clothes');
  assert.ok(t.alex().sweater);
  assert.ok(HABIT.capSweaterTicks && ITEMS.hitTicks);
});

test('M-061: a phone that drops in it is led off like any other; a friend\'s slap gives way', () => {
  const t = flat();
  t.until(() => t.alex().held === 'slap');
  t.room.disconnect('p0');
  t.until(() => t.alex().held === 'ear');
  t.until(() => t.alex().held === 'lecture');
  const f = flat();
  (f.inside as unknown as { slaps: Snapshot['slaps'] }).slaps = [{ by: 'rada', to: 'alex', side: 'back', tick: 0 }];
  f.session('rada').pose = { x: 6, z: 8, yaw: Math.PI };
  f.until(() => f.alex().held === 'slap');
  assert.equal(f.room.snapshot().slaps, undefined);
  assert.equal(f.alex().slapSafe, undefined);
});

test('M-061: the round ends in it: nobody is held, no slap goes on', () => {
  const t = flat();
  t.until(() => t.alex().held === 'slap');
  Object.assign(t.inside.round, { phase: 'won' });
  t.room.tick();
  const s = t.room.snapshot();
  assert.equal(s.phase, 'won');
  assert.equal(s.sebi?.slap, undefined);
  assert.ok(s.players.every((p) => !p.held));
});
