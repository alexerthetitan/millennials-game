// M-158: he ends a visit without having looked into any hiding place: the scare of the hiding place he walks away from comes all the same.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { Scares } from '../server/scares.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, SCARES, SWEEP } from '../shared/constants.ts';
import { landmarks, type Point } from '../shared/level/apartment.ts';
import { spotRoom, standSpot } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { through } from './burst.ts';

type Session = { character: string; pose: Point & { yaw: number }; hidden?: string; carrying?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; scares: Scares; arrive(floor: number): void; red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void;
  sebi: { state: string; pose: Point; sweep?: { checks: number; over: boolean } } };

/** Floor `floor`, everybody in a hiding place; `checks`: how many places he has already looked into when he comes in;
 *  `quiet`: the last moment (here 16 °C) is more than a minute ago, as in any real climb. Else it is seconds old when he goes. */
function visit(floor: number, hiding: Record<string, string>, checks: number, quiet = true) {
  const names = ['alex', 'rada', 'marica'], room = new Room('PART'), inside = room as unknown as Inside;
  names.forEach((c, i) => { room.join('p' + i, 'PART'); room.pick('p' + i, c); });
  room.start();
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session('alex').pose = { ...redPoints.entry, yaw: 0 };
  session('alex').carrying = 'thermostat';
  inside.leave(session('alex'), false);
  through(room);
  // The red door is a big moment (M-160): nothing for a while after it. This climb jumps past that while.
  Object.assign((room as unknown as { moments: object }).moments, { last: -Infinity });
  for (let f = 1; f <= floor; f++) inside.arrive(f);
  for (const [c, spot] of Object.entries(hiding)) {
    session(c).pose = { ...standSpot(spot, landmarks.patrol[spotRoom.get(spot)!]), yaw: 0 };
    room.hide('p' + names.indexOf(c), spot);
    assert.equal(session(c).hidden, spot);
  }
  inside.scares.hid = 1;
  let seq = 0, left: { tick: number; at: Point; far: Record<string, number> } | undefined;
  for (let n = 0; n < 150 * HZ; n++) {
    names.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq, breath: true }));
    if (inside.sebi.sweep && !inside.sebi.sweep.over) inside.sebi.sweep.checks = checks;
    room.tick();
    if (!left || !quiet) inside.scares.clock[0].tick = inside.round.elapsed - (quiet ? 2 * SCARES.gap : SCARES.apart - HZ);
    if (!left && inside.sebi.state === 'Leave') left = { tick: inside.round.elapsed, at: { ...inside.sebi.pose }, far: Object.fromEntries(names.map((c) => [c, Math.hypot(session(c).pose.x - inside.sebi.pose.x, session(c).pose.z - inside.sebi.pose.z)])) };
    if (left && inside.round.elapsed > left.tick + SCARES.leave + SCARES.silence[1] + HZ) break;
  }
  return { inside, session, left, hits: inside.scares.hits.filter((h) => h.id === 'hiding') };
}
const hiding = { alex: 'livingWardrobe', rada: 'gamingBed', marica: 'sebiBed' };

test('a visit without one look into a hiding place: the nearest of the hidden gets it once he has gone, once only', () => {
  const { left, hits } = visit(1, hiding, SWEEP.spots);
  assert.ok(left);
  assert.equal(hits.length, 1);
  assert.ok(hits[0].tick >= left.tick + SCARES.silence[0], 'not before the silence after he has gone');
  // (M-201: he has torn them out since: where they were as he went.)
  const { far } = left;
  assert.equal(hits[0].who, Object.keys(hiding).sort((a, b) => far[a] - far[b])[0]);
});

test('the rules stay: nothing on floor 3, too close to Adiță', () => {
  const { left, hits } = visit(3, hiding, SWEEP.spots);
  assert.ok(left);
  assert.equal(hits.length, 0);
});

test('nor shortly after another moment (M-201)', () => {
  const { left, hits } = visit(1, hiding, SWEEP.spots, false);
  assert.ok(left);
  assert.equal(hits.length, 0);
});
