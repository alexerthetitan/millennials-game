// M-192: the Santas are heard at the building's door before their film, and after it their bodies stay, and Sebi looks at the door and runs up the stairs.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { climb } from '../scripts/climb.ts';
import { Room } from '../server/room.ts';
import { ACTS, CHARACTERS, HZ, SANTAS, SNATCH, type Character } from '../shared/constants.ts';
import { LANDING, WELL } from '../shared/level/apartment.ts';
import { redPoints } from '../shared/level/red.ts';
import { DOOR_EYES, FEAST } from '../shared/santas/after.ts';
import { aditaSays, CAROL, carolAt, carolGains, carolHeard } from '../shared/santas/carol.ts';
import { STREET } from '../shared/santas/story.ts';
import { through } from './burst.ts';

const EAST = -Math.PI / 2;
interface Seat { character: Character; pose: { x: number; z: number; yaw: number }; carrying?: string; ghost?: boolean; caught?: unknown }
interface Inside { round: { temperature: number }; sessions: Map<string, Seat>; red: Record<string, unknown>; sebi: { snapshot(): unknown }; scares: { on: boolean }; leave(s: Seat, creak: boolean): void }
/** Floor 0, the snatch is over. */
function start(who: readonly Character[] = CHARACTERS) {
  const room = new Room('AFTER', { random: () => .4 } as never);
  who.forEach((c, i) => { room.join('p' + i, 'AFTER'); room.pick('p' + i, c); });
  room.start();
  const t = room as unknown as Inside, seat = (c: Character) => [...t.sessions.values()].find((s) => s.character === c)!;
  t.round.temperature = ACTS.horror;
  room.tick();
  t.red = { ...t.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  Object.assign(seat(who[0]), { carrying: 'thermostat', pose: { ...redPoints.entry, yaw: 0 } });
  t.leave(seat(who[0]), false);
  through(room);
  const run = (n: number) => { for (let i = 0; i < n; i++) room.tick(); };
  run(SNATCH.stillTicks + 1);
  const put = (c: Character, x: number, z: number) => { seat(c).pose = { x, z, yaw: EAST }; };
  return { room, t, seat, run, put, view: () => room.snapshot().stairs!,
    open(c: Character) { put(c, STREET.x - .4, STREET.z); room.use('p' + who.indexOf(c), { kind: 'entrance', id: 'street', yaw: EAST }); } };
}
type Game = ReturnType<typeof start>;
/** From the film's end until he is gone: his places, a tick apart. */
function watch(g: Game, limit = 20 * HZ) {
  const path: { x: number; z: number; yaw: number; leg: number; runs?: number }[] = [];
  for (let i = 0; i < limit; i++) {
    g.run(1);
    const sebi = g.room.snapshot().sebi;
    if (sebi?.feast) path.push({ x: sebi.x, z: sebi.z, yaw: sebi.yaw, leg: sebi.feast.leg, runs: sebi.feast.runs });
    else if (path.length) return path;
  }
  assert.fail('he never leaves');
}
const places: Record<string, (g: Game) => void> = {
  'nobody but the one at the door': () => {},
  'all at the door': (g) => CHARACTERS.forEach((c, i) => g.put(c, STREET.x - .4 - i * .5, STREET.z)),
  'four side by side between him and the steps': (g) => CHARACTERS.forEach((c, i) => g.put(c, LANDING.x + 2.8, LANDING.z + [.3, .75, 1.2, 1.7][i])),
  'in the mouth of the flight up': (g) => CHARACTERS.forEach((c, i) => g.put(c, WELL.x - .3 + i * .1, LANDING.z + .3 + i * .3)),
};

test('the recordings, the bodies, his clip and the silhouettes are there', () => {
  for (const file of ['audio/carol_far.m4a', 'audio/carol_near.m4a', 'left.glb', 'left.webp', 'left_phone.webp', 'sebi.glb', 'waiting.json']) assert.ok(existsSync(new URL('../shared/santas/' + file, import.meta.url)), file);
});

for (const [name, place] of Object.entries(places)) test(`he looks at the door, then runs up the stairs, catches nobody and never jumps: ${name}`, () => {
  const g = start();
  g.open('alex');
  g.run(SANTAS.filmTicks - 1);
  place(g);
  const own = JSON.stringify(g.t.sebi.snapshot()), stood = CHARACTERS.map((c) => ({ ...g.seat(c).pose })), path = watch(g);
  assert.deepEqual([path[0].x, path[0].z], [FEAST.x, FEAST.z]);
  const look = Math.atan2(DOOR_EYES.x - FEAST.x, DOOR_EYES.z - FEAST.z) - FEAST.yaw;
  assert.ok(Math.abs(Math.atan2(Math.sin(look), Math.cos(look))) < .6, 'towards the door');
  for (let i = 1; i < path.length; i++) assert.ok(Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z) < .2, `jump at ${i}`);
  assert.ok(path.at(-1)!.leg === 6 && path.length < 13 * HZ, `${path.length / HZ} s`);
  assert.deepEqual(CHARACTERS.map((c) => ({ ...g.seat(c).pose })), stood, 'he pushes nobody');
  assert.ok(CHARACTERS.every((c) => !g.seat(c).ghost && !g.seat(c).caught));
  assert.equal(JSON.stringify(g.t.sebi.snapshot()), own, 'his own game does not know of it');
});

test('the way up is shut while he is on it, and open again after; the bodies stay', () => {
  const g = start();
  g.open('alex');
  g.run(SANTAS.filmTicks);
  CHARACTERS.forEach((c, i) => g.put(c, 8.2 + i * .45, 12.6));
  g.run(1);
  assert.equal(g.view().gate, false);
  watch(g);
  g.run(1);
  assert.ok(g.view().gate);
  climb(g.room, CHARACTERS.map((c, i) => ({ socket: 'p' + i, character: c })));
  assert.deepEqual([g.view().floor, !!g.view().santas], [1, true]);
});

test('skipped, it is the same; nobody alive on the stairs, he still leaves; with no scares he is not there and the way up is free', () => {
  const g = start();
  g.open('alex');
  g.run(3 * HZ);
  g.room.skipCarol();
  assert.ok(watch(g).length > 3 * HZ);
  const h = start(['alex', 'rada']);
  h.open('alex');
  h.run(SANTAS.filmTicks);
  h.seat('alex').ghost = true;
  h.put('rada', 3, 3);
  watch(h);
  const calm = start(['alex']);
  calm.t.scares.on = false;
  calm.open('alex');
  calm.run(SANTAS.filmTicks + 2);
  calm.put('alex', 8.6, 11.9);
  calm.run(1);
  assert.equal(calm.room.snapshot().sebi?.feast, undefined);
  assert.ok(calm.view().gate);
});

test('the carol: on the stairs of floor 0 until the film begins, never over the film, a ghost or a walk', () => {
  const g = start(), me = { x: 8.8, z: 11.8 };
  // The snatch and what follows it come first.
  g.run(10 * HZ);
  const now = g.room.snapshot();
  assert.ok(carolHeard({ ...now, moment: undefined, haunted: undefined } as typeof now, me));
  assert.ok(!carolHeard(now, { x: 3, z: 3 }), 'not in the flat');
  assert.ok(!carolHeard(now, { ...me, ghost: true }));
  assert.ok(!carolHeard({ ...now, stairs: { ...now.stairs!, floor: 1 } }, me));
  g.open('alex');
  assert.ok(!carolHeard(g.room.snapshot(), me));
  g.run(SANTAS.filmTicks + 30 * HZ);
  assert.ok(!carolHeard(g.room.snapshot(), me), 'nor ever after');
});

test('louder and clearer with every step down', () => {
  const at = [[8.8, 11.8], [WELL.x, STREET.z], [WELL.x + 1.5, STREET.z], [STREET.x - .8, STREET.z]].map(([x, z]) => carolAt({ x, z }, { floor: 0 } as never));
  for (let i = 1; i < at.length; i++) { assert.ok(at[i].metres < at[i - 1].metres && at[i].near > at[i - 1].near); assert.ok(carolGains(at[i].near).dull > carolGains(at[i - 1].near).dull); }
  assert.ok(at[0].near < .1 && at[3].near === 1);
  assert.ok(CAROL.rest[0] >= 5, 'it rests between two phrases');
});

test('it waits while Adiță speaks', () => {
  const line = { id: 'A01', tick: 100 }, state = (tick: number) => ({ tick, stairs: { adita: { line } } }) as never;
  assert.ok(aditaSays(state(101)));
  assert.ok(!aditaSays(state(100 + 60 * HZ)));
});

/** What Adiță says in the next `seconds`, and when. */
function hears(g: Game, seconds: number) {
  const said: { id: string; tick: number }[] = [];
  for (let i = 0; i < seconds * HZ; i++) {
    g.run(1);
    const line = g.view().adita?.line;
    if (line && line.tick !== said.at(-1)?.tick) said.push({ id: line.id, tick: line.tick });
  }
  return said;
}
test('Adiță takes the blood for jam: silent while Sebi is there, then his three lines in order, and nothing else on that floor', () => {
  const g = start(['alex', 'rada']);
  // He is in the middle of a line when the door is opened.
  g.put('alex', 8.6, 11.9);
  for (let i = 0; !g.view().adita?.line; i++) { assert.ok(i < 60 * HZ); g.run(1); }
  g.open('alex');
  g.room.skipCarol();
  g.run(1);
  for (let i = 0; g.room.snapshot().sebi?.feast; i++) { assert.ok(i < 20 * HZ); assert.equal(g.view().adita?.line, undefined, 'not over Sebi'); g.run(1); }
  const from = g.room.snapshot().tick, said = hears(g, 150);
  assert.deepEqual(said.slice(0, 3).map(({ id }) => id), ['A18', 'A19', 'A20']);
  assert.ok(said[0].tick - from < 3 * HZ, 'the first one soon');
  assert.ok(said.length > 3 && said.every(({ id }, i) => ['A18', 'A19', 'A20'].includes(id) && id !== said[i - 1]?.id));
});
test('no jam before the film, nor with the scares off, when no bodies lie there', () => {
  const g = start(['alex']), old = (said: { id: string }[]) => said.length > 1 && said.every(({ id }) => ['A01', 'A02', 'A04'].includes(id));
  g.put('alex', 8.6, 11.9);
  assert.ok(old(hears(g, 90)));
  g.t.scares.on = false;
  g.open('alex');
  g.room.skipCarol();
  assert.ok(old(hears(g, 90)));
});
