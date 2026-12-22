import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { route } from '../server/navigation.ts';
import { HEAT, HZ, ITEMS } from '../shared/constants.ts';
import { doors, landmarks, mountPoint, roomAt, type Point } from '../shared/level/apartment.ts';
import { allTargets, BARRICADE_DOOR, buildPoint, containers, frontPoint, fusePoint, ITEM_KINDS, onTop, RECIPES, shutPoint, slotIn, SPAWNS, TOOLBOX, type ItemKind } from '../shared/level/items.ts';
import { blocked } from '../shared/level/motion.ts';
import { facing, world } from './places.ts';

// M-027: openable furniture, items, the 5-slot inventory, co-op builds, scissors.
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

test('every item has a place that exists; every build part spawns, and each build\'s parts are in different rooms', () => {
  const ids = new Set(containers.map((c) => c.id));
  assert.ok(ids.has(TOOLBOX));
  for (const kind of ITEM_KINDS) assert.ok(SPAWNS[kind].length > 0, kind);
  // Every place a part can spawn (inside a piece, or on top of one), in every combination the shuffle can draw:
  // a build's parts never all lie in one room (review M-027: only the first place was checked).
  const roomOf = (place: string) => containers.find((c) => c.id === place)?.room ?? roomAt(onTop(place, 0)!);
  for (const [build, parts] of Object.entries(RECIPES)) {
    const combos = parts.reduce<string[][]>((all, part) => all.flatMap((c) => SPAWNS[part].map((place) => [...c, roomOf(place)])), [[]]);
    for (const rooms of combos) assert.ok(new Set(rooms).size > 1, `${build}: all in ${rooms[0]}`);
  }
});

test('every piece of furniture opens from walkable floor in its room, and every item in it can then be picked up from there', () => {
  for (const c of containers) {
    const pose = before(c.id);
    assert.ok(!blocked(pose, []), `${c.id}: the floor in front is free`);
    assert.equal(roomAt(pose), c.room, c.id);
    assert.ok(route(landmarks.patrol.hall, pose).length > 0, `${c.id}: reachable`);
    const scene = { items: { open: [c.id], things: [], builds: [], tv: { living: false, sebi: false } } };
    assert.ok(allTargets(pose, pose.yaw, scene).some((t) => t.kind === 'open' && t.id === c.id), `${c.id} is a target`);
    for (let i = 0; i < 4; i++) {
      const at = slotIn(c, i, 4);
      // Somewhere along its front a player can stand and reach it.
      const thing = { id: 1, kind: 'zara' as const, in: c.id, ...at };
      const ok = [.45, .6, .75, .9].some((k) => {
        const stand = { x: at.x + c.front.x * k, z: at.z + c.front.z * k };
        return !blocked(stand, []) && allTargets(stand, facing(stand, at), { items: { ...scene.items, things: [thing] } })
          .some((t) => t.kind === 'pick');
      });
      assert.ok(ok, `${c.id}: slot ${i} of 4 reachable`);
    }
  }
});

test('open, shut, slam: a quick shut is a slam Sebi hears (any act); items show only when open; at most 5 in the inventory', () => {
  const t = start();
  const fridge = before('fridge');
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
  alex.items = ['zara', 'cupon', 'ceai', 'banda'];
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
  alex.items = ['ciocan'];
  t.place('alex', landmarks.patrol.hall);
  t.use('alex', 'discard', 'ciocan', 0);
  assert.deepEqual(alex.items, []);
  const dropped = t.view().things.find((x) => x.kind === 'ciocan' && !x.in)!;
  assert.ok(dropped, 'on the floor');
  assert.ok(t.inside.noises.some((n) => n.kind === 'drop'));
  assert.equal(t.view().drop?.x, dropped.x);
  rada.items = [];
  const stand = { x: dropped.x, z: dropped.z + .6 };
  t.place('rada', stand, dropped);
  t.use('rada', 'pick', String(dropped.id));
  assert.deepEqual(rada.items, ['ciocan']);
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

test('the coupon pulls him for 12 s (I2); the remote turns the living-room TV on: a lure he switches off (I10)', () => {
  const t = start();
  const alex = t.session('alex');
  alex.items = ['telecomanda'];
  t.place('alex', landmarks.patrol.hall);
  t.use('alex', 'item', 'telecomanda', 0);
  assert.equal(t.view().tv.living, false, 'only in the living room');
  t.place('alex', landmarks.patrol.living);
  t.use('alex', 'item', 'telecomanda', 0);
  assert.equal(t.view().tv.living, true);
  assert.deepEqual(alex.items, ['telecomanda'], 'the remote stays');
  t.place('alex', landmarks.patrol.bath2);
  assert.ok(t.until(() => t.sebi().say?.id === 'I10', 60 * HZ), 'I10');
  assert.ok(t.until(() => !t.view().tv.living, 10 * HZ), 'switched off');
  assert.equal(roomAt(t.sebi()), 'living');
  alex.items = ['cupon'];
  t.place('alex', landmarks.patrol.hall, landmarks.patrol.living);
  const thrown = t.inside.round.elapsed;
  t.use('alex', 'item', 'cupon', 0);
  t.place('alex', landmarks.patrol.bath2);
  assert.ok(t.until(() => t.sebi().say?.id === 'I2', 90 * HZ), `I2 (thrown at ${thrown})`);
  const said = t.inside.round.elapsed;
  assert.ok(t.until(() => !t.view().things.some((x) => x.kind === 'cupon' && !x.in), 20 * HZ));
  assert.ok(Math.abs(t.inside.round.elapsed - said - (ITEMS.couponTicks - 1)) <= 1);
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

test('the sweater cancels the sweater penalty; the head torch shows in the snapshot; scissors cut the tape in 1 s', () => {
  const t = start();
  const alex = t.session('alex');
  alex.items = ['pulover', 'lanterna'];
  t.use('alex', 'item', 'pulover', 0);
  assert.equal(alex.items.length, 2, 'no sweater on: nothing');
  alex.sweaterUntil = t.inside.round.elapsed + 20 * HZ;
  t.use('alex', 'item', 'pulover', 0);
  assert.deepEqual(alex.items, ['lanterna']);
  assert.equal(alex.sweaterUntil, undefined);
  assert.equal(t.room.snapshot().players.find((p) => p.character === 'alex')!.torch, true);
  // Tape on the thermostat in Sebi's room; scissors in the inventory.
  Object.assign(t.inside.stat, { room: 'sebi', on: false, tape: HEAT.untapeTicks });
  alex.items = ['foarfeca'];
  const stand = landmarks.thermostat, dial = mountPoint('sebi');
  t.place('alex', stand, dial);
  let ticks = 0;
  for (; ticks < 3 * HZ && t.inside.stat.tape > 0; ticks++) {
    t.room.input('one', { x: 0, z: 0, yaw: alex.pose.yaw, seq: ticks + 1, hold: true } as never);
    t.room.tick();
  }
  assert.ok(ticks <= HEAT.scissorsTicks + 1, `cut in ${ticks} ticks`);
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

test('builds: only N/total shows; a wrong part clanks (Sebi hears) and stays; the right order completes it', () => {
  const t = start();
  const alex = t.session('alex');
  const at = buildPoint('barricade');
  const hall = { x: at.x + .7, z: at.z };
  assert.equal(roomAt(hall), 'hall');
  t.place('alex', hall, at);
  alex.items = ['cuie', 'scandura', 'ciocan', 'ciorapi'];
  const spot = () => t.view().builds.find((b) => b.id === 'barricade')!;
  assert.deepEqual(Object.keys(spot()).sort(), ['id', 'n', 'total'], 'nothing but the count');
  // M-054: a right part too early makes no noise; one that does not belong there clanks.
  t.use('alex', 'place', 'barricade', 0);
  assert.equal(spot().n, 0);
  assert.ok(!t.inside.noises.some((n) => n.kind === 'clank'), 'no clank');
  t.use('alex', 'place', 'barricade', 3);
  assert.ok(t.inside.noises.some((n) => n.kind === 'clank'), 'clank');
  assert.deepEqual(alex.items, ['cuie', 'scandura', 'ciocan', 'ciorapi'], 'the wrong part stays');
  t.use('alex', 'place', 'barricade', 1);
  assert.equal(spot().n, 1);
  t.use('alex', 'place', 'barricade', 0);
  t.use('alex', 'place', 'barricade', 0);
  assert.equal(spot().n, 3);
  assert.ok(spot().until, 'active');
  assert.ok(t.room.snapshot().closed.includes(BARRICADE_DOOR), 'shut');
  // A player cannot open it either while it holds (review M-027: it used to open from the hall).
  const door = doors.find((x) => x.id === BARRICADE_DOOR)!.box;
  t.place('alex', hall, { x: door.x + door.w / 2, z: door.z + door.d / 2 });
  t.inside.noises.length = 0;
  t.use('alex', 'door', BARRICADE_DOOR);
  assert.ok(t.room.snapshot().closed.includes(BARRICADE_DOOR), 'still shut for players');
  // A working spot takes nothing more and makes no (silent) clank Sebi would hear.
  alex.items = ['scandura'];
  t.place('alex', hall, at);
  t.use('alex', 'place', 'barricade', 0);
  assert.ok(!t.inside.noises.some((n) => n.kind === 'clank'), 'no clank at a holding barricade');
  assert.deepEqual(alex.items, ['scandura']);
});

test('a barricaded door holds Sebi out for 45 s', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  const d = doors.find((x) => x.id === BARRICADE_DOOR)!.box;
  Object.assign((sebi as unknown as { pose: Pose }).pose, { x: d.x + d.w / 2 + 1.2, z: d.z + d.d / 2 });
  const closed = [BARRICADE_DOOR];
  const w = world({ round, closed, dark: [], players: [], locked: [BARRICADE_DOOR] });
  (sebi as unknown as { travel(s: string, p: Point): void }).travel('Routine', landmarks.patrol.gaming);
  for (let i = 0; i < 20 * HZ; i++) { round.tick({ radiators: 0, windows: 0, away: false }); sebi.tick(w); }
  assert.notEqual(roomAt(sebi.snapshot()), 'gaming', 'still outside');
  assert.ok(closed.includes(BARRICADE_DOOR), 'he did not open it');
});

test('the jam: he cannot switch the thermostat off; the bleed doubles the living-room radiator; the trap slips him 5 s', () => {
  const t = start();
  const inner = t.room as unknown as { heatControls(): { jammed?: boolean }; heaters: number; open: string[];
    items: { builds: Map<string, { n: number; until?: number; done?: boolean }> } };
  inner.items.builds.get('jam')!.until = t.inside.round.elapsed + ITEMS.jamTicks;
  assert.equal(inner.heatControls().jammed, true);
  inner.open.push('living');
  const plain = inner.heaters;
  inner.items.builds.get('bleed')!.done = true;
  assert.equal(inner.heaters, plain + ITEMS.bleed - 1);
  // Trap set: Sebi stepping onto it stands 5 s.
  inner.items.builds.get('trap')!.until = Number.MAX_SAFE_INTEGER;
  const trap = buildPoint('trap');
  const pose = (t.room as unknown as { sebi: { pose: Pose; path: Point[] } }).sebi;
  Object.assign(pose.pose, { x: trap.x + .3, z: trap.z });
  pose.path = [];
  t.room.tick();
  const was = { x: t.sebi().x, z: t.sebi().z };
  for (let i = 0; i < ITEMS.slipTicks - 2; i++) t.room.tick();
  assert.ok(Math.hypot(t.sebi().x - was.x, t.sebi().z - was.z) < 1e-6, 'slipped and down');
  assert.equal(inner.items.builds.get('trap')!.done, true, 'used once');
});

test('review M-027: with the gaming room barricaded, Sebi walking past its door from bath2 to his room does not stop there', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  Object.assign((sebi as unknown as { pose: Pose }).pose, { ...landmarks.patrol.bath2 });
  const w = world({ round, closed: [BARRICADE_DOOR], dark: [], players: [], locked: [BARRICADE_DOOR] });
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
  alex.items = ['ciocan', 'siguranta'];
  t.place('alex', landmarks.patrol.hall);
  (t.room as unknown as { spill(s: Session): void }).spill(alex);
  assert.deepEqual(alex.items, []);
  const floor = t.view().things.filter((x) => !x.in && (x.kind === 'ciocan' || x.kind === 'siguranta'));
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
    const items = { open: [c.id], things, builds: [], tv: { living: false, sebi: false } };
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
