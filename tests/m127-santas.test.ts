// M-127: the building's door under floor 0 and the film of the Santas: who can get there, what stands still, once per game, and what a
// room without scares or flashing lights sees.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { climb } from '../scripts/climb.ts';
import { Room } from '../server/room.ts';
import { ACTS, CHARACTERS, HZ, ITEMS, SANTAS, SNATCH, SWEEP, type Character } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { onStairs, WELL } from '../shared/level/apartment.ts';
import { targetsInView } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { heightOn } from '../shared/level/stairs.ts';
import { carolOn, isBelow, loudness, STREET, veil } from '../shared/santas/story.ts';
import { through } from './burst.ts';

const EAST = -Math.PI / 2;
interface Seat { character: Character; pose: { x: number; z: number; yaw: number }; carrying?: string; hidden?: string; ghost?: boolean; items?: string[] }
interface Inside { round: { temperature: number; elapsed: number }; sessions: Map<string, Seat>; red: Record<string, unknown>;
  sebi: { coming: number }; items: { things: { kind: string; x: number; z: number; in?: string }[] }; leave(s: Seat, creak: boolean): void }
/** Floor 0, the snatch is over. */
function start(who: readonly Character[] = CHARACTERS) {
  const room = new Room('SANTAS', { random: () => .4 } as never);
  who.forEach((c, i) => { room.join('p' + i, 'SANTAS'); room.pick('p' + i, c); });
  room.start();
  const t = room as unknown as Inside, seat = (c: Character) => [...t.sessions.values()].find((s) => s.character === c)!, socket = (c: Character) => 'p' + who.indexOf(c);
  t.round.temperature = ACTS.horror;
  room.tick();
  t.red = { ...t.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  Object.assign(seat(who[0]), { carrying: 'thermostat', pose: { ...redPoints.entry, yaw: 0 } });
  t.leave(seat(who[0]), false);
  through(room);
  const run = (n: number) => { for (let i = 0; i < n; i++) room.tick(); };
  run(SNATCH.stillTicks + 1);
  let seq = 0;
  const g = { room, t, seat, socket, run, view: () => room.snapshot().stairs!,
    put(c: Character, x: number, z: number) { seat(c).pose = { x, z, yaw: EAST }; },
    /** Walks `c` towards x, z for `n` ticks, as their phone would. */
    walk(c: Character, x: number, z: number, n = 60) {
      for (let i = 0; i < n; i++) {
        const p = seat(c).pose, d = Math.hypot(x - p.x, z - p.z);
        room.input(socket(c), { x: d < .05 ? 0 : (x - p.x) / d, z: d < .05 ? 0 : (z - p.z) / d, yaw: EAST, seq: ++seq });
        room.tick();
      }
      room.input(socket(c), { x: 0, z: 0, yaw: EAST, seq: ++seq });
    },
    open(c: Character) { g.put(c, STREET.x - .4, STREET.z); room.use(socket(c), { kind: 'entrance', id: 'street', yaw: EAST }); } };
  return g;
}

test('every opening, the rest and the sound are there, for the TV and the phones', () => {
  for (const dir of ['', 'phone/']) for (const name of [...CHARACTERS.map((c) => 'open-' + c), 'rest']) assert.ok(existsSync(new URL(`../shared/santas/film/${dir}${name}.mp4`, import.meta.url)), dir + name);
  assert.ok(existsSync(new URL('../shared/santas/film/sound.m4a', import.meta.url)));
});

test('the flight down is walked to the door, half a floor below, and not on to the cellar', () => {
  const g = start();
  g.put('rada', 9.8, STREET.z);
  g.walk('rada', STREET.x - .3, STREET.z);
  const p = { ...g.seat('rada').pose };
  assert.ok(isBelow(p) && p.x > WELL.x + WELL.run, 'on the half-landing');
  assert.ok(Math.abs(heightOn(p, g.view(), 'rada') - STREET.y) < .01);
  g.walk('rada', p.x, WELL.middle - .5);
  // M-192: the floor beside the door is free, as low as the door; the cellar's steps are behind a wall.
  const beside = { ...g.seat('rada').pose };
  assert.ok(beside.z < WELL.middle - .4 && isBelow(beside) && Math.abs(heightOn(beside, g.view(), 'rada') - STREET.y) < .01);
  g.walk('rada', WELL.x, WELL.middle - .6);
  assert.ok(g.seat('rada').pose.x > WELL.x + WELL.run, 'nobody gets into the cellar');
  for (const z of [WELL.middle - .1, WELL.middle - .25, WELL.middle - 1.2]) { g.walk('rada', WELL.x, z); assert.ok(g.seat('rada').pose.x > WELL.x + WELL.run - .4, `corner ${z}`); g.walk('rada', p.x, WELL.middle - .5); }
  assert.ok(!g.view().gate, 'they are still down there');
  g.walk('rada', p.x, STREET.z);
  g.walk('rada', 9.8, STREET.z);
  assert.ok(!isBelow(g.seat('rada').pose), 'and back up');
  assert.equal(targetsInView({ ...p, z: STREET.z }, EAST, { stairs: g.view() } as never)[0]?.kind, 'entrance');
});

test('a phone that dropped at the door and comes back during the walk up is on the landing, and turns nothing over', () => {
  const g = start(['alex', 'rada']);
  g.put('alex', 9.7, 11.37);
  g.put('rada', STREET.x - .4, STREET.z);
  g.run(1);
  g.room.disconnect(g.socket('rada'));
  for (let i = 0; i < 60 && !g.view().walk; i++) g.walk('alex', 11, 11.37, 1);
  assert.ok(g.view().walk);
  assert.ok(g.seat('rada').pose.x < WELL.x, 'on the landing');
  g.room.join('back', 'SANTAS'); g.room.pick('back', 'rada');
  g.run(5);
  assert.deepEqual([g.view().floor, !!g.view().walk?.turned], [0, false]);
});

test('the way up waits for whoever is down there', () => {
  const g = start();
  CHARACTERS.forEach((c, i) => g.put(c, 8.2 + i * .45, 12.6));
  g.run(1);
  assert.ok(g.view().gate);
  g.put('klax', 12, STREET.z);
  g.run(1);
  assert.deepEqual([g.view().gate, g.view().here, g.view().walk], [false, 3, undefined]);
  g.walk('klax', 9.7, STREET.z);
  assert.ok(g.view().gate, 'back up: it is free again');
});

test('USE plays it for all: the one at the door is in it, nothing moves or changes while it is on', () => {
  const g = start(), { t } = g;
  g.seat('klax').ghost = true;
  g.seat('alex').hidden = 'sebiCurtain';
  // Below 16 °C it never cools.
  t.round.temperature = 19;
  const stood = (['alex', 'rada'] as const).map((c) => ({ ...g.seat(c).pose }));
  g.open('marica');
  const first = g.room.snapshot();
  assert.equal(first.stairs!.santas!.by, 'marica');
  assert.ok(carolOn(first.stairs!.santas, first.tick));
  // M-188: everybody stays where they were, the one at the door too.
  assert.deepEqual((['alex', 'rada'] as const).map((c) => ({ ...g.seat(c).pose })), stood);
  assert.equal(g.seat('alex').hidden, 'sebiCurtain');
  assert.ok(isBelow(g.seat('marica').pose));
  // What goes on by itself: Sebi, who has a way to go, a door that swings, a thing in the air, the heat.
  const still = () => { const { players, sebi, closed, items } = g.room.snapshot(); return { places: players.map((p) => [p.x, p.z]), sebi: [sebi!.x, sebi!.z, sebi!.state], closed, degrees: t.round.temperature, things: items?.things }; };
  const before = still(), since = t.round.elapsed;
  g.room.input('p0', { seq: 9000, x: 1, z: 0, yaw: 1 });
  g.run(SANTAS.filmTicks - 1);
  const last = g.room.snapshot();
  assert.ok(carolOn(last.stairs!.santas, last.tick));
  assert.deepEqual(still(), before);
  assert.equal(t.round.elapsed - since, SANTAS.filmTicks - 1, 'only the time goes on');
  assert.deepEqual(cues(first, { ...last, tick: first.tick + 1 }, 'rada'), []);
  g.run(1);
  const after = g.room.snapshot();
  assert.ok(!carolOn(after.stairs!.santas, after.tick));
  g.run(1);
  g.put('marica', 8.6, 11.9);
  g.run(1);
  // The flat cools while they are away: by as much as the film is long, had it not stood still.
  g.run(SANTAS.filmTicks);
  assert.ok(t.round.temperature < before.degrees);
  // M-112: nothing big for a minute after it.
  const { moments } = g.room as unknown as { moments: { free(now: number): boolean } }, end = first.stairs!.santas!.end;
  assert.ok(!moments.free(end + 59 * HZ) && moments.free(end + 60 * HZ));
});

test('a door still swinging takes nobody off the landing', () => {
  const g = start(['alex', 'rada']);
  const t = g.t as unknown as { swinging: { id: string; left: number; to: Map<unknown, unknown> }[] };
  g.put('rada', 8.6, 11.9);
  t.swinging = [{ id: 'livingDoor', left: 5, to: new Map([[g.seat('rada'), { x: 8, z: 3.8 }]]) }];
  g.open('alex');
  assert.ok(g.view().santas);
  assert.equal(t.swinging[0]?.to.size ?? 0, 0);
});

test('a few steps up and back again: the flight down is still free, all the way to the film and up to floor 1', () => {
  const g = start(['alex']);
  g.put('alex', 9.5, 11.2);
  g.walk('alex', 11.5, 11.2);
  assert.ok(g.view().walk);
  g.walk('alex', 9.5, 11.3);
  assert.equal(g.view().walk, undefined);
  assert.ok(g.view().gate && !g.view().shut, 'as before that step');
  g.walk('alex', 9.6, 12.3);
  g.walk('alex', STREET.x - .4, 12.3, 90);
  assert.ok(isBelow(g.seat('alex').pose));
  g.room.use('p0', { kind: 'entrance', id: 'street', yaw: EAST });
  g.run(SANTAS.filmTicks + 2);
  assert.ok(g.seat('alex').items!.includes('saxofon'));
  g.walk('alex', 9.6, 12.3, 90);
  assert.ok(!isBelow(g.seat('alex').pose), 'back up on their own feet');
  // M-192: Sebi runs up that flight first.
  for (let i = 0; i < 12 * HZ && !g.view().gate; i++) g.run(1);
  climb(g.room, [{ socket: 'p0', character: 'alex' }]);
  assert.equal(g.view().floor, 1);
});

test('once per game: afterwards one still walks down, and the door is nothing', () => {
  const g = start();
  g.open('alex');
  const { tick } = g.view().santas!;
  g.run(SANTAS.filmTicks + 1);
  g.put('rada', 9.8, STREET.z);
  g.walk('rada', STREET.x - .3, STREET.z - .4);
  assert.ok(isBelow(g.seat('rada').pose), 'nothing in the way that nobody sees');
  g.open('rada');
  assert.equal(g.view().santas!.tick, tick);
});

test('their saxophone goes to whoever opened the door, once; with a full bag it lies on the landing', () => {
  const horns = (g: ReturnType<typeof start>) => g.t.items.things.filter((i) => i.kind === 'saxofon').length;
  for (const full of [false, true]) {
    const g = start();
    assert.equal(horns(g), 0);
    g.seat('alex').items = full ? ['zara', 'ceai', 'ulei', 'haine', 'cheie', 'siguranta'].slice(0, ITEMS.slots) : [];
    g.open('alex');
    g.run(SANTAS.filmTicks - 1);
    assert.ok(!g.seat('alex').items!.includes('saxofon') && !horns(g), 'not before it is over');
    g.run(HZ);
    assert.equal(g.seat('alex').items!.filter((i) => i === 'saxofon').length, full ? 0 : 1);
    assert.equal(horns(g), full ? 1 : 0);
  }
});

test('a TV skips it for everybody; there is nothing to skip before or after', () => {
  const g = start();
  assert.equal(g.room.skipCarol(), false);
  g.open('alex');
  g.run(3 * HZ);
  assert.equal(g.room.skipCarol(), true);
  const now = g.room.snapshot();
  assert.ok(!carolOn(now.stairs!.santas, now.tick));
  assert.equal(g.room.skipCarol(), false);
});

test('the door is for the living on floor 0 who stand at it', () => {
  const g = start();
  g.seat('rada').ghost = true;
  g.open('rada');
  g.put('alex', 9.8, STREET.z);
  g.room.use('p0', { kind: 'entrance', id: 'street', yaw: EAST });
  assert.equal(g.view().santas, undefined);
  g.room.arrive(1);
  g.open('alex');
  assert.equal(g.view().santas, undefined);
});

test('Sebi has eaten: no sign of him on floor 1 until a minute after the film; without it nothing changes', () => {
  const coming = (seen: boolean) => {
    const g = start();
    if (seen) { g.open('alex'); g.run(SANTAS.filmTicks); }
    const end = g.t.round.elapsed;
    CHARACTERS.forEach((c, i) => g.put(c, 8.2 + i * .45, 12.6));
    g.run(1);
    // M-192: he runs up that flight first.
    for (let i = 0; i < 12 * HZ && !g.view().gate; i++) g.run(1);
    climb(g.room, CHARACTERS.map((c, i) => ({ socket: 'p' + i, character: c })));
    assert.equal(g.view().floor, 1);
    // His wait only runs once somebody is in the flat, so this is the soonest his steps can be heard.
    return (g.t.round.elapsed + g.t.sebi.coming - SWEEP.warnTicks - end) / HZ;
  };
  const without = coming(false), after = coming(true);
  assert.ok(without < 60, `${without}`);
  assert.ok(after >= 60 && after < 62, `${after}`);
});

test('what somebody drops on the steps down lies at their top', () => {
  const g = start();
  g.put('rada', 12, STREET.z);
  g.seat('rada').items = ['ceai'];
  g.room.use(g.socket('rada'), { kind: 'discard', id: 'ceai', slot: 0, yaw: EAST });
  const tea = g.t.items.things.filter((x) => x.kind === 'ceai' && !x.in && onStairs(x));
  assert.ok(tea.length === 1 && !isBelow(tea[0]));
});

test('no flashing lights: black over the failing lamp and the killing; no scares: black from the lamp on, and quieter', () => {
  const calm = (t: number) => veil(t, { calm: true }), spared = (t: number) => veil(t, { noScares: true });
  for (let t = 0; t < SANTAS.seconds; t += .1) assert.equal(veil(t, {}), 0);
  for (const t of [31.95, 32.2, 32.5, 36, 36.4, 40, 43, 46, 46.5]) assert.equal(calm(t), 1, String(t));
  for (const t of [10, 31, 33.75, 35.5, 48]) assert.equal(calm(t), 0, String(t));
  for (const t of [32, 36.4, 44, 48.8, 50]) assert.equal(spared(t), 1, String(t));
  assert.equal(spared(29), 0);
  assert.equal(loudness(40, false), 1);
  assert.ok(loudness(36.3, true) < .4 && loudness(20, true) === 1);
});
