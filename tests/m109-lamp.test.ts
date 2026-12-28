// M-109, floor 1: the coloured lamp: its three colours, the ways, the handle, the door, and the steps of the plush animals.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { handleSpot, Lamp } from '../server/puzzles.ts';
import { route } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import type { Plushes } from '../server/plush.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, LAMP, PLUSH } from '../shared/constants.ts';
import { FRONT_OPEN, onStairs, roomAt, walls, type Point } from '../shared/level/apartment.ts';
import { HANDLE_ROOMS, handlePlace, hoofPrints, lampFoot, lampSpot, palmPrints } from '../shared/level/lamp.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, distanceTo, targetsInView } from '../shared/level/motion.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { redPoints } from '../shared/level/red.ts';
import { createSteps } from '../shared/plush/steps.ts';
import type { PuzzleView, Snapshot } from '../shared/protocol.ts';
import { through } from './burst.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
type Session = { character: string; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { puzzle: Lamp; plush: Plushes; done?: number }; arrive(floor: number): void; closed: string[];
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: { coming: number } };
const face = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const DOOR = (() => { const p = handlePlace(); return { x: p.x - .25, z: p.z + .5 }; })();

function setup(characters = ['alex', 'rada']) {
  const room = new Room('LAMP');
  // (M-182: the rules without the story; with it he hardly comes by at all.)
  room.story = [];
  characters.forEach((c, i) => { room.join('p' + i, 'LAMP'); room.pick('p' + i, c); });
  room.start();
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.round.temperature = ACTS.horror;
  room.tick();
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  (session(characters[0]) as { carrying?: string }).carrying = 'thermostat';
  inside.leave(session(characters[0]), false);
  through(room);
  inside.arrive(1);
  inside.sebi.coming = 1e7;
  let seq = 0;
  const holds = new Set<string>();
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { characters.forEach((c, k) => room.input('p' + k, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq, breath: true, hold: holds.has(c), ...(holds.has(c) ? { on: 'fit:bath' } : {}) })); room.tick(); } };
  const place = (c: string, p: Point, at?: Point) => { session(c).pose = { x: p.x, z: p.z, yaw: at ? face(p, at) : 0 }; };
  const view = () => room.snapshot().stairs!.puzzle as Extract<PuzzleView, { kind: 'lamp' }>;
  const press = () => { room.use('p0', { kind: 'lamp', yaw: session(characters[0]).pose.yaw, id: 'lamp' }); tick(LAMP.pressTicks + 1); };
  return { room, inside, session, tick, place, view, press, holds, lamp: () => inside.climb!.puzzle };
}
/** Free floor beside the handle. */
const beside = (h: Point) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: h.x + .5 * Math.cos(k * Math.PI / 4), z: h.z + .5 * Math.sin(k * Math.PI / 4) })).find((p) => !blocked(p, [FRONT_OPEN]) && roomAt(p) === roomAt(h))!;

test('the whole floor alone: yellow to the door, blue to the handle, red to its place, 3 s of USE; the door stays open', () => {
  const t = setup(['alex']);
  assert.ok(t.inside.closed.includes('bath'));
  assert.deepEqual([t.view().colour, t.view().need, t.view().way], ['plain', 'yellow', undefined]);
  t.place('alex', lampFoot(), lampSpot());
  t.tick();
  t.press();
  assert.equal(t.view().colour, 'yellow');
  const way = t.view().way!;
  assert.ok(Math.hypot(way.at(-2)! / 100 - DOOR.x, way.at(-1)! / 100 - DOOR.z) < .4, 'to the door');
  t.place('alex', DOOR, handlePlace());
  t.tick();
  assert.equal(t.view().need, 'blue');
  t.room.use('p0', { kind: 'door', yaw: 0, id: 'bath' });
  assert.ok(t.inside.closed.includes('bath'), 'no handle');
  t.place('alex', lampFoot(), lampSpot());
  t.press();
  const { handle, way: palms } = t.view();
  assert.deepEqual(palms!.slice(-2), [Math.round(handle.x * 100), Math.round(handle.z * 100)]);
  t.place('alex', beside(handle), handle);
  t.room.use('p0', { kind: 'handle', yaw: t.session('alex').pose.yaw, id: 'handle' });
  t.tick();
  assert.deepEqual([t.view().handle.by, t.view().need, t.view().way], ['alex', 'red', undefined]);
  // In blue the door does not say where it goes.
  t.place('alex', DOOR, handlePlace());
  t.holds.add('alex');
  t.tick(LAMP.fitTicks + 5);
  assert.ok(!t.view().open);
  t.holds.clear();
  t.place('alex', lampFoot(), lampSpot());
  t.press();
  assert.equal(t.view().colour, 'red');
  t.place('alex', DOOR, handlePlace());
  t.tick();
  t.holds.add('alex');
  t.tick(LAMP.fitTicks - 5);
  assert.ok(!t.view().open, 'not before 3 s');
  assert.ok(t.room.snapshot().players[0].valve! > .8);
  t.tick(12);
  assert.ok(t.view().open && !t.inside.closed.includes('bath') && t.inside.climb!.done !== undefined);
  assert.equal(t.room.snapshot().stairs!.mistake, undefined);
});

test('only who has the handle can put it on; caught with it, it lies where they were and blue leads there', () => {
  const t = setup(), lamp = t.lamp();
  t.place('alex', DOOR, handlePlace());
  t.place('rada', { x: 7.9, z: 7 });
  t.tick();
  lamp.take('rada', t.room.snapshot().tick);
  lamp.colour = 'red';
  t.holds.add('alex');
  t.tick(LAMP.fitTicks + 5);
  assert.ok(!t.view().open);
  t.holds.clear();
  t.session('rada').ghost = true;
  lamp.colour = 'blue';
  t.tick();
  const { handle, way } = t.view();
  assert.equal(handle.by, undefined);
  assert.ok(Math.hypot(handle.x - 7.9, handle.z - 7) < .5 && !blocked(handle, t.inside.closed));
  assert.deepEqual(way!.slice(-2), [Math.round(handle.x * 100), Math.round(handle.z * 100)]);
});

test('a find in the hand does not get in the way of the lamp, the handle and the door', () => {
  const t = setup(['alex']);
  for (const kind of ['sclipici', 'lant'] as const) for (const target of ['lamp', 'handle', 'fit'] as const) assert.equal(pickedUse(kind, { kind: target }, lampFoot(), 0, t.room.snapshot()), undefined);
  assert.equal(pickedUse('sclipici', undefined, lampFoot(), 0, t.room.snapshot()), 'throw');
});

test('nothing opens the bathroom on the way up, before the lamp is there; and were it open, the handle still ends the floor', () => {
  const t = setup(['alex']), inside = t.inside as unknown as { locked: string[]; climb: { puzzle?: Lamp; done?: number } }, { puzzle } = inside.climb;
  inside.climb.puzzle = undefined;
  assert.ok(inside.locked.includes('bath'), 'on the stairs');
  inside.climb.puzzle = puzzle;
  assert.ok(inside.locked.includes('bath'));
  t.inside.closed = t.inside.closed.filter((id) => id !== 'bath');
  t.tick();
  Object.assign(puzzle!, { open: true });
  t.tick();
  assert.notEqual(inside.climb.done, undefined, 'the way up is free');
  assert.ok(!inside.locked.includes('bath'));
});

test('a phone put down with the handle in hand: the others get it after a while; alone it stays', () => {
  const calm = { hunted: false, closed: [] } as never, at = { x: 7.9, z: 7, yaw: 0, moved: 0 };
  for (const others of [[], [{ ...at, character: 'rada', moved: .05 }]]) {
    const l = new Lamp(0);
    l.take('alex', 1);
    for (let n = 1; n < LAMP.idleTicks + 5; n++) l.tick(n, [{ ...at, character: 'alex' }, ...others] as never, calm);
    assert.equal(l.handle.by, others.length ? undefined : 'alex');
  }
});

test('45 s with nothing new: the lamp fails and stands in the colour that helps; not while he hunts, and a ghost can do it at once', () => {
  const inHall = [{ character: 'alex', x: 7.9, z: 7, yaw: 0, moved: 0 }] as never, calm = { hunted: false, closed: [] } as never, hunted = { hunted: true, closed: [] } as never;
  const l = new Lamp(0);
  for (let n = 0; n < 2000; n++) l.tick(n, [], calm);
  assert.equal(l.colour, 'plain', 'nobody has come in');
  let n = 2000;
  for (const end = n + LAMP.helpTicks * 2; n < end; n++) l.tick(n, inHall, hunted);
  assert.equal(l.colour, 'plain');
  const from = n;
  while (l.colour === 'plain' && n < from + 2000) l.tick(n++, inHall, calm);
  assert.equal(l.colour, 'yellow');
  assert.ok(Math.abs(n - from - LAMP.helpTicks - LAMP.flickerTicks) < 5, String(n - from));
  assert.equal(l.help(n), false, 'it is the one they need already');
  assert.equal(l.press(n), false, 'that press was for the colour before');
  n += LAMP.settleTicks + LAMP.pressTicks;
  assert.ok(l.press(n));
  assert.equal(l.colour, 'blue');
  assert.ok(l.help(n));
  assert.equal(l.press(n + LAMP.pressTicks), true, 'a press goes before the failing');
  assert.equal((l.view() as Extract<PuzzleView, { kind: 'lamp' }>).flicker, undefined);
  assert.equal(l.press(n + LAMP.pressTicks + 1), false, 'two at once are one');
});

test('200 floors: the handle can be reached from the lamp, never in the same room twice running, every mark is on floor or wall', () => {
  let last: string | undefined;
  const rooms = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const l = new Lamp(0, Math.random, last as never), { room, x, z } = l.handle;
    assert.notEqual(room, last);
    rooms.add(last = room);
    assert.equal(roomAt({ x, z }), room);
    assert.ok(!blocked({ x, z }, [FRONT_OPEN]));
    assert.ok(beside({ x, z }), `${room} ${x} ${z}`);
    assert.ok(route(stairFoot, { x, z }).length);
    l.colour = 'blue';
    const way = (l.view() as Extract<PuzzleView, { kind: 'lamp' }>).way!, palms = palmPrints(way);
    assert.ok(palms.length > 3 && palms.length <= LAMP.prints);
    for (const p of palms) if (!p.normal[1]) assert.ok(walls.some((w) => distanceTo(p, w) < .02), JSON.stringify(p)); else assert.ok(!onStairs(p));
  }
  assert.equal(rooms.size, HANDLE_ROOMS.length);
  for (const room of HANDLE_ROOMS) assert.ok(handleSpot(room, lampFoot()), room);
  const l = new Lamp(0);
  l.colour = 'yellow';
  assert.ok(hoofPrints((l.view() as Extract<PuzzleView, { kind: 'lamp' }>).way!).length > 6);
});
const stairFoot = { x: 8, z: 9.6 };

test('the lamp is the first thing USE takes before its shelf, and nothing for who has their arms full', () => {
  const t = setup(['alex']), at = lampFoot(), stairs = { ...t.room.snapshot().stairs! };
  assert.equal(targetsInView(at, face(at, lampSpot()), { act: 3, stairs })[0].kind, 'lamp');
  assert.ok(!targetsInView(at, face(at, lampSpot()), { act: 3, stairs, carrying: 'thermostat' }).some((o) => o.kind === 'lamp'));
});

test('red wakes the animals without anybody in Sebi\'s room, and they walk faster', () => {
  const t = setup();
  t.place('alex', { x: 7.9, z: 7.5 }, { x: 7.9, z: 12 });
  t.place('rada', { x: 8, z: 8.2 }, { x: 8, z: 12 });
  t.tick(3 * HZ);
  const animals = () => t.room.snapshot().stairs!.plush!.animals;
  assert.ok(animals().every((a) => a.pose === 'sit'));
  let most = 0, was = animals();
  for (let i = 0; i < 60 * HZ; i++) {
    t.lamp().colour = 'red';
    t.tick();
    const now = animals();
    now.forEach((a, k) => { if (a.pose === 'walk' && was[k].pose === 'walk') most = Math.max(most, a.step - was[k].step); });
    was = now;
  }
  assert.ok(was.some((a) => a.pose !== 'sit'));
  assert.ok(most > PLUSH.speed / HZ * 1.3 && most <= PLUSH.speed * PLUSH.red / HZ + .003, String(most));
});

test('their steps: louder and quicker as they come, dead silent right behind you, gone when you look; far off they die away', () => {
  const t = setup(['alex']), shot = t.room.snapshot(), eye = { x: 7.95, z: 9.5, yaw: Math.PI };
  const heard: { at: number; volume: number }[] = [];
  let stops = 0, now = 0;
  const steps = createSteps((_, volume) => { heard.push({ at: now, volume }); return () => { stops++; }; });
  const state = (z: number, pose = 'walk') => ({ ...shot, stairs: { ...shot.stairs!, plush: { animals: [{ x: 7.95, z, yaw: 0, pose, turn: 0, nod: 0, step: 0 }] } } }) as Snapshot;
  const listen = (ms: number, s: Snapshot, e: typeof eye | null = eye) => { const from = heard.length; for (const end = now + ms; now < end; now += 16) steps(s, e ?? undefined, now); return heard.slice(from); };
  assert.equal(listen(2000, state(9.5 - PLUSH.stepsRange - .2)).length, 0);
  const far = listen(3000, state(9.5 - 5)), near = listen(3000, state(9.5 - 2.2));
  assert.ok(near.length > far.length * 1.3, `${far.length} ${near.length}`);
  assert.ok(near.at(-1)!.volume > far.at(-1)!.volume * 2);
  assert.equal(listen(2000, state(9.5 - PLUSH.stepsHush + .1)).length, 0, 'right behind');
  assert.ok(stops > 0, 'cut, not faded');
  listen(1000, state(9.5 - 4));
  assert.equal(listen(3000, state(9.5 - 4, 'stand')).length, 2, 'it dies away');
  listen(1000, state(9.5 - 4));
  assert.equal(listen(3000, state(9.5 - 4), { ...eye, yaw: 0 }).length, 0, 'seen');
  assert.equal(listen(3000, state(9.5 - 4), null).length, 0, 'a ghost, or hidden');
});
