// M-042: a puzzle on each floor of the climb. Every screen knows the same (M-051), and no floor can get stuck.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { layToys, Lock, quietPath, TOY_WALK, type Toys } from '../server/puzzles.ts';
import type { Adverts } from '../server/granny.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, PUZZLE, STAIRS } from '../shared/constants.ts';
import { FRONT_OPEN, frontDoor, type Point } from '../shared/level/apartment.ts';
import { allTargets, containerById, frontPoint } from '../shared/level/items.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { DIGIT_ROOMS, PADLOCK } from '../shared/level/stairs.ts';
import { redPoints } from '../shared/level/red.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; ghost?: boolean; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; puzzle?: Toys | Adverts | Lock; hurried: number }; arrive(floor: number): void;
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
  const socket = (c: string) => 'p' + characters.indexOf(c);
  /** The player stands at `at`, then walks a little on the spot. */
  const step = (c: string, at: Point) => {
    session(c).pose = { ...at, yaw: 0 };
    room.input(socket(c), { x: 0, z: .3, yaw: 0 });
    room.tick();
    room.input(socket(c), { x: 0, z: 0, yaw: 0 });
  };
  return { room, inside, tokens, session, socket, step, view: () => room.snapshot().stairs!, puzzle: () => inside.climb!.puzzle as Toys };
}

test('toys: 24, half of them squeak, and a quiet path 0.8 m wide always leads there and back', () => {
  for (let i = 0; i < 40; i++) {
    const { toys, squeaky } = layToys();
    assert.equal(toys.length, PUZZLE.toys);
    assert.equal(new Set(squeaky).size, PUZZLE.squeaky);
    for (const at of toys) assert.ok(distanceTo(at, frontDoor) > .3);
    const loud = squeaky.map((k) => toys[k]);
    for (const [from, to] of [[TOY_WALK.from, TOY_WALK.to], [TOY_WALK.to, TOY_WALK.from]]) {
      const path = quietPath(loud, PUZZLE.quiet, from, to);
      assert.ok(path.length > 100, 'a quiet path');
      // No part of a squeaky toy (0.1 m) within 0.4 m of the middle of the path; and one can walk it.
      for (const at of path) assert.ok(!blocked(at, [FRONT_OPEN]) && loud.every((t) => Math.hypot(t.x - at.x, t.z - at.z) - .1 >= .4 - 1e-6));
    }
    assert.equal(quietPath(toys, PUZZLE.step).length, 0, 'nobody gets through without stepping on some');
  }
});

test('toys: every screen knows which; a mistake is a loud noise and brings Sebi 5 s closer, three times', () => {
  const t = setup(1);
  const seen = t.view().puzzle!;
  assert.deepEqual(seen.kind === 'toys' && seen.squeaky, t.puzzle().squeaky);
  const { toys, squeaky } = t.puzzle(), soft = toys.findIndex((_, i) => !squeaky.includes(i));
  t.step('rada', toys[soft]);
  assert.equal(t.view().mistake, undefined, 'a quiet toy is quiet');
  t.inside.sebi.coming = STAIRS.followTicks;
  for (let n = 1; n <= 4; n++) {
    const before = t.inside.sebi.coming;
    t.step('rada', toys[squeaky[n]]);
    assert.equal(t.view().mistake!.n, n);
    assert.equal(before - t.inside.sebi.coming, n <= PUZZLE.hurries ? PUZZLE.hurryTicks + 1 : 1);
    // Standing on it: no second squeak.
    t.step('rada', t.session('rada').pose);
    assert.equal(t.view().mistake!.n, n);
  }
  // Never past his last flight.
  t.inside.climb!.hurried = 0;
  t.inside.sebi.coming = STAIRS.stepsTicks + 20;
  t.step('rada', toys[squeaky[6]]);
  assert.equal(t.inside.sebi.coming, STAIRS.stepsTicks - 1);
});

test('padlock: the digits are there for everybody, the code opens it, a wrong one costs a mistake and 3 s', () => {
  const front = frontPoint(containerById(PADLOCK)!), at = { x: front.x + .5, z: front.z }, yaw = Math.PI / 2;
  const t = setup(3), lock = t.inside.climb!.puzzle as unknown as Lock;
  const told = () => { const p = t.view().puzzle!; return p.kind === 'lock' ? p.digits : []; };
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
