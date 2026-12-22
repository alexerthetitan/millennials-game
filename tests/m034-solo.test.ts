// M-034 "Solo second chance": in a round that started with one player, the first lost midnight lecture lets the player
// go in the kitchen and Sebi leaves; the second one ends the round. The chance is the server's: a refresh does not
// give it back. On the stairwell Sebi reaches a solo player's floor after 90 s; two players keep 40 s and no chance.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ACTS, HZ, LECTURE, SEBI, SWEEP } from '../shared/constants.ts';
import { landmarks, onStairs, roomAt } from '../shared/level/apartment.ts';
import { redPoints } from '../shared/level/red.ts';
import { lecture as text } from '../shared/strings.ro.ts';
import { sebiAnswer, skipErrand } from './places.ts';

type Session = { character: string | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; items?: string[]; carrying?: string };
type Inside = { sebi: Sebi; sessions: Map<string, Session>; red: { thermostat: string; found: string[]; at?: { x: number; z: number } };
  round: { elapsed: number }; leave(s: Session, creak: boolean): void; chance: boolean };
type InnerSebi = { alerts: number; state: string; target: string | null; holding: boolean; cycle: string; cycleLeft: number;
  path: unknown[]; trail: unknown[]; pose: { x: number; z: number; yaw: number }; coming: number };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** A round at midnight, the errand behind the red door done; Sebi seeded. */
function setup(characters = ['alex']) {
  const room = new Room('SOLO');
  const tokens = characters.map((c, i) => { const r = room.join('p' + i, 'SOLO'); room.pick('p' + i, c); assert.ok(r.ok); return r.token; });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.sebi = new Sebi(0, { random: seeded(11) });
  const sebi = () => inside.sebi as unknown as InnerSebi;
  const session = (c = 'alex') => [...inside.sessions.values()].find((s) => s.character === c)!;
  Object.assign(inside.round, { act: 3, temperature: 16, flipTick: 1 });
  skipErrand(room);
  sebi().alerts = SEBI.alerts.filter((a) => a <= 16).length;
  room.tick();
  const run = (seconds: number, until: () => boolean, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) { each(); room.tick(); }
    return until();
  };
  assert.ok(run(ACTS.stareTicks / HZ + 1, () => room.snapshot().sebi!.state !== 'Stare'));
  /** Alex is in the kitchen by the ear, in the middle of a hunt: the lecture starts, nobody answers it. */
  const lecture = () => {
    const at = landmarks.lecture;
    session().pose = { ...at.player, yaw: 0 };
    Object.assign(sebi(), { state: 'EjectPlayer', target: 'alex', holding: true, cycle: 'hunt', cycleLeft: 20 * HZ, path: [], trail: [], pose: { ...at.sebi } });
    assert.ok(run(5, () => !!room.lectureView('p0')?.midnight), 'the midnight lecture is on');
  };
  /** Runs it to its end; returns the outcome the phone showed. */
  const lose = () => {
    let shown: string | undefined;
    const before = room.snapshot().sebi!.lectures;
    assert.ok(run(45, () => room.snapshot().phase !== 'playing' || room.snapshot().sebi!.lectures > before,
      () => { shown = room.lectureView('p0')?.outcome ?? shown; }));
    return shown;
  };
  return { room, inside, sebi, session, run, lecture, lose, tokens };
}

test('the first lost midnight lecture: alive in the kitchen, everything kept, Sebi leaves before he can hunt', () => {
  const t = setup();
  t.session().items = ['guma'];
  t.inside.red = { ...t.inside.red, thermostat: 'floor', found: ['a', 'b', 'c'], at: { ...landmarks.patrol.living } };
  const degrees = t.room.snapshot().temperature;
  t.lecture();
  assert.equal(t.lose(), 'chance');
  const state = t.room.snapshot(), me = state.players[0];
  assert.equal(state.phase, 'playing');
  assert.deepEqual([me.ghost, me.held, roomAt(me)], [undefined, undefined, 'kitchen']);
  assert.deepEqual(t.session().items, ['guma']);
  assert.deepEqual([t.inside.red.thermostat, t.inside.red.at, t.inside.red.found.length], ['floor', { ...landmarks.patrol.living }, 3]);
  assert.equal(state.temperature, degrees);
  assert.equal(state.sebi!.cycle!.phase, 'calm');
  // The player does not move: he walks out of the kitchen and neither catches nor hunts them on the way.
  assert.ok(t.run(LECTURE.midnight.chanceTicks / HZ, () => roomAt(t.room.snapshot().sebi!) !== 'kitchen', () => {
    assert.equal(t.room.snapshot().sebi!.target, null);
    assert.equal(t.room.snapshot().sebi!.cycle!.phase, 'calm');
  }), 'he is out of the kitchen while the player is safe from him');
  assert.match(text.chance, /ultima/);
});

test('the second lost lecture ends the round; a new round has its chance again', () => {
  const t = setup();
  t.lecture();
  assert.equal(t.lose(), 'chance');
  t.lecture();
  assert.equal(t.lose(), 'ghost');
  assert.equal(t.room.snapshot().phase, 'lost');
  assert.equal(t.room.snapshot().allOut, true);
  t.room.start();
  assert.equal(t.inside.chance, true);
});

test('after the chance his next catch is a lecture again, not the sweater of the one-lecture-per-act cap', () => {
  const t = setup();
  // His own catch: he hunts, sees the player in the living room and takes them to the kitchen.
  const caught = () => {
    t.session().pose = { ...landmarks.patrol.living, yaw: 0 };
    t.sebi().pose = { ...landmarks.patrol.living, z: landmarks.patrol.living.z + .8, yaw: 0 };
    Object.assign(t.sebi(), { state: 'Hunt', target: null, holding: false, cycle: 'hunt', cycleLeft: 25 * HZ, path: [] });
    (t.inside.sebi as unknown as { spared: Map<string, number> }).spared.clear();
    return t.run(40, () => !!t.room.lectureView('p0')?.midnight);
  };
  assert.ok(caught());
  assert.equal(t.lose(), 'chance');
  assert.ok(caught(), 'the second catch leads to the kitchen too');
  assert.equal(t.inside.sebi.sweaters, 0);
  assert.equal(t.lose(), 'ghost');
  assert.equal(t.room.snapshot().phase, 'lost');
});

test('a phone refresh gives no second chance back, neither after the lecture nor in the middle of one', () => {
  const t = setup();
  const refresh = (socket: string) => { t.room.disconnect(socket); assert.equal(t.room.join('p0', 'SOLO', t.tokens[0]).ok, true); };
  t.lecture();
  refresh('p0');
  assert.equal(t.lose(), 'chance');
  refresh('p0');
  t.room.tick();
  t.lecture();
  refresh('p0');
  assert.equal(t.lose(), 'ghost');
  assert.equal(t.room.snapshot().phase, 'lost');
});

test('a lecture that is not lost leaves the chance alone', () => {
  const t = setup();
  t.lecture();
  const view = () => t.room.lectureView('p0');
  assert.ok(t.run(30, () => t.room.snapshot().sebi!.lectures === 1, () => {
    if (view()?.stage === 'pick' && view()!.index !== 1) t.room.answer('p0', sebiAnswer(view()!));
  }));
  assert.equal(t.inside.chance, true);
  assert.equal(t.room.snapshot().sebi!.state, 'Stare', '2/3 is still the head start');
});

test('two players: no second chance, also when one of them is gone', () => {
  const t = setup(['alex', 'rada']);
  t.session('rada').pose = { x: 3.6, z: 10.3, yaw: 0 };
  t.room.disconnect('p1');
  t.lecture();
  assert.equal(t.lose(), 'ghost');
  assert.equal(t.session().ghost, true);
  assert.equal(t.room.snapshot().phase, 'playing');
});

// M-053: on the floors he comes by for a sweep, and announced for longer.
for (const [who, seconds] of [[['alex'], SWEEP.firstSoloTicks[1] / HZ], [['alex', 'rada'], SWEEP.firstTicks[1] / HZ]] as const) {
  test(`the stairwell, ${who.length} player(s): Sebi is on the stairs for the last 10 s and on the floor after ${seconds} s`, () => {
    const t = setup([...who]);
    t.inside.red = { ...t.inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
    t.session().carrying = 'thermostat';
    t.session().pose = { ...redPoints.entry, yaw: 0 };
    t.inside.leave(t.session(), false);
    // Up to a floor where standing still is no mistake (the rainbow floor has its own time, M-051).
    (t.room as unknown as { arrive(floor: number): void }).arrive(2);
    for (const c of who) t.session(c).pose = { ...landmarks.patrol.gaming, yaw: 0 };
    let away = 0, stairs = 0;
    while (t.room.snapshot().sebi!.state === 'Stairs' && away + stairs < 200 * HZ) {
      if (t.room.snapshot().sebi!.away) away++;
      else { stairs++; assert.ok(onStairs(t.room.snapshot().sebi!)); }
      t.room.tick();
    }
    assert.ok(Math.abs(stairs - SWEEP.warnTicks) <= 1, `on the stairs ${stairs / HZ} s`);
    assert.ok(Math.abs(away + stairs - seconds * HZ) <= 1, `arrived after ${(away + stairs) / HZ} s`);
    assert.equal(t.room.snapshot().sebi!.cycle!.phase, 'hunt');
  });
}
