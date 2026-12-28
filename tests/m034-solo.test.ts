// M-034, M-123: alone Sebi's one stay in Baia 2 per game, then a catch is the end; on the stairwell he reaches a solo player's floor later.
import assert from 'node:assert/strict';
import test from 'node:test';
import { doorSide } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ACTS, HZ, LOCKUP, SEBI, SWEEP } from '../shared/constants.ts';
import { landmarks, onStairs } from '../shared/level/apartment.ts';
import { redPoints } from '../shared/level/red.ts';
import { skipErrand } from './places.ts';
import { through } from './burst.ts';

type Session = { character: string | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; items?: string[]; carrying?: string };
type Inside = { sebi: Sebi; sessions: Map<string, Session>; red: { thermostat: string; found: string[]; at?: { x: number; z: number } };
  round: { elapsed: number }; leave(s: Session, creak: boolean): void };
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
  return { room, inside, sebi, session, run, capture, tokens };
}

test('M-123: his time runs out in Baia 2, and that is the end, a refresh or not; a new game has Baia 2 again', () => {
  const t = setup();
  t.capture();
  t.room.disconnect('p0');
  assert.equal(t.room.join('p0', 'SOLO', t.tokens[0]).ok, true);
  assert.ok(t.run(LOCKUP.limitSoloTicks / HZ + 10, () => t.room.snapshot().phase === 'lost'));
  assert.equal(t.room.snapshot().allOut, true);
  t.room.start();
  assert.equal(t.inside.sebi.lockup.used, false);
  assert.equal(t.room.snapshot().lockup, undefined);
});

// M-053: on the floors he comes by for a sweep, and announced for longer.
for (const [who, seconds] of [[['alex'], SWEEP.firstSoloTicks[1] / HZ], [['alex', 'rada'], SWEEP.firstTicks[1] / HZ]] as const) {
  test(`the stairwell, ${who.length} player(s): Sebi is on the stairs for the last 10 s and on the floor after ${seconds} s`, () => {
    const t = setup([...who]);
    t.inside.red = { ...t.inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
    t.session().carrying = 'thermostat';
    t.session().pose = { ...redPoints.entry, yaw: 0 };
    t.inside.leave(t.session(), false);
    through(t.room);
    // Up to a floor where standing still is no mistake (floor 1 has its lamp, M-109).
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
