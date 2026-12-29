// M-196: where somebody who plays for the first time was lost: a goal that was not the step, a wait that named nobody, a find that did not count, a countdown that lied.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Lecture } from '../server/lecture.ts';
import { readLayout } from '../server/layout.ts';
import { Moments } from '../server/moments.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { announce } from '../shared/announce.ts';
import { ACTS, HZ, LECTURE, ROUND, SEARCH, SNATCH } from '../shared/constants.ts';
import { currentGoal, goalHint } from '../shared/goal.ts';
import { helpReady } from '../shared/highlight.ts';
import { useLayout } from '../shared/level/layout.ts';
import { ANOMALIES, TOP } from '../shared/level/stairs.ts';
import { shotOf } from '../shared/moment.ts';
import { FILM } from '../shared/possessed.ts';
import { questStep } from '../shared/quest.ts';
import { hints, quest, redDoor, ro, stairwell } from '../shared/strings.ro.ts';

type Any = any;
useLayout(readLayout('public/levels/apartment-layout.json'));
const ALL = ['alex', 'rada', 'marica', 'klax'];
/** `n` of them on `floor`, nothing of the story still to come. */
function game(n: number, floor: number) {
  const room = new Room('FIRST', Date.now, { ejects: true }) as Any, names = ALL.slice(0, n);
  names.forEach((c, i) => { room.join('p' + i, 'FIRST'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  room.rhythm = new Rhythm([] as never);
  const who = (c: string) => [...room.sessions.values()].find((s: Any) => s.character === c) as Any;
  let seq = 0;
  const tick = (k = 1) => { while (k--) { names.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: who(c).pose.yaw, seq: ++seq })); room.tick(); } };
  const place = (c: string, x: number, z: number) => { who(c).pose = { x, z, yaw: 0 }; };
  room.scares.on = false; room.moments = new Moments();
  room.round.temperature = ACTS.horror; tick();
  who('alex').carrying = 'thermostat'; room.red = { ...room.red, thermostat: 'carried', opened: true };
  room.snatch('alex', []); tick(SNATCH.stillTicks + 5);
  for (let f = 1; f <= floor; f++) room.arrive(f);
  room.sebi.follow(Infinity); room.scares.on = false; room.moments = new Moments();
  return { room, who, tick, place, now: () => room.snapshot() };
}

test('floor 23: the first one in who touches what is wrong at once has found it, and the door shuts behind them', () => {
  const t = game(2, TOP), odd = ANOMALIES[0];
  assert.equal(t.room.climb.hello, undefined);
  t.room.breaks(t.who('alex'), odd.id);
  assert.ok(t.now().stairs.odd.includes(odd.id), 'not from the landing');
  t.place('alex', odd.x + odd.normal.x, odd.z + odd.normal.z); t.tick();
  t.room.breaks(t.who('alex'), odd.id);
  const { stairs } = t.now();
  assert.ok(!stairs.odd.includes(odd.id));
  assert.equal(stairs.find.by, 'alex');
  assert.notEqual(stairs.hello, undefined, 'the door has slammed');
  assert.ok(!t.room.outside(t.who('rada').pose), 'the other one is in there too');
  assert.deepEqual(questStep(t.now(), true), { text: quest.copy, also: stairwell.hello.top });
});

test('his note begins again after a scene that cut it short; one that was read does not', () => {
  const t = game(1, 2), { room } = t;
  t.place('alex', 8, 7);
  room.climb.done = room.round.elapsed; t.tick(2);
  assert.match(announce(t.now())!.key, /^note/);
  const scene = room.moment;
  room.moment = { kind: 'chase' }; room.reads(); room.moment = scene;
  assert.equal(room.climb.said, undefined);
  t.tick(2);
  const said = room.climb.said;
  assert.match(announce(t.now())!.key, /^note/, 'from its beginning');
  room.round.elapsed = said + SEARCH.noteTicks + SEARCH.goOnTicks;
  room.moment = { kind: 'chase' }; room.reads(); room.moment = scene;
  assert.equal(room.climb.said, said);
});

test('on the stairs they are told who is missing', () => {
  const t = game(3, 2);
  t.room.climb.done = t.room.round.elapsed;
  t.place('alex', 9.2, 12.2); t.place('rada', 9.2, 11.7); t.place('marica', 8, 7);
  const now = t.now();
  assert.deepEqual(now.stairs.missing, ['marica']);
  assert.ok(currentGoal(now, 'alex').also!.includes(ro.characters.marica), currentGoal(now, 'alex').also);
});

test('the last step says what to do for as long as it is so', () => {
  const at = (finale: Any, thermostat: string, more: Any = {}) => questStep({ players: [], heating: true, temperature: 21, holdTicks: 0, finale: { phase: 'chase', blows: 0, ...finale }, red: { thermostat, ...more.red }, ...more.state }, false).text;
  assert.equal(at({ phase: 'rush' }, 'hung'), '');
  assert.equal(at({}, 'table'), '', 'nothing says that he is there');
  assert.equal(at({ blows: 1 }, 'table'), quest.smash);
  assert.equal(at({ blows: 1 }, 'floor'), redDoor.floor);
  assert.equal(at({ blows: 1 }, 'carried'), quest.keep);
  assert.equal(at({ blows: 1 }, 'carried', { red: { burns: true } }), quest.cold);
  assert.equal(at({ blows: 1 }, 'carried', { state: { temperature: ROUND.target } }), quest.wall);
  assert.equal(at({ stays: true }, 'carried'), quest.out);
});

test('whoever holds the red door\'s key is named to the others', () => {
  const state: Any = { players: [], heating: true, temperature: 16, holdTicks: 0, red: { thermostat: 'ice', hits: 0, locked: true, key: { by: 'alex' } } };
  assert.equal(questStep(state, false, 'alex').text, quest.redDoor);
  assert.equal(questStep(state, false, 'rada').text, quest.keyWith(ro.characters.alex));
});

test('the key in their own hand: they are told when it does not turn yet, and it turns once nothing holds it', () => {
  const t = game(2, 0), { room } = t;
  room.climb = undefined; room.finale = undefined; room.red = { ...room.red, thermostat: 'ice', opened: false, key: { by: 'alex' } };
  for (const s of room.sessions.values()) s.carrying = undefined;
  Object.defineProperty(room, 'sealed', { get: () => true });
  room.rhythm = { waits: (id: string) => id === 'balcony' };
  assert.equal(t.now().red.stiff, true, 'the balcony is still to come');
  room.rhythm = { waits: () => false };
  assert.equal(t.now().red.stiff, room.about ? true : undefined);
  room.sebi = undefined;
  assert.equal(t.now().red.stiff, undefined);
});

test('a ghost\'s knock is offered only while it still does something', () => {
  const stairs = { puzzle: { kind: 'adverts' } }, sebi = { state: 'Stairs', away: true };
  assert.equal(helpReady({ stairs, sebi } as Any), true);
  assert.equal(helpReady({ stairs, sebi: { ...sebi, spent: true } } as Any), false);
});

test('a lecture\'s countdown never shows more than the lecture has left', () => {
  const lecture = new Lecture('alex', { random: () => .9 });
  lecture.begin();
  for (let tick = 0; !lecture.done; tick++) {
    const { stage, seconds } = lecture.view();
    if (seconds) assert.ok(seconds <= Math.ceil((LECTURE.maxTicks - tick) / HZ), `${stage}: ${seconds} s at ${tick / HZ} s`);
    if (stage === 'pick' && seconds! < 8) lecture.answer(0);
    lecture.tick();
  }
});

test('the TV looks at the bed as it sits up, then the room is back', () => {
  const at = (t: number, up?: true) => shotOf({ phase: 'playing', red: { thermostat: 'ice', bed: { who: 'klax', t, ...(up ? { up } : {}) } }, tick: 100, players: [] } as Any, 100, true)?.key;
  assert.equal(at(FILM.out), undefined);
  assert.ok(at(FILM.sat));
  assert.equal(at(FILM.seated), undefined);
  assert.ok(at(FILM.up, true));
});

test('tapped for, the goal has a hint: what to look for just now, whose it is, and nothing where nothing is said', () => {
  const hint = (more: Any, me?: Any) => goalHint({ players: [], heating: true, temperature: 16, holdTicks: 0, windows: [], ...more }, me);
  assert.equal(hint({ quest: 'draught' }), hints.early.draught);
  const ice = { thermostat: 'ice', hits: 0, locked: true }, key = (by: string, more = {}) => ({ red: { ...ice, key: { by }, ...more } });
  assert.equal(hint({ red: { ...ice, tried: true } }), hints.key);
  assert.equal(hint(key('alex'), 'alex'), hints.turn);
  assert.equal(hint(key('alex', { stiff: true }), 'alex'), hints.stiff);
  assert.equal(hint(key('alex'), 'rada'), '');
  assert.equal(hint({ red: { thermostat: 'ice', hits: 0, inside: 'alex' } }, 'alex'), hints.hammer);
  assert.equal(hint({ red: { thermostat: 'ice', hits: 0, hammer: true, inside: 'alex' } }, 'alex'), hints.ice);
  const floor = (stairs: Any, me?: Any) => hint({ red: { thermostat: 'hidden' }, stairs: { here: 0, all: 2, ...stairs } }, me);
  const lamp = (more: Any) => ({ floor: 1, puzzle: { kind: 'lamp', colour: 'plain', handle: {}, ...more } });
  assert.equal(floor(lamp({})), hints.lamp);
  assert.equal(floor(lamp({ colour: 'blue' })), hints.handle);
  assert.equal(floor(lamp({ handle: { by: 'alex' } }), 'alex'), hints.noHandle);
  assert.equal(floor(lamp({ handle: { by: 'alex' } }), 'rada'), stairwell.handleWith(ro.characters.alex));
  assert.equal(floor({ floor: 3, puzzle: { kind: 'lock', open: false, digits: [{ digit: 1 }, {}] } }), hints.digits);
  assert.equal(floor({ floor: 3, puzzle: { kind: 'lock', open: false, digits: [{ digit: 1 }] } }), hints.padlock);
  assert.equal(floor({ floor: TOP, hello: 9, odd: ['tub'] }), hints.top);
  assert.equal(hint({ red: { thermostat: 'table' }, finale: { phase: 'chase', blows: 0 } }), '', 'nothing says that he is there');
});
