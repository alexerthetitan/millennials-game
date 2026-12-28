// M-089: the difficulty sets Sebi and the heat before 16 °C; from 16 °C on every level is the same.
import assert from 'node:assert/strict';
import test from 'node:test';
import { noErrands } from './places.ts';
import { Room } from '../server/room.ts';
import type { Sebi } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, CHARACTERS, CHASE_SPAN, BARE, HABIT, HEAT, HZ, LECTURE, LEVELS, PACE, SEBI, type Character, type Level } from '../shared/constants.ts';
import { itemsFor } from '../shared/level/items.ts';
import { landmarks } from '../shared/level/apartment.ts';

// M-123: one game: the first level until 10 °C, the second until 16 °C. BARE is only for tests.
const EASY = LEVELS[1], MEDIUM = LEVELS[2], HARD = BARE[1], ALL = [EASY, MEDIUM, HARD];
type Inner = Pick<Sebi, 'keen' | 'prank' | 'talk' | 'flip'> & { outings: number[]; spared: Map<string, number>; pose: { x: number; z: number; yaw: number }; path: unknown[]; lureAt: { radiator?: number } };
type Inside = { sebi: Inner; round: ThermalRound; items: { things: { kind: string; in?: string; place?: string }[] };
  sessions: Map<string, { character: Character; pose: { x: number; z: number; yaw: number }; sweaterUntil?: number }>;
  fix(lure: unknown): void; dress(player: unknown, ticks: number): void };
function start(level: Level, players = 2) {
  const room = new Room('LVL', () => 0, { levels: { 1: level, 2: level } });
  for (let i = 0; i < players; i++) { room.join('s' + i, 'LVL'); room.pick('s' + i, CHARACTERS[i]); }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  return { room, inside, sebi: inside.sebi, seat: (i: number) => [...inside.sessions.values()][i] };
}
/** `who` a step in front of him, in his sight. */
function inSight(t: ReturnType<typeof start>, i = 0) {
  const { x, z, yaw } = t.room.snapshot().sebi!;
  t.seat(i).pose = { x: x - Math.sin(yaw) * .9, z: z - Math.cos(yaw) * .9, yaw };
  t.room.tick();
  return t.room.snapshot().players.find((p) => p.character === CHARACTERS[i])!;
}
const set = (sebi: Inside['sebi'], values: Record<string, unknown>) => Object.assign(sebi, values);

test('harder from level to level, and nothing of it from 16 °C on', () => {
  const [easy, medium, hard] = ALL;
  assert.ok(easy.chases < medium.chases && medium.chases < hard.chases);
  assert.ok(easy.chases <= 3, 'Xer: at most 3 times in 10 level');
  assert.ok(easy.calm[0] > BARE[1].calm[0] && medium.calm[0] > BARE[2].calm[0]);
  for (let i = 0; i < 4; i++) assert.ok(easy.pace[i] < medium.pace[i] && medium.pace[i] < hard.pace[i]);
  for (const level of [easy, medium, hard]) {
    assert.deepEqual(level.votes.slice(0, 2), [0, 0], 'no vote with two');
    assert.deepEqual(level.alerts.filter((at) => at >= ACTS.horror), SEBI.alerts.filter((at) => at >= ACTS.horror));
  }
  for (const level of ALL) {
    const { round } = start(level, 3).inside;
    assert.equal(round.degreeTicks, level.pace[2] * HZ);
    round.temperature = ACTS.horror;
    round.tick();
    assert.equal(round.act, 3);
    assert.equal(round.degreeTicks, PACE[2] * HZ, 'the horror heats as it always did');
  }
});

test('Ușor: nobody is caught in the quiet start; never more than three outings in ten level, then again', () => {
  const t = start(EASY), level = EASY;
  t.room.tick();
  assert.equal(t.sebi.keen, false);
  set(t.sebi, { lastTick: level.quietTicks });
  assert.equal(t.sebi.keen, true);
  const at = level.quietTicks;
  set(t.sebi, { outings: [at, at + 1, at + 2], lastTick: at + 100 });
  assert.equal(t.sebi.keen, false, 'enough of them');
  set(t.sebi, { lastTick: at + CHASE_SPAN });
  assert.equal(t.sebi.keen, true);
});

test('seen using something: a word on Ușor, the ear on Mediu and Greu', () => {
  for (const level of ALL) {
    const t = start(level);
    t.inside.round.elapsed = 200 * HZ;
    // In the hall: his own room is another matter.
    set(t.sebi, { pose: { ...landmarks.patrol.hall, yaw: 0 }, path: [], arrived: true, habitDone: true, remaining: 1e4 });
    t.room.tick();
    const me = inSight(t);
    assert.ok(t.room.snapshot().sebi!.seen.includes(me.character), 'in his sight');
    assert.equal(t.sebi.prank(me), level !== EASY);
    assert.equal(t.room.snapshot().sebi!.target, level === EASY ? null : me.character);
  }
});

test('asked for a lecture: once per player in four level; it is no outing of his', () => {
  const t = start(EASY);
  t.room.tick();
  const { x, z } = t.room.snapshot().sebi!;
  const alex = { ...t.room.snapshot().players[0], x: x + .5, z }, rada = { ...t.room.snapshot().players[1], x: x + .5, z };
  assert.equal(t.sebi.talk(alex), true, 'in the quiet start too');
  assert.deepEqual(t.sebi.outings, []);
  set(t.sebi, { state: 'Routine', target: null, holding: false });
  assert.equal(t.sebi.talk(alex), false);
  assert.equal(t.room.snapshot().players[0].talkRest, true, 'the phone does not offer it');
  assert.equal(t.room.snapshot().players[1].talkRest, undefined);
  assert.equal(t.sebi.talk(rada), true, 'somebody else may');
  set(t.sebi, { state: 'Routine', target: null, holding: false, lastTick: LECTURE.askTicks + 5 });
  assert.equal(t.sebi.talk(alex), true);
});

test('polls: none on Ușor, one a round on Mediu, three on Greu, none for two players', () => {
  for (const [level, most] of [[EASY, 0], [MEDIUM, 1], [HARD, 3]] as const) for (const players of [2, 3]) {
    const t = start(level, players);
    let polls = 0, last = 0;
    for (let n = 0; n < 5; n++) {
      t.inside.fix({ kind: 'radiator', id: 'living', x: 0, z: 0, since: 0 });
      const vote = t.room.snapshot().vote;
      if (vote && vote.id !== last) { polls++; last = vote.id; }
      (t.inside as unknown as { ballot: { drop(): void } }).ballot.drop();
    }
    assert.equal(polls, players > 2 ? most : 0, `${level.chases} chases, ${players} players`);
  }
});

test('the sweater slows nobody on Ușor, everyone once on Mediu', () => {
  for (const [level, most] of [[EASY, 0], [MEDIUM, 1], [HARD, 3]] as const) {
    const t = start(level), seat = t.seat(0);
    let times = 0;
    for (let n = 0; n < 3; n++) { seat.sweaterUntil = undefined; t.inside.dress(seat, HABIT.sweaterTicks); if (seat.sweaterUntil) times++; }
    assert.equal(times, most);
  }
});

test('16 °C ends the peace of the easier levels', () => {
  const t = start(EASY);
  t.room.tick();
  t.sebi.spared.set('alex', 60 * HZ);
  t.sebi.flip([{ ...landmarks.patrol.hall }]);
  assert.ok(t.sebi.spared.get('alex')! <= 1 + HABIT.capSweaterTicks);
});

test('M-110: 20 things for four players, five a bag, each round in other places', () => {
  const were = new Set<string>();
  for (const players of [1, 2, 3, 4]) for (let round = 0; round < 40; round++) {
    const counts = itemsFor(players), { things } = start(HARD, players).inside.items, at = things.map((thing) => thing.in ?? thing.place);
    assert.equal(things.length, [6, 10, 15, 20][players - 1]);
    for (const [kind, n] of Object.entries(counts)) {
      const places = things.filter((thing) => thing.kind === kind).map((thing) => thing.in ?? thing.place);
      assert.equal(places.length, n, kind);
      assert.equal(new Set(places).size, n, kind + ': each in a place of its own');
    }
    for (const place of at) assert.ok(at.filter((it) => it === place).length < 3, place);
    were.add(String(things.find((thing) => thing.kind === 'cheie')!.in));
  }
  assert.ok(were.size > 8);
});

test('in play: they stand in front of him all the time, and he still keeps to the level', () => {
  for (const level of ALL) {
    const t = start(level), outings: number[] = [];
    let before = '';
    for (let tick = 1; tick <= 12 * 60 * HZ; tick++) {
      if (tick % HZ === 0) for (const i of [0, 1]) {
        const he = t.room.snapshot().sebi!, held = t.room.snapshot().players[i].held;
        if (!held) t.seat(i).pose = { x: he.x - Math.sin(he.yaw) * .9, z: he.z - Math.cos(he.yaw) * .9, yaw: he.yaw };
      }
      t.room.tick();
      const { state } = t.room.snapshot().sebi!;
      if (state === 'EjectPlayer' && before !== state) outings.push(tick);
      before = state;
    }
    assert.ok(outings.length >= 2, `${level.chases}: he does come (${outings.length})`);
    assert.ok(outings[0] >= level.quietTicks);
    for (const at of outings) assert.ok(outings.filter((other) => other >= at && other < at + CHASE_SPAN).length <= level.chases, `${level.chases}: ${outings}`);
  }
});

test('from 16 °C on he can be asked again at once, and radiators pull him as soon as they did', () => {
  const t = start(EASY);
  t.room.tick();
  const { x, z } = t.room.snapshot().sebi!;
  assert.equal(t.sebi.talk({ ...t.room.snapshot().players[0], x: x + .5, z }), true);
  t.sebi.lureAt.radiator = 60 * HZ;
  t.sebi.flip([{ ...landmarks.patrol.hall }]);
  assert.ok(t.sebi.lureAt.radiator <= 1 + HEAT.restTicks);
  t.inside.round.act = 3;
  t.room.tick();
  assert.equal(t.room.snapshot().players[0].talkRest, undefined);
});

test('M-123: at 10 and at 13 °C he switches the thermostat off, and since M-191 it stays on his wall', () => {
  for (const level of [MEDIUM]) for (const degrees of [10, 13]) {
    const t = start(level);
    t.seat(0).pose = { ...landmarks.patrol.living, yaw: 0 };
    t.seat(1).pose = { ...landmarks.patrol.living, yaw: 0 };
    noErrands(t.room);
    t.inside.round.temperature = degrees;
    const stat = () => t.room.snapshot().heat!.thermostat, from = stat().room;
    let moved = false;
    for (let i = 0; i < 60 * HZ; i++) { t.room.tick(); moved ||= !!stat().carried || stat().room !== from; }
    assert.equal(stat().on, false);
    assert.equal(moved, false, `${level.chases} chases, ${degrees} °C`);
  }
});
