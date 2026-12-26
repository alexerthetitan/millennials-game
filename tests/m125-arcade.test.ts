// M-125: Marică's retro game in the real flat, and when his PC comes on by itself.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { HAUNTED, Haunted, loneliest, type Around } from '../server/haunted.ts';
import { Arcade, RULES } from '../shared/arcade/game.ts';
import { drawFingers, FINGERS } from '../shared/arcade/fingers.ts';
import { ground, heaters } from '../shared/arcade/flat.ts';
import { Room } from '../server/room.ts';
import { APART, Moments } from '../server/moments.ts';
import type { Scares } from '../server/scares.ts';
import { castOf, wayOf } from '../shared/arcade/film.ts';
import { SCARE } from '../shared/arcade/scare.ts';
import { HZ } from '../shared/constants.ts';
import type { Intent } from '../shared/protocol.ts';
import { landmarks } from '../shared/level/apartment.ts';
import { useLayout, type Layout } from '../shared/level/layout.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')) as Layout);
const DT = 1 / 60, still = { x: 0, y: 0 };

test('every radiator can be walked to from every room', () => {
  const floor = ground(), game = new Arcade();
  heaters.forEach((h, i) => { for (const [room, at] of Object.entries(landmarks.patrol)) assert.ok(floor.free(game.front(i)) && floor.way(at, game.front(i)), `${room} to ${h.room}`); });
});

test('a round can be won in under two minutes, and the next one begins cold', () => {
  const game = new Arcade();
  let t = 0;
  while (!game.level && t < 120) { game.tick(DT, game.bot()); t += DT; }
  assert.equal(game.level, 1);
  assert.equal(game.degrees, RULES.from);
  assert.equal(game.open.size, 0);
  assert.ok(t > 15, 'not over at once: ' + t);
});

test('nobody touches anything: it never gets warm', () => {
  const game = new Arcade();
  // In the middle of the living room, out of reach of its radiator.
  Object.assign(game.marica, landmarks.patrol.living);
  for (let i = 0; i < 60 / DT; i++) game.tick(DT, still);
  assert.ok(game.degrees < 7);
});

test('under a bed he does not see them', () => {
  const game = new Arcade();
  Object.assign(game.marica, landmarks.patrol.andrei);
  game.under = 'andreiBed';
  Object.assign(game.sebi, landmarks.patrol.andrei);
  for (let i = 0; i < 2 / DT; i++) game.tick(DT, still);
  assert.ok(!game.sounds.includes('seen') && !game.sounds.includes('caught'));
});

const two: Around['living'] = [{ character: 'alex', x: 0, z: 0 }, { character: 'rada', x: 3, z: 0 }];
const around = (more: Partial<Around> = {}): Around => ({ ready: true, busy: false, living: two, ...more });
function until(it: Haunted, how: (now: number) => Around, most: number) { for (let now = 0; now < most; now++) { it.tick(now, how(now)); if (it.view) return now; } return undefined; }

test('it comes to whoever sits at the PC, once', () => {
  const it = new Haunted(), at = until(it, () => around({ sitter: 'rada' }), 1000)!;
  assert.equal(at, HAUNTED.sitTicks - 1);
  assert.equal(it.view!.victim, 'rada');
  for (let now = at; now < at + 5000; now++) it.tick(now, around({ sitter: 'rada' }));
  assert.ok(it.over && !it.view);
});

test('nobody sits down: after the wait it comes to the one who is most alone', () => {
  const it = new Haunted(), living: Around['living'] = [...two, { character: 'klax', x: 12, z: 9 }];
  assert.equal(until(it, () => around({ living }), 5000), HAUNTED.waitTicks - 1);
  assert.equal(it.view!.victim, 'klax');
  assert.equal(loneliest([two[1]]), 'rada', 'alone in the round');
});

test('not before 16 °C and not while something else goes on; that time does not count', () => {
  assert.equal(until(new Haunted(), () => around({ ready: false, sitter: 'alex' }), 5000), undefined);
  assert.equal(until(new Haunted(), (now) => around({ busy: now < 500 }), 5000), 500 + HAUNTED.waitTicks - 1);
});

test('before the thermostat is torn away, never after', () => {
  assert.equal(until(new Haunted(), (now) => around({ soon: now >= 100 }), 5000), 100, 'no more waiting');
  const it = new Haunted();
  assert.equal(until(it, (now) => around({ busy: now < 100, soon: true, ending: now >= 100, sitter: 'alex' }), 5000), undefined);
  assert.ok(it.over);
});

test('won before 16 °C: the glass goes once, and the scare still comes', () => {
  const it = new Haunted();
  assert.ok(it.won(false));
  assert.ok(!it.won(false), 'once a round');
  assert.equal(until(it, () => around({ sitter: 'rada' }), 1000), HAUNTED.sitTicks - 1);
  assert.ok(!new Haunted().won(true), 'not after 16 °C');
});

test('on from a death: a broken PC stays broken, one that never came on may again, but only from 16 °C', () => {
  const been = new Haunted(), from = until(been, () => around({ sitter: 'alex' }), 5000)!;
  assert.ok(been.again(true).over && !been.again(true).missed && !been.again(true).view, 'it was on when they died');
  been.tick(from + HAUNTED.showTicks, around({}));
  assert.ok(been.again(true).over && !been.again(false).missed);
  const never = new Haunted();
  never.won(false);
  never.tick(0, around({ ending: true }));
  assert.ok(never.missed && !never.again(true).over && never.again(true).cracked);
  assert.ok(never.again(false).over && never.again(false).missed);
});

test('the monitor is broken from the crack on, before the picture on the pages ends', () => {
  const it = new Haunted();
  const from = until(it, () => around({ sitter: 'alex' }), 5000)!;
  for (let now = from + 1; now < from + SCARE.crack * HZ; now++) { it.tick(now, around({})); assert.ok(it.view && !it.over); }
  for (let now = Math.ceil(from + SCARE.crack * HZ); now < from + HAUNTED.showTicks; now++) { it.tick(now, around({})); assert.ok(it.view && it.over); }
});

test('the fingers are off the picture in well under a second', () => {
  const drawn = (t: number) => { let n = 0; drawFingers(new Proxy({}, { get: (_, key) => key === 'fill' ? () => n++ : () => undefined, set: () => true }) as CanvasRenderingContext2D, 1920, 1080, t); return n; };
  assert.equal(drawn(-.01), 0);
  // They come over the edge, not from one picture to the next.
  assert.equal(drawn(0), 0);
  assert.ok(drawn(1 / 30) > 0 && drawn(1 / 30) < 12);
  assert.equal(drawn(FINGERS.hold), 12);
  assert.equal(drawn(FINGERS.end), 0);
  assert.ok(FINGERS.end < .8);
});

test('apart from anything else that happened to them, and not right after a chase', () => {
  const moments = new Moments();
  moments.note(400, 'house');
  assert.equal(until(new Haunted(), (now) => around({ sitter: 'alex', apart: moments.free(now, HAUNTED.apartTicks) }), 5000), 400 + HAUNTED.apartTicks);
  assert.equal(until(new Haunted(), (now) => around({ sitter: 'alex', hunted: now <= 400 }), 5000), 400 + HAUNTED.breathTicks);
});

type Inside = { sessions: Map<string, { character: string; pose: Intent; seat?: { id: string; pc?: boolean } }>; closed: string[]; round: { act: number; elapsed: number; extra: number; temperature: number };
  sebi: { pose: Intent }; haunted: Haunted; scares: Scares; moments: Moments; stage(): { calm: boolean } };
function atThePc() {
  const room = new Room('HAUN'), inside = room as unknown as Inside;
  room.join('p0', 'HAUN'); room.pick('p0', 'rada');
  room.join('p1', 'HAUN'); room.pick('p1', 'alex');
  room.start();
  inside.closed = [];
  Object.assign(inside.sebi.pose, { x: 14, z: 2 });
  const rada = [...inside.sessions.values()].find((s) => s.character === 'rada')!;
  rada.seat = { id: 'gamingChair', pc: true };
  return { room, inside, rada, win: () => room.use('p0', { kind: 'hint', yaw: 0 }) };
}

test('in a round: won before 16 °C the PC goes for good, and only then', () => {
  const { room, rada, win } = atThePc();
  assert.equal(room.snapshot().smashed, undefined);
  win();
  assert.deepEqual(room.snapshot().smashed, ['marica']);
  assert.equal(room.snapshot().pc, undefined);
  room.use('p0', { kind: 'pc', id: 'on', yaw: 0 });
  assert.ok(!rada.seat!.pc, 'it does not come on again');
  const spared = atThePc();
  spared.inside.scares.on = false;
  spared.win();
  assert.equal(spared.room.snapshot().smashed, undefined, 'scares switched off: just a game');
});

test('in a round: while it is on nothing moves; then the PC is broken', () => {
  const { room, inside } = atThePc();
  inside.haunted.view = { since: inside.round.elapsed, victim: 'rada' };
  const { temperature, elapsed } = inside.round, him = { ...inside.sebi.pose }, at = { ...room.snapshot().players[1] };
  assert.deepEqual(room.snapshot().haunted, { since: elapsed, victim: 'rada' });
  room.input('p1', { x: 1, z: 0, yaw: 0, seq: 1 });
  for (let i = 0; i < HAUNTED.showTicks; i++) room.tick();
  assert.equal(room.snapshot().haunted, undefined);
  assert.equal(inside.round.temperature, temperature);
  assert.deepEqual([inside.sebi.pose.x, inside.sebi.pose.z], [him.x, him.z]);
  assert.deepEqual([room.snapshot().players[1].x, room.snapshot().players[1].z], [at.x, at.z]);
  assert.deepEqual(room.snapshot().smashed, ['marica']);
  assert.ok(!inside.moments.free(elapsed + HAUNTED.showTicks + APART - 2), 'the next moment counts from its end');
  assert.ok(HAUNTED.showTicks > 9 * HZ);
});

test('the picture has everybody where they stand, looking where they look', () => {
  assert.deepEqual([0, Math.PI / 2, Math.PI, -Math.PI / 2].map(wayOf), ['up', 'left', 'down', 'right']);
  const player = (character: 'alex' | 'rada' | 'klax', more = {}) => ({ character, connected: true, x: 1, z: 2, yaw: 0, ...more });
  const { people, victim } = castOf({ players: [player('alex', { ghost: true }), player('klax'), player('rada', { seat: 'gamingChair' })] }, 'rada');
  assert.deepEqual(people.map((it) => it.who), ['klax', 'rada']);
  assert.equal(victim, 1);
  assert.ok(people[1].sits);
});
