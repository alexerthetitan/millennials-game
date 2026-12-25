// M-054 step 5: the two finds of each floor: glitter, cake, jam, rolling pin, spray, chain. Each once, on its floor and at home.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Items } from '../server/items.ts';
import { Lock, Rainbow } from '../server/puzzles.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { cues } from '../shared/cues.ts';
import { ACTS, HZ, ITEMS } from '../shared/constants.ts';
import { BALCONY, doors, landmarks, onStairs, RED, roomAt, stairPoints, type Point, type RoomId } from '../shared/level/apartment.ts';
import { digitSpot } from '../shared/level/digits.ts';
import { allTargets, buildPoint, canChain, FINDS, type ItemKind } from '../shared/level/items.ts';
import { blocked } from '../shared/level/motion.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { redPoints } from '../shared/level/red.ts';
import { FLOORS, HOME, TOP } from '../shared/level/stairs.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { itemHints } from '../shared/strings.ro.ts';
import { calm, facing } from './places.ts';

type Pose = Point & { yaw: number };
type Session = { character: string; pose: Pose; items?: ItemKind[]; ghost?: boolean };
type Him = { state: string; pose: Pose; path: Point[]; cycle: string; cycleLeft: number; target: string | null; holding: boolean; coming: number; stunned: number; seen: string[];
  sweep?: { rooms: RoomId[]; left: number; over: boolean }; spared: Map<string, number>; huntRoom?: RoomId; startChase(p: unknown): void; grab(p: unknown): void; hunt(): void; travel(state: string, to: Point): void };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; items: Items; sebi: Him; climb?: { floor: number; puzzle?: unknown }; arrive(floor: number): void;
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; players(): { character: string }[]; open: string[] };

/** `floor`: up there; without it at home in act 1. Sebi stands in the hall of the flat with nothing to do. */
function start(floor?: number) {
  const room = new Room('FIND', undefined, { ejects: true, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) { room.join(socket, 'FIND'); room.pick(socket, character); }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  if (floor === undefined) calm(room);
  else {
    inside.round.temperature = ACTS.horror;
    room.tick();
    inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
    session('alex').pose = { ...redPoints.entry, yaw: 0 };
    (session('alex') as { carrying?: string }).carrying = 'thermostat';
    inside.leave(session('alex'), false);
    for (let f = 1; f <= floor; f++) inside.arrive(f);
    // Past his warning: he is on the floor and searching it.
    for (const c of ['alex', 'rada']) session(c).pose = { ...landmarks.patrol.bath2, yaw: 0 };
    inside.sebi.coming = 1;
    for (let i = 0; i < 20 * HZ && inside.sebi.state !== 'Hunt'; i++) room.tick();
    assert.equal(inside.sebi.state, 'Hunt');
  }
  const him = inside.sebi, snap = () => room.snapshot();
  const put = (c: string, at: Point, look?: Point) => { session(c).pose = { ...at, yaw: look ? facing(at, look) : 0 }; };
  const sebi = (at: Point, state = floor === undefined ? 'Routine' : 'Hunt') => { Object.assign(him.pose, at); him.path = []; him.state = state; him.seen = []; };
  const run = (ticks: number, each?: () => boolean | void) => { let n = 0; for (; n < ticks; n++) { room.tick(); if (each?.()) break; } return n; };
  /** Alex uses it, where they stand. */
  const use = (kind: ItemKind) => {
    session('alex').items = [kind];
    const does = pickedUse(kind, undefined, session('alex').pose, session('alex').pose.yaw, snap());
    room.use('one', { kind: 'item', yaw: session('alex').pose.yaw, id: kind, slot: 0 });
    return { does, left: session('alex').items!.length, line: room.takeHint('one') };
  };
  let seq = 0;
  const hold = (on = true) => room.input('one', { x: 0, z: 0, yaw: session('alex').pose.yaw, seq: ++seq, hold: on } as never);
  return { room, inside, him, session, put, sebi, run, use, hold, snap };
}
type Game = ReturnType<typeof start>;
const near = (at: Point, d: number, more: (p: Point) => boolean = () => true) => {
  for (let a = 0; a < 36; a++) { const p = { x: at.x + Math.cos(a / 18 * Math.PI) * d, z: at.z + Math.sin(a / 18 * Math.PI) * d }; if (!blocked(p, doors.map((x) => x.id)) && more(p)) return p; }
  throw new Error('no floor there');
};
const middle = (room: RoomId) => landmarks.patrol[room];
/** The floor a find lies on, and home. */
const places = (kind: ItemKind) => [FLOORS.findIndex((f) => f.finds.includes(kind)) + 1, undefined];
const line = (t: Game) => t.snap().sebi?.say?.id;

test('each floor has its two finds in two cupboards, and none lies in the flat at the start', () => {
  assert.deepEqual(FLOORS.flatMap((f) => [...f.finds]).sort(), [...FINDS].sort());
  assert.ok(!start().inside.items.things.some((x) => (FINDS as readonly string[]).includes(x.kind)));
  for (const floor of [1, 2, 3]) {
    const things = start(floor).inside.items.things;
    assert.deepEqual(things.map((x) => x.kind).sort(), [FLOORS[floor - 1].item, ...FLOORS[floor - 1].finds].filter(Boolean).sort());
    assert.ok(things.every((x) => x.kind === FLOORS[floor - 1].item || x.in), 'in a cupboard');
  }
});

test('the glitter: he steps in it and wipes himself for 8 s with I7, once', () => {
  for (const floor of places('sclipici')) {
    const t = start(floor), at = middle('living');
    t.sebi(at);
    const from = near(at, 1.5, (p) => roomAt(p) === 'living');
    t.put('alex', from, at);
    const { does, left } = t.use('sclipici');
    assert.deepEqual([does, left], ['throw', 0]);
    t.run(2);
    assert.equal(line(t), 'I7');
    assert.ok(!t.inside.items.things.some((x) => x.kind === 'sclipici' && !x.in), 'gone');
    const pose = { x: t.him.pose.x, z: t.him.pose.z }, n = t.run(20 * HZ, () => Math.hypot(t.him.pose.x - pose.x, t.him.pose.z - pose.z) > .01);
    assert.ok(n >= ITEMS.glitterTicks - 3, floor + ': he stood ' + n / HZ + ' s');
  }
});

test('the glitter stops a chase too, and whoever he was after gets away', () => {
  const t = start(), at = middle('living');
  t.sebi(at);
  t.put('alex', near(at, 1.5, (p) => roomAt(p) === 'living'), at);
  t.him.startChase(t.inside.players().find((p) => p.character === 'alex'));
  t.use('sclipici');
  t.run(1);
  assert.equal(t.him.target, null);
  assert.notEqual(t.snap().sebi!.state, 'EjectPlayer');
  t.run(ITEMS.glitterTicks + HZ);
  assert.notEqual(t.him.target, 'alex');
  assert.equal(t.session('alex').ghost ?? false, false);
});

for (const [kind, ticks, says] of [['tort', ITEMS.cakeTicks, 'I8'], ['dulceata', ITEMS.jamCleanTicks, 'I5']] as const) test(kind + ': he comes for it and stays, then it is gone', () => {
  for (const floor of places(kind)) {
    const t = start(floor), at = middle('kitchen');
    // On floor 2 the living room is hers: the kitchen is open to him on every floor.
    t.sebi(middle('hall'));
    t.put('rada', middle('bath2'));
    t.put('alex', at);
    t.inside.closed = t.inside.closed.filter((id) => id !== 'kitchen');
    const before = t.snap();
    assert.deepEqual([t.use(kind).does, t.session('alex').items!.length], [kind === 'tort' ? 'putDown' : 'throw', 0]);
    t.room.tick();
    assert.equal(cues(before, { ...t.snap(), tick: before.tick + 1 }, 'alex').some((c) => c.name === 'iceBreak'), kind === 'dulceata');
    t.put('alex', middle('bath2'));
    assert.ok(t.run(25 * HZ, () => t.him.state === 'Distracted' && !t.him.path.length) < 25 * HZ, `${floor}: he came (${t.him.state})`);
    t.run(5 * HZ, () => line(t) === says);
    assert.equal(line(t), says);
    // Right in front of him: he only has eyes for it.
    t.put('alex', near(t.him.pose, 1, (p) => roomAt(p) === 'kitchen'));
    const n = t.run(20 * HZ, () => !t.inside.items.things.some((x) => x.kind === kind && !x.in));
    assert.ok(n > ticks - 7 * HZ && n <= ticks, floor + ': ' + n / HZ);
    if (floor) assert.equal(t.him.sweep !== undefined, true);
  }
});

test('the cake pulls him out of a hunt at home, where a magazine does not', () => {
  for (const kind of ['zara', 'tort'] as const) {
    const t = start();
    t.sebi(middle('hall'));
    t.him.cycle = 'hunt'; t.him.cycleLeft = 60 * HZ; t.him.hunt();
    t.put('rada', middle('bath2'));
    t.put('alex', middle('kitchen'));
    t.inside.closed = [];
    // Whoever he sees on the way is not what this is about.
    for (const c of ['alex', 'rada']) t.him.spared.set(c, Infinity);
    t.use(kind);
    t.put('alex', middle('bath2'));
    const n = t.run(6 * HZ, () => t.him.state === 'Distracted');
    assert.equal(n < 6 * HZ, kind === 'tort', kind + ' ' + t.him.state);
  }
});

test('the rolling pin: held by the ear, one USE and he lets go and stands there for 4 s; it is not a lecture', () => {
  for (const floor of places('facalet')) for (const act of floor ? [3] : [1, 3]) {
    const t = start(floor);
    if (act === 3 && !floor) t.inside.round.temperature = ACTS.horror;
    if (act === 3 && !floor) t.run(ACTS.stareTicks + 5);
    t.sebi(middle('kitchen'));
    t.put('rada', middle('bath2'));
    t.put('alex', near(middle('kitchen'), .8, (p) => roomAt(p) === 'kitchen'));
    // Not yet: he has nobody by the ear.
    const early = t.use('facalet');
    assert.deepEqual([early.does, early.left, early.line], [undefined, 1, itemHints.notHere.facalet]);
    const me = t.inside.players().find((p) => p.character === 'alex');
    t.him.startChase(me); t.him.grab(me);
    assert.equal(t.snap().players.find((p) => p.character === 'alex')!.held, 'ear');
    // Nothing else works while he does.
    t.session('alex').items = ['zara'];
    t.room.use('one', { kind: 'item', yaw: 0, id: 'zara', slot: 0 });
    assert.equal(t.session('alex').items!.length, 1);
    const before = t.snap();
    assert.equal(t.use('facalet').left, 0);
    assert.equal(t.snap().players.find((p) => p.character === 'alex')!.held, undefined);
    const heard = cues(before, { ...t.snap(), tick: before.tick + 1 }, 'rada').map((c) => c.name);
    assert.ok(heard.includes('bonk') && heard.includes(act === 3 ? 'sebiAuHorror' : 'sebiAu'), heard.join());
    const pose = { x: t.him.pose.x, z: t.him.pose.z };
    t.run(ITEMS.hitTicks - 2);
    assert.deepEqual({ x: t.him.pose.x, z: t.him.pose.z }, pose);
    assert.equal(t.snap().sebi!.lectures, 0);
    // The head start: he does not take the same one again at once.
    t.run(ITEMS.hitSpareTicks - ITEMS.hitTicks);
    assert.notEqual(t.him.target, 'alex');
  }
});

test('the spray: he coughs for 4 s with K1; nobody near and no digits, only the line', () => {
  for (const floor of places('spray')) {
    const t = start(floor), at = middle('gaming');
    t.sebi(at);
    t.put('alex', near(at, 1.5, (p) => roomAt(p) === 'gaming'), at);
    const before = t.snap();
    assert.deepEqual([t.use('spray').does, t.session('alex').items!.length], ['spray', 0]);
    assert.ok(cues(before, { ...t.snap(), tick: before.tick + 1 }, 'alex').some((c) => c.name === 'cough'));
    const pose = { x: t.him.pose.x, z: t.him.pose.z };
    t.run(ITEMS.coughTicks - 2);
    assert.equal(line(t), 'K1');
    assert.deepEqual({ x: t.him.pose.x, z: t.him.pose.z }, pose);
    // Too far, and through a wall.
    t.sebi(middle('kitchen'));
    t.put('alex', middle('bath2'));
    const no = t.use('spray');
    assert.deepEqual([no.left, no.line], [1, itemHints.notHere.spray]);
  }
});

test('the spray on floor 3 keeps one wall bare for 10 s', () => {
  const t = start(3), lock = t.inside.climb!.puzzle as Lock;
  assert.ok(lock instanceof Lock);
  t.sebi(middle('bath2'));
  const { room, place } = lock.digits[0], spot = digitSpot(lock.digits[0]);
  // One place in Sebi's room has furniture all round at 1.2 m (M-121: the test failed whenever it was drawn).
  const there = [1.2, 1, .8, 1.4].flatMap((d) => { try { return [near(spot, d, (p) => roomAt(p) === room)]; } catch { return []; } })[0];
  assert.ok(there, `floor by ${room}'s digit`);
  t.put('alex', there, { x: 2 * middle(room).x - spot.x, z: 2 * middle(room).z - spot.z });
  assert.equal(t.use('spray').left, 0);
  t.room.tick();
  const shown = () => { const p = t.snap().stairs!.puzzle!; return p.kind === 'lock' && p.digits.some((d) => d.place === place); };
  assert.ok(shown());
  t.put('alex', middle('hall'));
  t.run(ITEMS.bareTicks - 5);
  assert.ok(shown());
  t.run(10 * HZ);
  assert.ok(!shown(), 'they come back');
});

/** Alex in the hall before this door, the chain in the bag; true when it went on. */
function chain(t: Game, door: string) {
  const at = buildPoint('barricade', undefined, undefined, door);
  t.put('alex', near(at, .8, (p) => roomAt(p) === 'hall' && !onStairs(p)), at);
  t.session('alex').items = ['lant'];
  const pose = t.session('alex').pose, s = t.snap();
  const target = allTargets(pose, pose.yaw, { items: s.items, selected: 'lant', closed: s.closed, stairs: s.stairs, act: s.act }).find((o) => o.id === 'chain:' + door);
  t.room.use('one', { kind: 'place', yaw: pose.yaw, id: 'chain:' + door, slot: 0 });
  const on = t.inside.items.chain?.door === door;
  assert.equal(!!target, on, door + ': the phone and the server agree');
  assert.equal(t.session('alex').items!.length, on ? 0 : 1);
  return on;
}
const shutAll = (t: Game) => { t.inside.closed = [...new Set([...t.inside.closed, ...doors.map((d) => d.id as string)])]; };

test('the chain: any door at home, 15 s, Sebi neither in nor out, no line; M-103: one that stands open shuts first', () => {
  for (const { id } of doors) {
    if (id === BALCONY) continue;
    const t = start();
    t.sebi(middle(id as RoomId));
    t.inside.closed = [];
    t.run(1);
    t.sebi(middle(id as RoomId));
    assert.equal(chain(t, id), true, id);
    assert.ok(t.inside.closed.includes(id), id + ' was open');
    assert.equal(t.room.takeHint('one'), itemHints.shutIn);
    const lines = t.snap().sebi!.say?.id, n = t.run(20 * HZ, () => !t.inside.items.chain);
    assert.ok(Math.abs(n - ITEMS.chainTicks) <= 2, id + ' ' + n / HZ);
    assert.equal(roomAt(t.him.pose), id);
    assert.ok(![lines, line(t)].some((x) => x?.startsWith('B')), 'no line for a chain');
    assert.ok(t.run(30 * HZ, () => roomAt(t.him.pose) !== id || t.him.state !== 'Locked') < 30 * HZ, 'and out he goes');
  }
});

test('the chain on the floors: not on a door that has its own lock, not on 23, not in the red act on the red door', () => {
  for (const floor of [1, 2, 3]) {
    const t = start(floor);
    t.sebi(middle('gaming'));
    shutAll(t);
    for (const { id } of doors) {
      if (id === BALCONY) continue;
      const no = floor === 1 && id === 'bath' || floor === 2 && id === 'living' || id === RED.door;
      t.inside.items.chain = undefined;
      assert.equal(chain(t, id), !no, floor + ' ' + id);
    }
  }
  const t = start(1);
  shutAll(t);
  const s = t.snap(), scene = { items: { ...s.items!, chain: undefined }, closed: s.closed, stairs: s.stairs, act: 3 as const };
  assert.equal(canChain('kitchen', scene), true);
  assert.equal(canChain('kitchen', { ...scene, stairs: { ...s.stairs!, floor: TOP } }), false);
  assert.equal(canChain('kitchen', { ...scene, stairs: { ...s.stairs!, floor: HOME } }), true);
  assert.ok(t.inside.climb!.puzzle instanceof Rainbow);
});

test('the chain never keeps a player: 3 s of USE from inside, a tap from outside', () => {
  const t = start(3);
  t.sebi(middle('living'));
  shutAll(t);
  assert.ok(chain(t, 'kitchen'));
  const at = buildPoint('barricade', undefined, undefined, 'kitchen');
  t.put('alex', near(at, .8, (p) => roomAt(p) === 'kitchen'), at);
  const n = t.run(6 * HZ, () => { if (!t.inside.items.chain) return true; t.hold(); });
  assert.ok(Math.abs(n - ITEMS.unchainTicks) <= 3, n / HZ + ' s');
  assert.ok(!t.inside.closed.includes('kitchen'), 'and it is open');
  shutAll(t);
  assert.ok(chain(t, 'kitchen'));
  t.room.use('one', { kind: 'door', yaw: t.session('alex').pose.yaw, id: 'kitchen' });
  assert.ok(t.inside.items.chain, 'M-103: the second of two quick taps does not throw it away');
  const { pose } = t.session('alex');
  t.run(ITEMS.chainFresh, () => { t.sebi(middle('living')); });
  t.put('alex', pose, at);
  t.room.use('one', { kind: 'door', yaw: t.session('alex').pose.yaw, id: 'kitchen' });
  assert.equal(t.inside.items.chain, undefined);
  assert.ok(t.inside.closed.includes('kitchen'), 'still shut');
});

test('Sebi chained in on a floor: his time stands still, then he goes down the stairs and the quiet starts', () => {
  const t = start(3);
  t.sebi(middle('kitchen'));
  t.put('rada', middle('bath2'));
  shutAll(t);
  assert.ok(chain(t, 'kitchen'));
  t.put('alex', middle('bath2'));
  t.run(3);
  assert.equal(t.him.state, 'Locked');
  const left = t.him.sweep!.left;
  t.run(ITEMS.chainTicks - 10);
  assert.equal(t.him.sweep!.left, left);
  t.run(15);
  assert.equal(t.him.state, 'Leave');
  assert.ok(t.run(30 * HZ, () => t.him.state === 'Stairs') < 30 * HZ);
  assert.ok(Math.hypot(t.him.pose.x - stairPoints.top.x, t.him.pose.z - stairPoints.top.z) < 3);
});

test('the boiler key at home: he hears it (I9), unless he is busy; on 23 none of the finds works', () => {
  const t = start();
  t.sebi(middle('living'));
  t.put('alex', middle('bath2'));
  t.run(1);
  assert.equal(t.use('boiler').left, 0);
  assert.equal(line(t), 'I9');
  const snap = t.snap(), top = { ...snap, stairs: { floor: TOP } } as unknown as Snapshot;
  for (const kind of FINDS) assert.equal(pickedUse(kind, undefined, middle('hall'), 0, top), undefined, kind);
});

test('review: dizzy, he is not to be talked to; the TV does not call him shut in once the chain is off', () => {
  const t = start();
  t.sebi(middle('kitchen'));
  t.put('alex', near(middle('kitchen'), .8, (p) => roomAt(p) === 'kitchen'));
  shutAll(t);
  t.inside.items.chain = { door: 'kitchen', until: t.inside.round.elapsed + 20 };
  t.run(3);
  assert.equal(t.snap().sebi!.shut, 'kitchen');
  t.use('spray');
  t.room.use('one', { kind: 'talk', yaw: t.session('alex').pose.yaw } as never);
  assert.equal(t.him.holding, false);
  t.run(25);
  assert.ok(t.him.stunned > 0);
  assert.equal(t.snap().sebi!.shut, undefined);
});
