// M-042: a puzzle on each floor of the climb. What only one phone knows never reaches the snapshot, goes on to another
// phone when that one is gone, and no floor can get stuck.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import { Room } from '../server/room.ts';
import { layToys, Lock, quietPath, TOY_WALK, type Adverts, type Toys } from '../server/puzzles.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, PUZZLE, STAIRS } from '../shared/constants.ts';
import { FRONT_OPEN, frontDoor, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { allTargets, containerById, frontPoint } from '../shared/level/items.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { DIGIT_ROOMS, GRANNY, PADLOCK } from '../shared/level/stairs.ts';
import { redPoints } from '../shared/level/red.ts';
import { ghostLine } from '../shared/highlight.ts';
import type { SecretView } from '../shared/protocol.ts';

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
  const secrets = () => characters.map((_, i) => room.secretView('p' + i));
  /** The player stands at `at`, then walks a little on the spot. */
  const step = (c: string, at: Point) => {
    session(c).pose = { ...at, yaw: 0 };
    room.input(socket(c), { x: 0, z: .3, yaw: 0 });
    room.tick();
    room.input(socket(c), { x: 0, z: 0, yaw: 0 });
  };
  return { room, inside, tokens, session, socket, secrets, step, view: () => room.snapshot().stairs!, puzzle: () => inside.climb!.puzzle as Toys };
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

test('toys: one phone knows, the snapshot never says which; a mistake is a loud noise and brings Sebi 5 s closer, three times', () => {
  const t = setup(1);
  const wise = t.secrets().filter(Boolean) as SecretView[];
  assert.equal(wise.length, 1);
  assert.deepEqual(wise[0], { kind: 'toys', squeaky: t.puzzle().squeaky });
  const json = JSON.stringify(t.room.snapshot());
  assert.ok(!json.includes('squeaky') && !json.includes(JSON.stringify(t.puzzle().squeaky)));
  assert.equal(t.view().puzzle!.knows.length, 1);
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

test('adverts: 6-10 s of show, a warning, 3 s of adverts; moving in there counts after the grace, turning never', () => {
  const t = setup(2);
  assert.ok(t.room.snapshot().closed.includes(GRANNY.id));
  assert.ok(blocked({ x: GRANNY.x, z: GRANNY.z }, t.room.snapshot().closed) && !blocked({ x: GRANNY.x, z: GRANNY.z }, []));
  const tv = () => { const p = t.view().puzzle!; assert.equal(p.kind, 'adverts'); return p.kind === 'adverts' ? p : undefined!; };
  assert.ok(!JSON.stringify(t.view().puzzle).includes('"at"'), 'the seconds left are a secret');
  assert.equal(t.secrets().filter(Boolean).length, 1);
  const at = { x: 8.6, z: 3.6 };
  assert.equal(roomAt(at), 'living');
  for (let round = 0; round < 6; round++) {
    const secret = t.secrets().find(Boolean) as { kind: 'adverts'; at: number };
    const from = tv().since;
    assert.equal(tv().tv, 'show');
    const warns = secret.at - from - PUZZLE.warnTicks;
    assert.ok(warns >= PUZZLE.show[0] * HZ && warns <= PUZZLE.show[1] * HZ);
    const said = t.view().mistake?.n ?? 0;
    // Walking during the show and the warning is fine, and so is the first 0.4 s.
    while (tv().tv !== 'adverts') t.step('rada', at);
    assert.equal(tv().since, secret.at);
    for (let i = 1; i < PUZZLE.graceTicks; i++) t.step('rada', at);
    assert.equal(t.view().mistake?.n ?? 0, said);
    // Standing and turning around, and walking anywhere else.
    t.session('rada').pose = { ...at, yaw: 0 };
    for (let i = 0; i < 10; i++) { t.room.input('p1', { x: 0, z: 0, yaw: i }); t.room.tick(); }
    t.step('marica', landmarks.patrol.kitchen);
    assert.equal(t.view().mistake?.n ?? 0, said);
    if (round % 2) { t.step('rada', at); t.step('rada', at); assert.equal(t.view().mistake!.n, said + 1, 'she calls once'); }
    while (tv().tv === 'adverts') t.room.tick();
  }
  // The remote lies on her table, free to take.
  const things = t.room.snapshot().items!.things;
  assert.deepEqual(things.map((x) => [x.kind, x.in]), [['bunica', undefined]]);
  assert.ok(Math.hypot(things[0].x - GRANNY.x, things[0].z - GRANNY.z) < 1.2);
});

test('padlock: the digits are dealt around, the code opens it, a wrong one costs a mistake and 3 s', () => {
  const front = frontPoint(containerById(PADLOCK)!), at = { x: front.x + .5, z: front.z }, yaw = Math.PI / 2;
  for (const names of [['alex', 'rada'], ['alex', 'rada', 'marica'], ['alex', 'rada', 'marica', 'klax']]) {
    const counts = setup(3, names).secrets().map((s) => s?.kind === 'lock' ? s.digits.length : 0).sort();
    assert.deepEqual(counts, { 2: [1, 2], 3: [1, 1, 1], 4: [0, 1, 1, 1] }[names.length]);
  }
  const t = setup(3), lock = t.inside.climb!.puzzle as unknown as Lock;
  const digits = t.secrets().flatMap((s) => s?.kind === 'lock' ? s.digits : []);
  assert.equal(new Set(digits.map((d) => d.room)).size, 3);
  assert.ok(digits.every((d) => DIGIT_ROOMS.includes(d.room as never)));
  assert.equal([1, 2, 3].map((p) => digits.find((d) => d.place === p)!.digit).join(''), lock.code);
  const shown = t.view().puzzle!;
  assert.deepEqual(Object.keys(shown).sort(), ['kind', 'knows', 'open']);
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
  assert.deepEqual(t.secrets(), [null, null, null]);
  assert.deepEqual(kinds(), ['open']);
  const key = t.room.snapshot().items!.things[0];
  t.room.use('p1', { kind: 'pick', yaw: Math.atan2(-(key.x - at.x), -(key.z - at.z)), id: String(key.id) });
  assert.deepEqual(t.session('rada').items, ['boiler']);
});

test('padlock: whoever drops, the others see their digits; down to one phone all three are still there', () => {
  const t = setup(3);
  const seen = () => t.secrets().map((s) => s?.kind === 'lock' ? s.digits.length : 0);
  t.room.disconnect('p1');
  assert.deepEqual(seen().sort(), [0, 1, 2]);
  t.session('marica').ghost = true;
  t.room.tick();
  assert.deepEqual(seen(), [3, 0, 3], 'all three on the living phone, and on the ghost\'s (M-046)');
});

test('the one who knows drops, becomes a ghost or leaves: another living phone knows at once', () => {
  const t = setup(1);
  const wise = () => t.secrets().findIndex((secret, i) => secret && !t.session(['alex', 'rada', 'marica'][i]).ghost);
  const first = wise();
  t.room.disconnect('p' + first);
  assert.ok(wise() >= 0 && wise() !== first, 'before the next tick');
  const second = wise();
  t.session(['alex', 'rada', 'marica'][second]).ghost = true;
  t.room.tick();
  const third = wise();
  assert.ok(third >= 0 && third !== second && third !== first);
  // The last one drops as well: it waits, and whoever is back first knows it.
  t.room.disconnect('p' + third);
  t.room.join('again', 'PUZZ', t.tokens[first]);
  t.room.tick();
  assert.ok(t.room.secretView('again'));
});

test('solo: the one phone knows everything', () => {
  for (const floor of [1, 2]) assert.ok(setup(floor, ['alex']).room.secretView('p0'));
  const all = setup(3, ['alex']).room.secretView('p0');
  assert.ok(all?.kind === 'lock' && all.digits.length === 3);
});

test('the secret goes to its phone only, and again after a reconnect', () => {
  const t = setup(1, ['alex', 'rada']);
  type Heard = { id: string; handshake: { headers: object }; secret: (SecretView | null)[]; on: (e: string, f: (...a: never[]) => void) => void; emit: (e: string, v: never) => void; join: () => void };
  let connect: (peer: Heard) => void = () => {};
  const hub = { on: (_: string, f: (peer: Heard) => void) => { connect = f; }, to: () => ({ emit: () => {} }) };
  const tick = bind(hub as unknown as Hub, t.room, '', '');
  const phone = (id: string, token: string) => {
    const handlers = new Map<string, (...a: unknown[]) => void>();
    const peer: Heard = { id, handshake: { headers: {} }, secret: [], on: (e, f) => { handlers.set(e, f as never); }, emit: (e, v) => { if (e === 'secret') peer.secret.push(v); }, join: () => {} };
    connect(peer);
    handlers.get('join')!('PUZZ', token, () => {});
    return { peer, drop: () => handlers.get('disconnect')!() };
  };
  const phones = [phone('a', t.tokens[0]), phone('b', t.tokens[1])];
  tick();
  const wise = phones.findIndex((p) => p.peer.secret.at(-1));
  assert.deepEqual(phones[1 - wise].peer.secret, [null]);
  assert.equal(phones[wise].peer.secret.filter(Boolean).length, 1, 'sent once');
  phones[wise].drop();
  assert.ok(phones[1 - wise].peer.secret.at(-1), 'handed over at once');
  phones[1 - wise].drop();
  const back = phone('c', t.tokens[1 - wise]);
  tick();
  assert.ok(back.peer.secret.at(-1), 'and again after a reconnect');
});


test('M-046: a ghost\'s phone knows it all and can do nothing with it; the living keep theirs, the snapshot says nothing', () => {
  for (const floor of [1, 2, 3]) {
    const t = setup(floor, ['alex', 'rada']);
    const before = t.secrets();
    t.session('rada').ghost = true;
    t.room.tick();
    const [living, ghost] = t.secrets();
    assert.ok(living, 'alone among the living, alex knows enough to go on');
    if (floor !== 2 && before[0]) assert.ok(JSON.stringify(living).length >= JSON.stringify(before[0]).length, 'nothing is taken from them');
    assert.deepEqual(ghost, living);
    const line = ghostLine(t.room.snapshot(), ghost);
    if (ghost!.kind === 'lock') {
      const lock = t.inside.climb!.puzzle as unknown as Lock, [a, b, c] = lock.code;
      assert.equal(line, `Codul lacătului: ${a} •  ${b} ••  ${c} •••`);
      const box = frontPoint(containerById(PADLOCK)!);
      t.session('rada').pose = { x: box.x + .5, z: box.z, yaw: Math.PI / 2 };
      t.room.unlock('p1', lock.code);
      assert.equal(lock.open, false, 'a ghost types no code');
    } else assert.ok(line);
    assert.ok(!t.view().puzzle!.knows.includes('rada'));
    assert.ok(!/squeaky|"digits"|"at"/.test(JSON.stringify(t.view().puzzle)));
    t.room.disconnect('p1');
    assert.equal(t.room.join('back', 'PUZZ', t.tokens[1]).ok, true);
    assert.deepEqual(t.room.secretView('back'), t.room.secretView('p0'), 'and again after a reconnect');
  }
});
