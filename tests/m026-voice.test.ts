import assert from 'node:assert/strict';
import test from 'node:test';
import { Pool, Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HZ, TALK } from '../shared/constants.ts';
import type { Player } from '../shared/protocol.ts';
import { world } from './places.ts';
import { hideSpots, spotRoom } from '../shared/level/motion.ts';

// M-026 step 8: the talk budget and the pools (voice note, anti-repetition rules).
type Kind = 'talk' | 'news' | 'urgent';
type Say = (id: string, now: number, gap?: number, kind?: Kind, soft?: boolean) => boolean;
const say = (sebi: Sebi) => (sebi as unknown as { say: Say }).say.bind(sebi);
const act = (sebi: Sebi, n: 1 | 2 | 3) => Object.assign(sebi as unknown as { act: number }, { act: n });

test('one line per 20 s; urgent lines are exempt and do not use the budget up', () => {
  const sebi = new Sebi(0);
  const s = say(sebi);
  assert.equal(s('R1', 0), true);
  assert.equal(s('L01', 10 * HZ), false, '10 s later: no');
  assert.equal(s('L16', 10 * HZ, 0, 'urgent'), true, 'a catch line: yes, over anything');
  assert.equal(s('L01', 21 * HZ), true, '21 s after the last talk line, the catch in between does not count');
});

test('news lines skip the budget but wait for his sentence and keep the 4-minute rule', () => {
  const sebi = new Sebi(0);
  const s = say(sebi);
  assert.equal(s('R1', 0), true);
  assert.equal(s('T1', 1 * HZ, 0, 'news'), false, 'mid-sentence: no');
  assert.equal(s('T1', 5 * HZ, 0, 'news'), true, 'after the sentence, inside the budget: yes');
  assert.equal(s('L01', 12 * HZ), false, 'news does not reset the budget, R1 still does');
  assert.equal(s('L01', 21 * HZ), true);
  assert.equal(s('T1', 100 * HZ, 0, 'news'), false, 'the same news line within 4 min: no');
});

test('an urgent pool keeps the 4-minute rule (another wording, or nothing)', () => {
  const sebi = new Sebi(0, { random: () => .5 });
  const inner = sebi as unknown as { sayFrom: (pool: Pool, now: number, kind: Kind) => boolean; snapshot: () => { say?: { id: string } } };
  const pool = new Pool(['C1', 'C2'], () => .5, true);
  const said: string[] = [];
  for (const t of [0, 10, 20]) if (inner.sayFrom.call(sebi, pool, t * HZ, 'urgent')) said.push(sebi.snapshot().say!.id);
  assert.deepEqual(said, ['C1', 'C2'], 'the third catch inside 4 min has no fresh line: he says nothing');
});

test('the horror act: half the budget (40 s)', () => {
  const sebi = new Sebi(0);
  act(sebi, 3);
  const s = say(sebi);
  assert.equal(s('X2', 0), true);
  assert.equal(s('X3', 30 * HZ), false);
  assert.equal(s('X3', 41 * HZ), true);
});

test('the same line never twice in 4 minutes', () => {
  const sebi = new Sebi(0);
  const s = say(sebi);
  assert.equal(s('D1', 0), true);
  assert.equal(s('D1', 60 * HZ), false);
  assert.equal(s('D2', 60 * HZ), true);
  assert.equal(s('D1', 200 * HZ), false);
  assert.equal(s('D1', TALK.repeatTicks + 1), true);
});

test('a pool: every line once before any repeats, never the same twice running', () => {
  let seed = 3;
  const pool = new Pool(['H1', 'H2', 'H3', 'H4'], () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
  const draws = Array.from({ length: 40 }, () => pool.draw());
  for (let round = 0; round < 10; round++) assert.equal(new Set(draws.slice(round * 4, round * 4 + 4)).size, 4);
  for (let i = 1; i < draws.length; i++) assert.notEqual(draws[i], draws[i - 1]);
  // Escalation (manifest escalation_order): the first pass in order, then random without repeats.
  const ordered = new Pool(['R5', 'R1', 'R3'], Math.random, true);
  assert.deepEqual([1, 2, 3].map(() => ordered.draw()), ['R5', 'R1', 'R3']);
  const after = [1, 2, 3].map(() => ordered.draw());
  assert.equal(new Set(after).size, 3);
  assert.notEqual(after[0], 'R3');
  // A line the 4-minute rule holds back is not used up: the escalation waits for it.
  const held = new Pool(['P2', 'P1', 'P3'], Math.random, true);
  assert.equal(held.draw(() => false), undefined);
  assert.equal(held.draw(), 'P2');
});

test('his name line once per player per act; after that a chase line', () => {
  const round = new ThermalRound();
  Object.assign(round, { act: 3 });
  const sebi = new Sebi(0);
  const alex = { character: 'alex', connected: true, x: 6.0, z: 8.3, yaw: 0 } as Player;
  const w = world({ round, closed: [], dark: [], players: [alex] });
  const inner = sebi as unknown as Record<string, unknown>;
  const said: string[] = [];
  for (let n = 0; n < 3; n++) {
    Object.assign(inner, { cycle: 'hunt', cycleLeft: 1e6, state: 'Hunt', path: [], pause: 1e6, pose: { x: 6.0, z: 9.5, yaw: 0 }, target: null });
    (inner.spared as Map<string, number>).clear();
    round.tick();
    sebi.tick(w);
    said.push(sebi.snapshot().say!.id);
  }
  assert.equal(said[0], 'L17_alex');
  assert.ok(said.slice(1).every((id) => /^(C\d|N[456])$/.test(id)), said.join());
});

test('idle muttering only with nobody near, at most one per 45 s', () => {
  const round = new ThermalRound();
  const sebi = new Sebi(0);
  (sebi as unknown as { cycleLeft: number }).cycleLeft = 1e6;
  const far = { character: 'rada', connected: true, x: 11, z: 2.5, yaw: 0 } as Player;
  const w = world({ round, closed: [], dark: [], players: [far] });
  const idle: number[] = [];
  let lastN = 0;
  for (let i = 0; i < 300 * HZ; i++) {
    round.tick();
    sebi.tick(w);
    const line = sebi.snapshot().say;
    if (line && line.n !== lastN) {
      lastN = line.n;
      if (/^(D[123]|N19|N20)$/.test(line.id)) {
        idle.push(round.elapsed);
        // Nobody within 6 m of him when he mutters, nor in his view.
        const s = sebi.snapshot();
        assert.ok(Math.hypot(s.x - far.x, s.z - far.z) >= TALK.idleRange && !s.seen.includes('rada'), `muttered next to Rada at ${round.elapsed / HZ} s`);
      }
    }
  }
  assert.ok(idle.length >= 2, `muttered ${idle.length} times in 5 min`);
  for (let i = 1; i < idle.length; i++) assert.ok(idle[i] - idle[i - 1] >= TALK.idleTicks);
});

test('the horror act hunt warning is soft', () => {
  const round = new ThermalRound();
  Object.assign(round, { act: 3 });
  const sebi = new Sebi(0);
  const w = world({ round, closed: [], dark: [], players: [] });
  // M-029: both ceiling moments already used, so this calm ends with the signs.
  Object.assign(sebi as unknown as Record<string, unknown>, { cycleLeft: 1, state: 'Investigate', path: [], ceilings: 2 });
  for (let i = 0; i < 5 && sebi.snapshot().cycle?.phase !== 'signs'; i++) { round.tick(); sebi.tick(w); }
  assert.equal(sebi.snapshot().cycle?.phase, 'signs');
  assert.match(sebi.snapshot().say!.id, /^H[1-4]$/);
  assert.equal(sebi.snapshot().say!.soft, true);
});

test('act 3: at a spot someone hides in he whispers X4 instead of L20; an empty spot gets L20', () => {
  const spot = hideSpots.find((h) => !h.id.startsWith('red') && spotRoom.get(h.id) === 'living') ?? hideSpots.find((h) => !h.id.startsWith('red'))!;
  const said = (hidden: boolean) => {
    const round = new ThermalRound();
    Object.assign(round, { act: 3 });
    const sebi = new Sebi(0);
    const alex = { character: 'alex', connected: true, x: 0, z: 0, yaw: 0 } as Player;
    const w = world({ round, closed: [], dark: [], players: [alex], hiding: () => hidden ? spot.id : undefined, found: () => [] });
    Object.assign(sebi as unknown as Record<string, unknown>, { act: 3, check: { spot: spot.id, ticks: 0, queue: [] } });
    (sebi as unknown as { checking: (w: unknown) => void }).checking(w);
    return sebi.snapshot().say?.id;
  };
  assert.equal(said(true), 'X4');
  assert.equal(said(false), 'L20');
});

test('the tea line waits for the budget instead of being lost', () => {
  const round = new ThermalRound();
  const sebi = new Sebi(0, { random: () => .3 });
  const w = world({ round, closed: [], dark: [], players: [] });
  const inner = sebi as unknown as Record<string, unknown> & { say: Say };
  // A talk line just now: the budget is used up for 20 s.
  inner.say.call(sebi, 'L11', 0);
  Object.assign(inner, { cycle: 'release', cycleLeft: 1e6, state: 'Tea', path: [], quietUntil: 0 });
  const ids: string[] = [];
  for (let i = 0; i < 30 * HZ; i++) { round.tick(); sebi.tick(w); const id = sebi.snapshot().say?.id; if (id && !ids.includes(id)) ids.push(id); }
  assert.ok(ids.some((id) => /^E[12]$/.test(id)), ids.join());
});
