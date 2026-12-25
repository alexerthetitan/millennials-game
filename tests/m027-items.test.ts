import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { route } from '../server/navigation.ts';
import { HZ, ITEMS } from '../shared/constants.ts';
import { doors, landmarks, mountPoint, roomAt, type Point, livingScreen } from '../shared/level/apartment.ts';
import { allTargets, containers, frontPoint, fusePoint, isTop, itemPlaces, shutPoint, slotIn, TOOLBOX, type ItemKind } from '../shared/level/items.ts';
import { blocked } from '../shared/level/motion.ts';
import { facing, world } from './places.ts';

/** The door these tests hold shut. */
const SHUT_DOOR = 'gaming';
// M-027: openable furniture, items, the 5-slot inventory, and what Sebi makes of them.
const code = 'ITEM';
type Pose = { x: number; z: number; yaw: number };
type Session = { character: string | null; pose: Pose; items?: ItemKind[]; sweaterUntil?: number; input?: unknown };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; dark: string[]; noises: { kind: string }[];
  items: { tvSince?: number; things: { id: number; kind: string; thrownAt?: number }[] }; stat: { room: string; on: boolean; tape: number } };

function start() {
  const room = new Room(code, undefined, { ejects: false, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) {
    room.join(socket, code);
    room.pick(socket, character);
  }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const socketOf = { alex: 'one', rada: 'two' } as const;
  const place = (c: 'alex' | 'rada', at: Point & { yaw?: number }, look?: Point) => {
    const s = session(c);
    s.pose = { ...s.pose, ...at, yaw: look ? facing(at, look) : at.yaw ?? s.pose.yaw };
  };
  const use = (c: 'alex' | 'rada', kind: Parameters<Room['use']>[1]['kind'], id?: string, slot?: number) =>
    room.use(socketOf[c], { kind, yaw: session(c).pose.yaw, id, slot });
  const view = () => room.snapshot().items!;
  const sebi = () => room.snapshot().sebi!;
  const until = (done: () => boolean, max = 60 * HZ) => {
    for (let i = 0; i < max; i++) { room.tick(); if (done()) return true; }
    return false;
  };
  return { room, inside, session, place, use, view, sebi, until };
}

/** Free floor in front of a container, facing its front. */
function before(id: string): Pose {
  const c = containers.find((x) => x.id === id)!;
  const p = frontPoint(c), f = { x: p.x + c.front.x * .45, z: p.z + c.front.z * .45 };
  return { ...f, yaw: Math.atan2(c.front.x, c.front.z) };
}

test('every place an item may be in exists, and there is room for all of them', () => {
  assert.ok(containers.some((c) => c.id === TOOLBOX));
  assert.ok(itemPlaces().every((place) => isTop(place) || containers.some((c) => c.id === place)));
  assert.ok(itemPlaces().length * 2 >= 24);
});

test('every piece of furniture opens from walkable floor in its room, and every item in it can then be picked up from there', () => {
  for (const c of containers) {
    const pose = before(c.id);
    assert.ok(!blocked(pose, []), `${c.id}: the floor in front is free`);
    assert.equal(roomAt(pose), c.room, c.id);
    assert.ok(route(landmarks.patrol.hall, pose).length > 0, `${c.id}: reachable`);
    const scene = { items: { open: [c.id], things: [], tv: { living: false } } };
    assert.ok(allTargets(pose, pose.yaw, scene).some((t) => t.kind === 'open' && t.id === c.id), `${c.id} is a target`);
    for (let i = 0; i < 4; i++) {
      const at = slotIn(c, i, 4);
      // Somewhere along its front a player can stand and reach it.
      const thing = { id: 1, kind: 'zara' as const, in: c.id, ...at };
      const mid = frontPoint(c);
      const ok = [.45, .6, .75, .9].flatMap((k) => [at, mid].map((p) => ({ x: p.x + c.front.x * k, z: p.z + c.front.z * k }))).some((stand) => {
        return !blocked(stand, []) && allTargets(stand, facing(stand, at), { items: { ...scene.items, things: [thing] } })
          .some((t) => t.kind === 'pick');
      });
      assert.ok(ok, `${c.id}: slot ${i} of 4 reachable`);
    }
  }
});

test('open, shut, slam: a quick shut is a slam Sebi hears (any act); items show only when open; at most 5 in the inventory', () => {
  const t = start();
  t.room.scares.on = false; // M-129: no cockroaches out of the drawer here.
  const fridge = before('fridge');
  t.inside.closed.push('kitchen'); // M-100: with the door open it is shut first
  t.place('alex', fridge);
  t.use('alex', 'open', 'fridge');
  assert.deepEqual(t.view().open, ['fridge']);
  t.inside.round.tick({ radiators: 0, windows: 0, away: false });
  t.use('alex', 'open', 'fridge');
  assert.deepEqual(t.view().open, []);
  assert.equal(t.view().slam?.id, 'fridge', 'a slam');
  assert.ok(t.inside.noises.some((n) => n.kind === 'slam'), 'Sebi can hear it');
  // A slow shut is quiet.
  t.use('alex', 'open', 'fridge');
  for (let i = 0; i < ITEMS.slamTicks + 2; i++) t.room.tick();
  const slams = t.view().slam?.tick;
  t.use('alex', 'open', 'fridge');
  assert.equal(t.view().slam?.tick, slams, 'no new slam');
  // Shut: its items are not targets.
  const alex = t.session('alex');
  alex.items = [];
  const things = () => t.view().things.filter((x) => x.in === 'kitchenCounter');
  t.place('alex', before('kitchenCounter'));
  assert.ok(!allTargets(alex.pose, alex.pose.yaw, { items: t.view() }).some((x) => x.kind === 'pick' && things().some((y) => String(y.id) === x.id)));
  // Fill the inventory to 5 from the flat, then a sixth does nothing.
  alex.items = ['zara', 'haine', 'lant', 'siguranta'];
  t.use('alex', 'open', 'kitchenCounter');
  const counter = containers.find((c) => c.id === 'kitchenCounter')!;
  const inDrawer = things().length;
  for (const thing of things()) {
    const stand = { x: thing.x + counter.front.x * .75, z: thing.z + counter.front.z * .75 };
    t.place('alex', stand, thing);
    t.use('alex', 'pick', String(thing.id));
  }
  assert.equal(alex.items.length, Math.min(ITEMS.slots, 4 + inDrawer), 'never more than 5');
  assert.equal(things().length, Math.max(0, inDrawer - 1), 'the rest stay in the drawer');
});

test('drop: a long press puts the item on the floor (a noise); someone else can pick it up', () => {
  const t = start();
  const alex = t.session('alex'), rada = t.session('rada');
  alex.items = ['cheie'];
  t.place('alex', landmarks.patrol.hall);
  t.use('alex', 'discard', 'cheie', 0);
  assert.deepEqual(alex.items, []);
  const dropped = t.view().things.find((x) => x.kind === 'cheie' && !x.in && x.y < .1)!;
  assert.ok(dropped, 'on the floor');
  assert.ok(t.inside.noises.some((n) => n.kind === 'drop'));
  assert.equal(t.view().drop?.x, dropped.x);
  rada.items = [];
  const stand = { x: dropped.x, z: dropped.z + .6 };
  t.place('rada', stand, dropped);
  t.use('rada', 'pick', String(dropped.id));
  assert.deepEqual(rada.items, ['cheie']);
});

test('the magazine: thrown, it pulls him; he reads it 8 s (I1) and keeps it', () => {
  const t = start();
  const alex = t.session('alex');
  alex.items = ['zara'];
  t.place('alex', landmarks.patrol.hall, landmarks.patrol.living);
  t.use('alex', 'item', 'zara', 0);
  const thing = t.view().things.find((x) => x.kind === 'zara' && !x.in && x.y < .1);
  assert.ok(thing, 'on the floor');
  t.place('alex', landmarks.patrol.bath2);
  assert.ok(t.until(() => t.sebi().lure?.kind === 'zara', 20 * HZ), 'pulled');
  assert.ok(t.until(() => t.sebi().say?.id === 'I1', 40 * HZ), 'reads it (I1)');
  const said = t.inside.round.elapsed;
  assert.ok(t.until(() => !t.view().things.some((x) => x.id === thing!.id), 20 * HZ));
  assert.ok(Math.abs(t.inside.round.elapsed - said - (ITEMS.zaraTicks - 1)) <= 1, `${(t.inside.round.elapsed - said) / HZ} s`);
});

test('USE turns the living-room TV on (M-121): a lure he switches off (I10)', () => {
  const t = start();
  t.place('alex', landmarks.patrol.hall);
  t.use('alex', 'tv', 'living');
  assert.equal(t.view().tv.living, false, 'only at the TV');
  t.place('alex', { x: 9.5, z: 2.9 }, livingScreen());
  t.use('alex', 'tv', 'living');
  assert.equal(t.view().tv.living, true);
  t.place('alex', landmarks.patrol.bath2);
  assert.ok(t.until(() => t.sebi().say?.id === 'I10', 60 * HZ), 'I10');
  assert.ok(t.until(() => !t.view().tv.living, 10 * HZ), 'switched off');
  assert.equal(roomAt(t.sebi()), 'living');
});

test('his clothes: folded (I3 after), and his next check is his own room', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  const lures = [{ kind: 'clothes' as const, id: '1', ...landmarks.patrol.hall, since: 0 }];
  const w = world({ round, closed: [], dark: [], players: [], lures, fix: (l) => { lures.splice(lures.indexOf(l as never), 1); } });
  let folded = false;
  for (let i = 0; i < 60 * HZ && !folded; i++) {
    round.tick({ radiators: 0, windows: 0, away: false });
    sebi.tick(w);
    folded = sebi.snapshot().say?.id === 'I3';
  }
  assert.ok(folded, 'I3');
  assert.equal((sebi as unknown as { ownRoomNext: boolean }).ownRoomNext, true);
});

test('the fuse: at the box in the hall, every light on for 10 s and Sebi stands stunned; once', () => {
  const t = start();
  const alex = t.session('alex');
  t.inside.dark.push('living', 'kitchen');
  alex.items = ['siguranta'];
  const fuse = fusePoint();
  t.place('alex', landmarks.patrol.living);
  t.use('alex', 'item', 'siguranta', 0);
  assert.deepEqual(alex.items, ['siguranta'], 'not at the box');
  t.place('alex', { x: fuse.x + .7, z: fuse.z }, fuse);
  assert.equal(roomAt(alex.pose), 'hall');
  t.room.tick();
  const was = { x: t.sebi().x, z: t.sebi().z };
  t.use('alex', 'item', 'siguranta', 0);
  assert.deepEqual(alex.items, []);
  assert.deepEqual(t.room.snapshot().dark, []);
  for (let i = 0; i < ITEMS.stunTicks - 2; i++) t.room.tick();
  assert.ok(Math.hypot(t.sebi().x - was.x, t.sebi().z - was.z) < 1e-6, 'stunned');
  for (let i = 0; i < ITEMS.fuseTicks; i++) t.room.tick();
  assert.deepEqual(t.room.snapshot().dark.sort(), ['kitchen', 'living'], 'the lights go back');
});

test('tea: handed to him he sits down for 15 s (I4)', () => {
  const t = start();
  const alex = t.session('alex');
  alex.items = ['ceai'];
  t.room.tick();
  const s = t.sebi();
  t.place('alex', { x: s.x + .8, z: s.z }, s);
  t.use('alex', 'item', 'ceai', 0);
  assert.deepEqual(alex.items, []);
  t.room.tick();
  assert.equal(t.sebi().state, 'Tea');
  assert.equal(t.sebi().cycle?.phase, 'release');
  assert.ok(Math.abs(t.sebi().cycle!.left - ITEMS.teaTicks / HZ) <= 1);
  assert.ok(t.room.snapshot().sebi!.say?.id === 'I4');
});

test('a door held shut keeps Sebi out', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  const d = doors.find((x) => x.id === SHUT_DOOR)!.box;
  Object.assign((sebi as unknown as { pose: Pose }).pose, { x: d.x + d.w / 2 + 1.2, z: d.z + d.d / 2 });
  const closed = [SHUT_DOOR];
  const w = world({ round, closed, dark: [], players: [], locked: [SHUT_DOOR] });
  (sebi as unknown as { travel(s: string, p: Point): void }).travel('Routine', landmarks.patrol.gaming);
  for (let i = 0; i < 20 * HZ; i++) { round.tick({ radiators: 0, windows: 0, away: false }); sebi.tick(w); }
  assert.notEqual(roomAt(sebi.snapshot()), 'gaming', 'still outside');
  assert.ok(closed.includes(SHUT_DOOR), 'he did not open it');
});

test('review M-027: with the gaming room held shut, Sebi walking past its door from bath2 to his room does not stop there', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  Object.assign((sebi as unknown as { pose: Pose }).pose, { ...landmarks.patrol.bath2 });
  const w = world({ round, closed: [SHUT_DOOR], dark: [], players: [], locked: [SHUT_DOOR] });
  // His own room: the route runs along the hall past the gaming door (the reviewer's probe froze him there).
  (sebi as unknown as { travel(s: string, p: Point): void }).travel('Routine', landmarks.patrol.sebi);
  let arrived = false;
  for (let i = 0; i < 30 * HZ && !arrived; i++) {
    round.tick({ radiators: 0, windows: 0, away: false });
    sebi.tick(w);
    arrived = roomAt(sebi.snapshot()) === 'sebi';
  }
  assert.ok(arrived, `reached his room (at ${JSON.stringify(sebi.snapshot())})`);
});

test('review M-027: a ghost drops everything it carried; a thrown lure cannot be picked back up; tea is not handed through a wall', () => {
  const t = start();
  const alex = t.session('alex');
  // Spill (what a ghost or a dropped phone does): the bag lands on the floor, for the others.
  alex.items = ['cheie', 'siguranta'];
  t.place('alex', landmarks.patrol.hall);
  const before = new Set(t.view().things.map((x) => x.id));
  (t.room as unknown as { spill(s: Session): void }).spill(alex);
  assert.deepEqual(alex.items, []);
  const floor = t.view().things.filter((x) => !before.has(x.id) && (x.kind === 'cheie' || x.kind === 'siguranta'));
  assert.equal(floor.length, 2);
  for (const x of floor) assert.equal(roomAt(x), 'hall');
  // A thrown magazine stays a lure: no pick target, and the server refuses the pick.
  alex.items = ['zara'];
  t.place('alex', { ...landmarks.patrol.hall, yaw: 0 });
  t.use('alex', 'item', 'zara', 0);
  const thrown = t.view().things.find((x) => x.kind === 'zara' && x.thrown)!;
  assert.ok(thrown, 'thrown, marked as such');
  t.place('alex', { x: thrown.x, z: thrown.z + .5 }, thrown);
  t.use('alex', 'pick', String(thrown.id));
  assert.deepEqual(alex.items, [], 'not picked back up');
  // Tea through a wall: Sebi in the next room, 1.2 m away behind the wall.
  const s = (t.room as unknown as { sebi: { pose: Pose; path: Point[] } }).sebi;
  const tea = mountPoint('sebi');
  alex.items = ['ceai'];
  Object.assign(s.pose, { x: tea.x, z: tea.z + .5 });
  s.path = [];
  const other = { x: s.pose.x, z: s.pose.z - 1.2 };
  if (roomAt(other) !== roomAt(s.pose) && !blocked(other, [])) {
    t.place('alex', other, s.pose);
    t.use('alex', 'item', 'ceai', 0);
    assert.deepEqual(alex.items, ['ceai'], 'not through the wall');
  }
});

test('review M-027: a light switched by hand while the fuse is in keeps that choice when it runs out', () => {
  const t = start();
  const alex = t.session('alex');
  const fuse = fusePoint();
  t.inside.dark.push('kitchen', 'living');
  alex.items = ['siguranta'];
  const stand = { x: fuse.x + .6, z: fuse.z };
  t.place('alex', roomAt(stand) === 'hall' ? stand : { x: fuse.x - .6, z: fuse.z }, fuse);
  t.use('alex', 'item', 'siguranta', 0);
  assert.deepEqual(t.inside.dark, [], 'lights on');
  // Meanwhile by hand: the bathroom light off (it was on before), the kitchen's off and on again (it was dark before).
  const lit = (t.room as unknown as { items: { fuse: { lit: string[] } } }).items.fuse.lit;
  lit.push('bath', 'kitchen');
  (t.inside.dark as string[]).push('bath');
  for (let i = 0; i <= ITEMS.fuseTicks; i++) t.room.tick();
  assert.deepEqual([...t.inside.dark].sort(), ['bath', 'living'], 'the hand wins: bath dark, kitchen lit; living back to dark');
});

test('tester M-027: an open piece with items in it can still be shut (aim left of its middle); its items are picked on the right', () => {
  const bad: string[] = [];
  for (const c of containers) {
    const things = [0, 1, 2].map((i) => ({ id: i + 1, kind: 'zara' as const, in: c.id, ...slotIn(c, i, 3) }));
    const items = { open: [c.id], things, tv: { living: false } };
    const mid = frontPoint(c);
    const stands = [.45, .6, .75, .9].map((k) => ({ x: mid.x + c.front.x * k, z: mid.z + c.front.z * k })).filter((p) => !blocked(p, []));
    const ok = stands.some((stand) => {
      const shut = allTargets(stand, facing(stand, shutPoint(c)), { items })[0];
      const pick = allTargets(stand, facing(stand, things[1]), { items })[0];
      return shut?.kind === 'open' && shut.id === c.id && pick?.kind === 'pick';
    });
    if (!ok) bad.push(c.id);
  }
  assert.deepEqual(bad, []);
});
