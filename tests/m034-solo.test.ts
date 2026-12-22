// M-034 "Solo second chance": in a round that started with one player, the first time Sebi comes back into Baia 2 for
// the player (M-055) he locks them in once more; the second time ends the round. The chance is the server's: a refresh does not
// give it back. On the stairwell Sebi reaches a solo player's floor after 90 s; two players keep 40 s and no chance.
import assert from 'node:assert/strict';
import test from 'node:test';
import { doorSide } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ACTS, HZ, LOCKUP, SEBI, SWEEP } from '../shared/constants.ts';
import { landmarks, onStairs, roomAt } from '../shared/level/apartment.ts';
import { redPoints } from '../shared/level/red.ts';
import { skipErrand } from './places.ts';

type Session = { character: string | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; items?: string[]; carrying?: string };
type Inside = { sebi: Sebi; sessions: Map<string, Session>; red: { thermostat: string; found: string[]; at?: { x: number; z: number } };
  round: { elapsed: number }; leave(s: Session, creak: boolean): void; chance: boolean };
type InnerSebi = { alerts: number; state: string; target: string | null; holding: boolean; cycle: string; cycleLeft: number;
  path: unknown[]; trail: unknown[]; pose: { x: number; z: number; yaw: number }; coming: number };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const { hall } = doorSide('bath2');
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
  /** Alex, by the ear, is at the door of Baia 2, in the middle of a hunt. Nobody forces it (M-055). */
  const capture = () => {
    session().pose = { ...hall, z: hall.z - .6 };
    Object.assign(sebi(), { state: 'EjectPlayer', target: 'alex', holding: true, cycle: 'hunt', cycleLeft: 20 * HZ, path: [], trail: [{ ...hall, z: hall.z - .6 }], pose: { ...hall } });
    assert.ok(run(5, () => room.snapshot().players[0].locked === 'in'), 'locked in');
  };
  /** His time runs out: one more chance, or a ghost. */
  const lose = () => {
    const before = inside.chance;
    assert.ok(run(LOCKUP.limitSoloTicks / HZ + 10, () => room.snapshot().phase !== 'playing' || !!session().ghost || inside.chance !== before));
    return session().ghost ? 'ghost' : 'chance';
  };
  return { room, inside, sebi, session, run, capture, lose, tokens };
}

test('the first time he comes back in: alive, locked in once more, everything kept', () => {
  const t = setup();
  t.session().items = ['guma'];
  t.inside.red = { ...t.inside.red, thermostat: 'floor', found: ['a', 'b', 'c'], at: { ...landmarks.patrol.living } };
  const degrees = t.room.snapshot().temperature;
  t.capture();
  assert.equal(t.lose(), 'chance');
  const state = t.room.snapshot(), me = state.players[0];
  assert.equal(state.phase, 'playing');
  assert.deepEqual([me.ghost, me.held, me.locked, roomAt(me)], [undefined, undefined, 'in', 'bath2']);
  assert.deepEqual(t.session().items, ['guma']);
  assert.deepEqual([t.inside.red.thermostat, t.inside.red.at, t.inside.red.found.length], ['floor', { ...landmarks.patrol.living }, 3]);
  assert.equal(state.temperature, degrees);
});

test('the second time ends the round, a refresh or not; a new round has its chance again', () => {
  const t = setup();
  const refresh = () => { t.room.disconnect('p0'); assert.equal(t.room.join('p0', 'SOLO', t.tokens[0]).ok, true); };
  t.capture();
  refresh();
  assert.equal(t.lose(), 'chance');
  refresh();
  assert.equal(t.lose(), 'ghost');
  assert.equal(t.room.snapshot().phase, 'lost');
  assert.equal(t.room.snapshot().allOut, true);
  t.room.start();
  assert.equal(t.inside.chance, true);
  assert.equal(t.room.snapshot().lockup, undefined);
});

test('two players: no second chance, also when one of them is gone', () => {
  const t = setup(['alex', 'rada']);
  t.session('rada').pose = { x: 3.6, z: 10.3, yaw: 0 };
  t.room.disconnect('p1');
  t.capture();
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
