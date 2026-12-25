// M-089: the difficulty sets Sebi and the heat before 16 °C; from 16 °C on every level is the same.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildsFor, spawnsFor } from '../server/items.ts';
import { Computer } from '../server/pc.ts';
import { Room } from '../server/room.ts';
import type { Sebi } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, CHARACTERS, CHASE_SPAN, EASY, HABIT, HARD, HEAT, HZ, LECTURE, LEVELS, PACE, ROUND_MINUTES, SEBI, type Character } from '../shared/constants.ts';
import { RECIPES } from '../shared/level/items.ts';
import { landmarks } from '../shared/level/apartment.ts';

const [, MEDIUM] = ROUND_MINUTES;
type Inner = Pick<Sebi, 'keen' | 'prank' | 'talk' | 'flip'> & { outings: number[]; spared: Map<string, number>; pose: { x: number; z: number; yaw: number }; path: unknown[]; lureAt: { radiator?: number } };
type Inside = { sebi: Inner; round: ThermalRound; items: { things: { kind: string }[] };
  sessions: Map<string, { character: Character; pose: { x: number; z: number; yaw: number }; sweaterUntil?: number }>;
  fix(lure: unknown): void; dress(player: unknown, ticks: number): void };
function start(minutes: number, players = 2) {
  const room = new Room('LVL', () => 0, { minutes });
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
  const [easy, medium, hard] = ROUND_MINUTES.map((m) => LEVELS[m]);
  assert.ok(easy.chases < medium.chases && medium.chases < hard.chases);
  assert.ok(easy.chases <= 3, 'Xer: at most 3 times in 10 minutes');
  for (const act of [1, 2] as const) assert.ok(easy.calm[act][0] > medium.calm[act][0] && medium.calm[act][0] > hard.calm[act][0]);
  for (let i = 0; i < 4; i++) assert.ok(easy.pace[i] < medium.pace[i] && medium.pace[i] < hard.pace[i]);
  for (const level of [easy, medium, hard]) {
    assert.deepEqual(level.votes.slice(0, 2), [0, 0], 'no vote with two');
    assert.deepEqual(level.alerts.filter((at) => at >= ACTS.horror), SEBI.alerts.filter((at) => at >= ACTS.horror));
  }
  for (const minutes of ROUND_MINUTES) {
    const { round } = start(minutes, 3).inside;
    assert.equal(round.degreeTicks, LEVELS[minutes].pace[2] * HZ);
    round.temperature = ACTS.horror;
    round.tick();
    assert.equal(round.act, 3);
    assert.equal(round.degreeTicks, PACE[2] * HZ, 'the horror heats as it always did');
  }
});

test('Ușor: nobody is caught in the quiet start; never more than three outings in ten minutes, then again', () => {
  const t = start(EASY), level = LEVELS[EASY];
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
  for (const minutes of ROUND_MINUTES) {
    const t = start(minutes);
    t.inside.round.elapsed = 200 * HZ;
    // In the hall: his own room is another matter.
    set(t.sebi, { pose: { ...landmarks.patrol.hall, yaw: 0 }, path: [], arrived: true, habitDone: true, remaining: 1e4 });
    t.room.tick();
    const me = inSight(t);
    assert.ok(t.room.snapshot().sebi!.seen.includes(me.character), 'in his sight');
    assert.equal(t.sebi.prank(me), minutes !== EASY);
    assert.equal(t.room.snapshot().sebi!.target, minutes === EASY ? null : me.character);
  }
});

test('asked for a lecture: once per player in four minutes; it is no outing of his', () => {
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
  for (const [minutes, most] of [[EASY, 0], [MEDIUM, 1], [HARD, 3]] as const) for (const players of [2, 3]) {
    const t = start(minutes, players);
    let polls = 0, last = 0;
    for (let n = 0; n < 5; n++) {
      t.inside.fix({ kind: 'radiator', id: 'living', x: 0, z: 0, since: 0 });
      const vote = t.room.snapshot().vote;
      if (vote && vote.id !== last) { polls++; last = vote.id; }
      (t.inside as unknown as { ballot: { drop(): void } }).ballot.drop();
    }
    assert.equal(polls, players > 2 ? most : 0, `${minutes} minutes, ${players} players`);
  }
});

test('the sweater slows nobody on Ușor, everyone once on Mediu', () => {
  for (const [minutes, most] of [[EASY, 0], [MEDIUM, 1], [HARD, 3]] as const) {
    const t = start(minutes), seat = t.seat(0);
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

test('eight things for two, whole builds for three, all of it for four; the PC shows only what can be made', () => {
  assert.equal(Object.keys(spawnsFor(2)).length, 8);
  assert.deepEqual(spawnsFor(1), spawnsFor(2));
  assert.deepEqual(buildsFor(2), ['bleed', 'trap']);
  assert.equal(buildsFor(3).length, 3);
  assert.equal(buildsFor(4).length, 4);
  for (const players of [1, 2, 3, 4]) {
    const kinds = start(HARD, players).inside.items.things.map((thing) => thing.kind);
    for (const build of buildsFor(players)) for (const part of RECIPES[build]) assert.ok(kinds.includes(part), `${players}: ${part}`);
    if (players < 3) assert.equal(kinds.length, 8);
  }
  const pc = new Computer(buildsFor(2)), none = new Map(Object.keys(RECIPES).map((id) => [id, { n: 0 }])) as never;
  assert.equal(pc.hint(none, []), 'bleed');
  assert.equal(pc.hint(none, []), 'trap');
  assert.equal(pc.next(none, []), undefined);
});

test('in play: they stand in front of him all the time, and he still keeps to the level', () => {
  for (const minutes of ROUND_MINUTES) {
    const t = start(minutes), level = LEVELS[minutes], outings: number[] = [];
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
    assert.ok(outings.length >= 2, `${minutes}: he does come (${outings.length})`);
    assert.ok(outings[0] >= level.quietTicks);
    for (const at of outings) assert.ok(outings.filter((other) => other >= at && other < at + CHASE_SPAN).length <= level.chases, `${minutes}: ${outings}`);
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

test('Ușor: the thermostat is switched off at 10 °C where it hangs, and moved at 13 °C; Mediu moves it at both', () => {
  for (const minutes of [EASY, MEDIUM]) for (const degrees of [10, 13]) {
    const t = start(minutes);
    t.seat(0).pose = { ...landmarks.patrol.living, yaw: 0 };
    t.seat(1).pose = { ...landmarks.patrol.living, yaw: 0 };
    t.inside.round.temperature = degrees;
    const stat = () => t.room.snapshot().heat!.thermostat, from = stat().room;
    let moved = false;
    for (let i = 0; i < 60 * HZ; i++) { t.room.tick(); moved ||= !!stat().carried || stat().room !== from; }
    assert.equal(stat().on, false);
    assert.equal(moved, minutes === MEDIUM || degrees === 13, `${minutes} minutes, ${degrees} °C`);
  }
});
