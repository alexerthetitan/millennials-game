// M-054 step 3: the barricade on any door, Sebi outside or shut in; the jam that waits for him; one Zara a round.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Items } from '../server/items.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { cues } from '../shared/cues.ts';
import { ACTS, HEAT, HZ, ITEMS } from '../shared/constants.ts';
import { BALCONY, DOOR_ROOMS, doors, inRed, landmarks, mountPoint, RED, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { allTargets, buildPoint, placeId, RECIPES, type ItemKind } from '../shared/level/items.ts';
import { blocked, distanceTo, mountStand, RADIUS } from '../shared/level/motion.ts';
import { itemHints } from '../shared/strings.ro.ts';
import { calm, facing } from './places.ts';

type Pose = Point & { yaw: number };
type Session = { character: string; pose: Pose; items?: ItemKind[]; input?: unknown; socket: string | null };
type Him = { state: string; pose: Pose; path: Point[]; act: number; cycle: string; cycleLeft: number; travel(state: string, to: Point): void; lines: number; stop: number };
type Build = { n: number; until?: number; done?: boolean; door?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; stat: { room: string; on: boolean; carried: boolean }; sebi: Him; open: string[];
  items: { builds: Map<string, Build> }; snatch(s: Session): void; red: { thermostat: string } };

function start(act = 1) {
  const room = new Room('BOAR', undefined, { ejects: true, freeTalk: true });
  let two = '';
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) {
    const joined = room.join(socket, 'BOAR');
    if (joined.ok && socket === 'two') two = joined.token;
    room.pick(socket, character);
  }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  calm(room);
  if (act === 3) { inside.round.temperature = ACTS.horror; room.tick(); for (let i = 0; i < ACTS.stareTicks + 2; i++) room.tick(); inside.red.thermostat = 'hung'; }
  const him = inside.sebi;
  const put = (c: string, at: Point, look?: Point) => { session(c).pose = { ...at, yaw: look ? facing(at, look) : 0 }; };
  const sebi = (at: Point) => { Object.assign(him.pose, at); him.path = []; him.state = 'Routine'; };
  /** Free hall floor in front of this door. */
  const hallSide = (door: string) => {
    const at = buildPoint('barricade', undefined, undefined, door);
    for (const d of [.6, .75, .9, 1.05]) for (let a = 0; a < 24; a++) {
      const p = { x: at.x + Math.cos(a / 24 * Math.PI * 2) * d, z: at.z + Math.sin(a / 24 * Math.PI * 2) * d };
      if (roomAt(p) === 'hall' && !blocked(p, doors.map((x) => x.id))
        && allTargets(p, facing(p, at), { items: room.snapshot().items, selected: 'scandura' }).some((o) => o.id === placeId('barricade', door))) return { p, at };
    }
    throw new Error('no floor before ' + door);
  };
  const part = (door: string, kind: ItemKind) => {
    const { p, at } = hallSide(door);
    put('alex', p, at);
    session('alex').items = [kind];
    room.use('one', { kind: 'place', yaw: session('alex').pose.yaw, id: placeId('barricade', door), slot: 0 });
    return room.takeHint('one');
  };
  const board = (door: string) => { let line; for (const kind of RECIPES.barricade) line = part(door, kind); return line; };
  const build = () => inside.items.builds.get('barricade')!;
  const run = (ticks: number, each?: () => void) => { for (let i = 0; i < ticks; i++) { room.tick(); each?.(); } };
  let seq = 0;
  const hold = (socket: string, c: string, on = true) => room.input(socket, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq, hold: on } as never);
  return { room, inside, him, session, put, sebi, part, board, build, run, hold, hallSide, two, snap: () => room.snapshot() };
}
const middle = (door: string) => landmarks.patrol[door as RoomId];
// M-075: the balcony's door is not on the hall: no boards there (tests/m075-balcony.test.ts).
const DOORS = doors.map((d) => d.id as string).filter((id) => id !== BALCONY);

test('every room has one door, onto the hall: nobody shut in has a second way out', () => {
  for (const [id, sides] of DOOR_ROOMS) if (id !== BALCONY) assert.deepEqual([...sides].sort(), [id, 'hall'].sort());
});

test('on every door, Sebi outside: 45 s; he does not get in, and the boards give by themselves', () => {
  for (const door of DOORS) {
    const t = start();
    t.sebi(landmarks.patrol.hall);
    assert.equal(t.board(door), itemHints.builds.barricade.done[0], door);
    assert.ok(t.snap().closed.includes(door), door + ' shut');
    assert.equal(t.snap().items!.builds.find((b) => b.id === 'barricade')!.door, door);
    t.put('alex', landmarks.clothes);
    t.him.travel('Routine', middle(door));
    t.run(ITEMS.barricadeTicks - 2, () => { assert.notEqual(roomAt(t.him.pose), door); });
    assert.ok(t.build().until, 'still holds');
    t.run(3);
    assert.ok(t.build().done);
    t.him.travel('Investigate', middle(door));
    t.run(15 * HZ, () => {});
    assert.ok(!t.snap().closed.includes(door) || roomAt(t.him.pose) !== undefined, 'not locked for good');
  }
});

test('on every door, Sebi inside: 30 s at the door, a bang every 3 to 5 s on every screen, out of reach of the flat; then he goes on', () => {
  for (const door of DOORS) {
    const t = start();
    t.sebi(middle(door));
    t.him.travel('Investigate', middle(door));
    assert.equal(t.board(door), itemHints.shutIn, door);
    t.put('alex', landmarks.clothes);
    t.put('rada', landmarks.clothes);
    // A radiator elsewhere waits.
    const other: RoomId = door === 'kitchen' ? 'living' : 'kitchen';
    t.inside.open.push(other);
    const bangs: number[] = [];
    let before = t.snap(), heard = 0, tv = 0;
    t.run(ITEMS.shutInTicks - 2, () => {
      const now = t.snap();
      assert.equal(roomAt(t.him.pose), door, door + ': still in');
      if (now.sebi!.bang && now.sebi!.bang !== before.sebi!.bang) bangs.push(now.tick);
      if (cues(before, now, 'rada').some((c) => c.name === 'doorBang')) heard++;
      if (cues(before, now).some((c) => c.name === 'doorBang')) tv++;
      before = now;
    });
    assert.equal(t.snap().sebi!.shut, door);
    assert.equal(t.snap().sebi!.state, 'Locked');
    assert.ok(bangs.length >= 4, `${door}: ${bangs.length} bangs`);
    for (let i = 1; i < bangs.length; i++) assert.ok(bangs[i] - bangs[i - 1] >= 3 * HZ - 1 && bangs[i] - bangs[i - 1] <= 5 * HZ + 1);
    assert.deepEqual([heard, tv], [bangs.length, bangs.length]);
    assert.ok(t.inside.open.includes(other), 'the radiator waits');
    assert.ok(distanceTo(t.him.pose, doors.find((d) => d.id === door)!.box) < .6, 'at the door');
    t.run(3);
    let out = false;
    t.run(60 * HZ, () => { out ||= roomAt(t.him.pose) !== door; });
    assert.ok(out, door + ': he gets out');
    assert.equal(t.snap().sebi!.shut, undefined);
  }
});

test('one or two parts in: the door still works, for Sebi too; the plank picks the door', () => {
  const t = start();
  t.part('kitchen', 'scandura');
  assert.equal(t.part('gaming', 'cuie'), itemHints.otherDoor);
  assert.equal(t.session('alex').items!.length, 1, 'the nails stay');
  t.part('kitchen', 'cuie');
  assert.equal(t.build().n, 2);
  t.sebi(landmarks.patrol.hall);
  t.inside.closed.push('kitchen');
  t.him.travel('Investigate', middle('kitchen'));
  t.put('alex', landmarks.clothes);
  t.run(20 * HZ, () => {});
  assert.ok(!t.snap().closed.includes('kitchen'), 'he opened it');
});

test('a player in the doorway steps aside, and so does Sebi; the door shuts hard', () => {
  for (const door of DOORS) {
    const t = start();
    const box = doors.find((d) => d.id === door)!.box, at = { x: box.x + box.w / 2, z: box.z + box.d / 2 };
    t.sebi(landmarks.patrol.hall);
    t.part(door, 'scandura');
    t.part(door, 'cuie');
    t.put('rada', at);
    t.sebi(at);
    t.part(door, 'ciocan');
    assert.ok(t.build().until, door);
    assert.ok(t.snap().closed.includes(door));
    for (const p of [t.session('rada').pose, t.him.pose]) assert.ok(distanceTo(p, box) >= RADIUS - 1e-6, door + ': out of the opening');
    const shut = roomAt(t.him.pose) === door;
    assert.equal(t.build().until! - t.snap().tick, shut ? ITEMS.shutInTicks : ITEMS.barricadeTicks);
  }
});

test('a player shut in breaks out by holding USE for 6 s, with Sebi in there or not; letting go starts over', () => {
  for (const door of DOORS) {
    const t = start();
    t.sebi(landmarks.patrol.hall);
    const box = doors.find((d) => d.id === door)!.box, at = { x: box.x + box.w / 2, z: box.z + box.d / 2 };
    t.board(door);
    let stand: Point | undefined;
    for (const d of [.5, .65, .8, .9]) for (let a = 0; a < 24 && !stand; a++) {
      const p = { x: at.x + Math.cos(a / 24 * Math.PI * 2) * d, z: at.z + Math.sin(a / 24 * Math.PI * 2) * d };
      if (roomAt(p) === door && !blocked(p, DOORS) && allTargets(p, facing(p, at), { items: t.snap().items })[0]?.id === door) stand = p;
    }
    assert.ok(stand, door);
    t.put('rada', stand!, at);
    t.room.use('two', { kind: 'door', yaw: t.session('rada').pose.yaw, id: door });
    assert.ok(t.snap().closed.includes(door), 'a tap does nothing');
    t.run(ITEMS.breakTicks - 5, () => t.hold('two', 'rada'));
    t.hold('two', 'rada', false); t.run(2);
    t.run(ITEMS.breakTicks - 5, () => t.hold('two', 'rada'));
    assert.ok(t.snap().closed.includes(door), door + ' still shut');
    assert.ok((t.snap().players.find((p) => p.character === 'rada')!.valve ?? 0) > .8, 'the ring');
    t.run(8, () => t.hold('two', 'rada'));
    assert.ok(!t.snap().closed.includes(door), door + ' open');
    assert.ok(t.build().done);
  }
});

test('shut in with him: he catches whoever he sees in there, and nobody else', () => {
  const t = start(3);
  t.sebi(middle('living'));
  t.board('living');
  t.put('alex', landmarks.clothes);
  t.put('rada', { x: 9.2, z: 3.6 });
  t.him.cycle = 'hunt';
  (t.him as unknown as { cycleLeft: number }).cycleLeft = 1e6;
  let held = false;
  t.run(25 * HZ, () => { t.put('alex', landmarks.clothes); held ||= t.snap().sebi!.target === 'rada'; assert.notEqual(t.snap().sebi!.target, 'alex'); });
  assert.ok(held, 'rada is caught');
  assert.equal(roomAt(t.him.pose), 'living', 'he waits at the door with them');
  let out = false;
  t.run(40 * HZ, () => { out ||= roomAt(t.him.pose) !== 'living'; });
  assert.ok(out);
});

test('the thermostat in his room is his; one elsewhere waits until the boards give', () => {
  for (const mine of [true, false]) {
    const t = start();
    t.inside.stat.room = mine ? 'sebi' : 'kitchen';
    t.sebi(middle('sebi'));
    t.board('sebi');
    t.put('alex', landmarks.clothes);
    t.inside.round.temperature = 7;
    t.run(ITEMS.shutInTicks - 3, () => { if (!mine) assert.equal(t.inside.stat.on, true, 'out of his reach'); });
    if (mine) assert.equal(t.inside.stat.on, false);
    assert.equal(roomAt(t.him.pose), 'sebi');
    t.run(40 * HZ);
    assert.equal(t.inside.stat.on, false, 'then he gets to it');
  }
  assert.ok(mountStand('sebi') && HEAT.valveTicks);
});

test('the flip: Andrei\'s boards break, others hold and he still does his errand; the climb and the red room break any', () => {
  for (const door of ['andrei', 'bath'] as const) {
    const t = start();
    t.sebi(middle(door));
    t.board(door);
    t.put('alex', landmarks.clothes);
    t.inside.round.temperature = ACTS.horror;
    t.run(2);
    assert.equal(!!t.build().until, door === 'bath', door);
    let ripped = false;
    t.run(120 * HZ, () => { t.put('alex', landmarks.clothes); t.put('rada', landmarks.clothes); ripped ||= t.inside.red.thermostat !== 'wall'; });
    assert.ok(ripped, door + ': the thermostat still goes behind the red door');
  }
  const t = start(3);
  t.sebi(middle('bath'));
  assert.equal(allTargets({ x: 5.9, z: 6.2 }, facing({ x: 5.9, z: 6.2 }, buildPoint('barricade', undefined, undefined, RED.door)), { act: 3, items: t.snap().items, selected: 'scandura' })
    .some((o) => o.id === placeId('barricade', RED.door)), false, 'not the red door');
  t.board('bath');
  assert.ok(t.build().until);
  t.inside.snatch(t.session('alex'));
  assert.ok(t.build().done, 'the climb');
  const r = start(3);
  r.board('bath');
  (r.room as unknown as { redUse(s: Session, kind: string, id: string): void }).redUse(r.session('alex'), 'red', 'andrei');
  assert.ok(inRed(r.session('alex').pose) && r.build().done, 'the red room');
});

test('a dropped phone comes back into a boarded room; nothing is left shut', () => {
  const t = start();
  t.sebi(landmarks.patrol.hall);
  t.put('rada', middle('gaming'));
  t.board('gaming');
  t.room.disconnect('two');
  t.run(HZ);
  assert.equal(t.room.join('three', 'BOAR', t.two).ok, true);
  assert.equal(roomAt(t.session('rada').pose), 'gaming');
  t.run(ITEMS.barricadeTicks);
  assert.ok(t.build().done);
});

test('the jam waits for him, then holds 30 s; taken off its wall another way it is spent', () => {
  const t = start();
  const jam = () => t.inside.items.builds.get('jam')!;
  t.sebi(middle('sebi'));
  Object.assign(jam(), { n: 3, until: Number.MAX_SAFE_INTEGER });
  t.run(60 * HZ, () => { t.put('alex', landmarks.clothes); });
  if (t.inside.stat.on) assert.equal(jam().until, Number.MAX_SAFE_INTEGER, 'still armed');
  t.inside.round.temperature = 7;
  let tried = 0;
  t.run(60 * HZ, () => { if (!tried && jam().until !== Number.MAX_SAFE_INTEGER) { tried = t.snap().tick; assert.equal(jam().until, tried + ITEMS.jamTicks); assert.equal(t.inside.stat.on, true); } });
  assert.ok(tried, 'he tried');
  t.run(ITEMS.jamTicks);
  assert.ok(jam().done);
  const w = start();
  Object.assign(w.inside.items.builds.get('jam')!, { n: 3, until: Number.MAX_SAFE_INTEGER });
  w.inside.round.temperature = ACTS.horror;
  w.run(2);
  assert.ok(w.inside.items.builds.get('jam')!.done, 'the flip');
  assert.ok(mountPoint('sebi'));
});

test('one Zara lure a round, the magazine or the coupon', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const lures = new Items().things.filter((x) => x.kind === 'zara' || x.kind === 'cupon');
    assert.equal(lures.length, 1);
    seen.add(lures[0].kind);
  }
  assert.equal(seen.size, 2);
});

test('review: a plank begun on Andrei\'s door comes back at the flip, and the barricade works elsewhere', () => {
  const t = start();
  t.sebi(middle('kitchen'));
  t.part('andrei', 'scandura');
  t.part('andrei', 'cuie');
  assert.equal(t.build().n, 2);
  t.put('alex', landmarks.clothes);
  t.inside.round.temperature = ACTS.horror;
  t.run(2);
  assert.deepEqual([t.build().n, t.build().door], [0, undefined]);
  assert.deepEqual(t.snap().items!.things.filter((x) => ['scandura', 'cuie'].includes(x.kind) && !x.in).map((x) => [x.kind, roomAt(x)]).sort(), [['cuie', 'hall'], ['scandura', 'hall']]);
  t.board('bath2');
  assert.equal(t.build().door, 'bath2');
  assert.ok(t.build().until);
});

test('review: with the thermostat in their arms a player still breaks out; a second tap on PLACE does not use the next item', () => {
  const t = start();
  t.sebi(landmarks.patrol.hall);
  t.board('kitchen');
  t.put('rada', near('kitchen'), buildPoint('barricade', undefined, undefined, 'kitchen'));
  (t.session('rada') as { carrying?: string }).carrying = 'thermostat';
  let n = 0;
  while (!t.build().done && n++ < 9 * HZ) { t.hold('two', 'rada'); t.room.tick(); }
  assert.ok(Math.abs(n - ITEMS.breakTicks) <= 3, n / HZ + ' s');
  const s = start(), { p, at } = s.hallSide('gaming');
  s.put('alex', p, at);
  s.session('alex').items = ['scandura', 'moneda'];
  const tap = { kind: 'place', yaw: s.session('alex').pose.yaw, id: placeId('barricade', 'gaming'), slot: 0, item: 'scandura' } as const;
  s.room.use('one', tap);
  s.room.use('one', tap);
  assert.deepEqual([s.build().n, s.session('alex').items], [1, ['moneda']]);
  assert.equal(s.snap().items!.clank, undefined);
});
/** Inside `door`'s room, by the door. */
function near(door: string) {
  const at = buildPoint('barricade', undefined, undefined, door);
  for (let a = 0; a < 36; a++) { const p = { x: at.x + Math.cos(a / 18 * Math.PI) * .8, z: at.z + Math.sin(a / 18 * Math.PI) * .8 }; if (roomAt(p) === door && !blocked(p, DOORS)) return p; }
  throw new Error('no floor inside ' + door);
}
