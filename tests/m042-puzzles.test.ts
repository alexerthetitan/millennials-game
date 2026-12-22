// M-042: a puzzle on each floor of the climb. Every screen knows the same (M-051), and no floor can get stuck.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Lock, type Rainbow } from '../server/puzzles.ts';
import type { Adverts } from '../server/granny.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, PUZZLE } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { allTargets, containerById, frontPoint } from '../shared/level/items.ts';
import { DIGIT_ROOMS, PADLOCK } from '../shared/level/stairs.ts';
import { redPoints } from '../shared/level/red.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; ghost?: boolean; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; puzzle?: Rainbow | Adverts | Lock; hurried: number }; arrive(floor: number): void;
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: { state: string; coming: number }; noises: { kind: string }[] };

/** A group on `floor`; Sebi on the stairs, `coming` ticks away. */
function setup(floor: number, characters = ['alex', 'rada', 'marica']) {
  const room = new Room('PUZZ');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'PUZZ'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).carrying = 'thermostat';
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session(characters[0]), false);
  for (let f = 1; f <= floor; f++) inside.arrive(f);
  inside.sebi.coming = 1e6;
  return { room, inside, tokens, session, view: () => room.snapshot().stairs! };
}

test('padlock: the digits are there for everybody, the code opens it, a wrong one costs a mistake and 3 s', () => {
  const front = frontPoint(containerById(PADLOCK)!), at = { x: front.x + .5, z: front.z }, yaw = Math.PI / 2;
  const t = setup(3), lock = t.inside.climb!.puzzle as unknown as Lock;
  const told = () => { const p = t.view().puzzle!; return p.kind === 'lock' ? p.digits : []; };
  // M-051: under cockroaches; every light on them for long enough shows them all.
  assert.ok(told().every((d) => d.digit === undefined && d.place === undefined));
  for (const d of lock.digits) d.gone = d.bare = 1 as never;
  const digits = told();
  assert.equal(new Set(digits.map((d) => d.room)).size, 3);
  assert.ok(digits.every((d) => DIGIT_ROOMS.includes(d.room as never)));
  assert.equal([1, 2, 3].map((p) => digits.find((d) => d.place === p)!.digit).join(''), lock.code);
  // The cupboard offers the lock, not its doors.
  const kinds = () => allTargets(at, yaw, { carrying: undefined, act: 3, items: t.room.snapshot().items, stairs: t.view() }).filter((o) => o.id === PADLOCK).map((o) => o.kind);
  assert.deepEqual(kinds(), ['lock']);
  t.session('rada').pose = { ...at, yaw };
  t.room.use('p1', { kind: 'open', yaw, id: PADLOCK });
  assert.deepEqual(t.room.snapshot().items!.open, []);
  // Too far away, and nonsense: not taken at all.
  const wrong = lock.code === '000' ? '111' : '000';
  t.room.unlock('p0', wrong);
  for (const bad of ['12', '1234', 'abc', 123, null]) t.room.unlock('p1', bad);
  assert.equal(t.view().mistake, undefined);
  t.room.unlock('p1', wrong);
  assert.equal(t.view().mistake!.kind, 'lock');
  t.room.unlock('p1', lock.code);
  assert.equal(lock.open, false, 'it rests for 3 s');
  for (let i = 0; i < PUZZLE.lockTicks; i++) t.room.tick();
  t.room.unlock('p1', lock.code);
  assert.equal(lock.open, true);
  assert.deepEqual(t.room.snapshot().items!.open, [PADLOCK]);
  assert.deepEqual(told(), []);
  assert.deepEqual(kinds(), ['open']);
  const key = t.room.snapshot().items!.things[0];
  t.room.use('p1', { kind: 'pick', yaw: Math.atan2(-(key.x - at.x), -(key.z - at.z)), id: String(key.id) });
  assert.deepEqual(t.session('rada').items, ['boiler']);
});
