import assert from 'node:assert/strict';
import test from 'node:test';
import { createWindowNews, currentGoal, lectureLine, radiatorCount, thermostatWarning, windowCount } from '../shared/goal.ts';
import { cues } from '../shared/cues.ts';
import { ITEM_KINDS, FINDS, FLOOR_ITEMS } from '../shared/level/items.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';
import { heaters } from '../shared/level/apartment.ts';
import { EARLY, EarlySteps } from '../shared/quest.ts';
import { itemHints, quest, redDoor, stairwell } from '../shared/strings.ro.ts';

type Any = any;
const stat = (more = {}) => ({ room: 'sebi', on: true, tape: 0, carried: false, ...more });
const at = (more: Any = {}): Any => ({ phase: 'playing', tick: 100, windows: [], temperature: 5, holdTicks: 0, heating: true, players: [], closed: [], clothes: [], water: [],
  heat: { open: ['living'], thermostat: stat() }, ...more });

test('the goal is a step on the path, the same on every screen, and never empty in the flat', () => {
  for (const step of EARLY) assert.equal(currentGoal(at({ quest: step })).text, quest.early[step]);
  const ice = { thermostat: 'ice', found: [] as string[] };
  assert.equal(currentGoal(at({ red: ice })).text, quest.redDoor);
  assert.equal(currentGoal(at({ red: { ...ice, found: ['a', 'b', 'c'] } })).text, quest.redDoor);
  const inside = { ...ice, inside: 'alex' };
  for (const [red, text] of [[inside, quest.look], [{ ...inside, found: ['a', 'b', 'c'] }, quest.take],
    [{ ...inside, thermostat: 'floor' }, redDoor.floor], [{ ...inside, thermostat: 'carried' }, quest.home]] as const) {
    assert.equal(currentGoal(at({ red }), 'alex').text, text);
    assert.equal(currentGoal(at({ red }), 'rada').text, quest.inside('Alex'));
    assert.equal(currentGoal(at({ red })).text, quest.inside('Alex'), 'the TV keeps the question too');
  }
  for (const thermostat of ['wall', 'sebi']) assert.equal(currentGoal(at({ red: { thermostat, found: [] } })).text, quest.where);
  assert.equal(radiatorCount(at({ red: ice })), `Calorifere 1/${heaters.length - 1}`);
  assert.equal(currentGoal(at({ red: { thermostat: 'hung', found: [] } })).text, quest.most);
  assert.equal(currentGoal(at({ temperature: 23, red: { thermostat: 'hung', found: [] } })).text, quest.hold(15));
});

test('the path on the stairs: find it, what the stairs ask for in small, the flat like ours, then home', () => {
  const red = { thermostat: 'hidden', found: [] }, stairs = (more: Any) => currentGoal(at({ red, ...more, stairs: { all: 2, odd: [], ...more.stairs } }));
  assert.deepEqual(stairs({ stairs: { floor: 2 } }), { text: stairwell.goal, also: quest.neighbours });
  assert.deepEqual(stairs({ stairs: { floor: 2, here: 1, done: 5 } }), { text: stairwell.goal, also: stairwell.wait(1, 2) });
  assert.equal(stairs({ stairs: { floor: TOP, odd: ['a'] } }).text, stairwell.goal, 'nobody is in there yet');
  assert.equal(stairs({ stairs: { floor: TOP, odd: ['a'], lift: {} } }).text, stairwell.inLift);
  assert.equal(stairs({ stairs: { floor: TOP, odd: ['a'], hello: 9 } }).text, quest.copy);
  assert.equal(stairs({ stairs: { floor: TOP, hello: 9 } }).text, stairwell.goal);
  for (const floor of [2, TOP]) {
    assert.deepEqual(stairs({ stairs: { floor, here: 0, odd: ['a'], walk: { way: 'up' } } }), { text: stairwell.goal, also: stairwell.climb });
    assert.equal(stairs({ stairs: { floor, here: 1, odd: ['a'], walk: { way: 'up' } } }).also, stairwell.wait(1, 2));
  }
  const carried = { ...red, thermostat: 'carried' };
  const down = { red: carried, stairs: { floor: HOME, walk: { way: 'down' } }, heat: { open: [], thermostat: stat() } };
  assert.deepEqual(stairs(down), { text: quest.home, also: stairwell.descend });
  assert.equal(radiatorCount(at(down), 'alex') + windowCount(at(down), 'alex'), '', 'not home yet');
  assert.deepEqual(stairs({ red: carried, stairs: { floor: TOP } }), { text: quest.home, also: '' });
  assert.equal(stairs({ red: carried, stairs: { floor: TOP, here: 1 } }).also, stairwell.wait(1, 2));
  assert.equal(stairs({ red: carried, stairs: { floor: HOME } }).text, quest.back);
});

test('before 16 °C: a step comes once and stays; what he does to the heating asks the question', () => {
  const flat = (open: number, more = {}, act = 1) => ({ act, open, thermostat: stat(more) }), steps = new EarlySteps();
  const say = (...ticks: ReturnType<typeof flat>[]) => { for (const t of ticks) steps.tick(t); return steps.step; };
  assert.equal(say(flat(0)), 'cold');
  assert.equal(say(flat(0, { room: 'living', on: false })), 'cold', 'nobody has heated anything yet');
  assert.equal(new EarlySteps().step, 'cold');
  const next = new EarlySteps();
  next.tick(flat(1)); assert.equal(next.step, 'secret');
  next.tick(flat(2)); assert.equal(next.step, 'secret');
  next.tick(flat(1)); assert.equal(next.step, 'watched', 'he shut one');
  next.tick(flat(3)); assert.equal(next.step, 'watched');
  next.tick(flat(3, {}, 2)); assert.equal(next.step, 'strange');
  for (const more of [{ on: false }, { tape: 5 }, { carried: true }, { room: 'living' }]) {
    const one = new EarlySteps();
    one.tick(flat(1)); one.tick(flat(1, more));
    assert.equal(one.step, 'watched');
  }
});

test('no goal gives away what comes later', () => {
  const early = Object.values(quest.early).join(' ') + quest.where;
  assert.doesNotMatch(early, /ușa roșie|16|23|scar|vecin/i);
  for (const line of Object.values(itemHints.taken)) assert.doesNotMatch(line!, /sufragerie|hol\b|bucătărie/i);
});

test('a window that opens is said for 3 s, without its room; the count stays; nothing of it on the climb', () => {
  const news = createWindowNews(), says = (tick: number, windows: string[], more = {}) => news(at({ tick, windows, ...more }));
  assert.equal(says(100, []), '');
  assert.equal(says(101, ['kitchen']), 'Geamul este deschis');
  assert.equal(says(160, ['kitchen']), 'Geamul este deschis');
  assert.equal(says(161, ['kitchen']), '');
  assert.equal(says(200, ['kitchen', 'living']), 'Geamurile sunt deschise');
  assert.equal(says(210, []), '', 'shut again: nothing to say');
  assert.equal(says(300, ['living']), 'Geamul este deschis', 'and again the next time');
  for (const [windows, text] of [[[], '0/2'], [['kitchen'], '1/2'], [['kitchen', 'living'], '2/2']] as const) assert.equal(windowCount(at({ windows })), 'Geamuri ' + text);
  assert.equal(currentGoal(at({ windows: ['kitchen'] })).text, quest.early.cold, 'the goal stays the goal');
  const climb = { red: { thermostat: 'sebi', found: [] }, stairs: { floor: 0, here: 0, all: 2 } };
  assert.deepEqual(currentGoal(at({ ...climb, windows: ['living'] })), { text: stairwell.goal, also: stairwell.climb });
  assert.equal(radiatorCount(at(climb)) + windowCount(at(climb)) + createWindowNews()(at({ ...climb, windows: ['living'] })), '');
});

test('the thermostat warning lasts as long as it is off, and never says where it is', () => {
  assert.equal(thermostatWarning(at()), '');
  assert.equal(thermostatWarning(at({ heat: { open: [], thermostat: stat({ on: false, room: 'living' }) } })), 'Termostat oprit');
  assert.equal(thermostatWarning(at({ heat: { open: [], thermostat: stat({ on: false }) }, red: { thermostat: 'ice', found: [] } })), '', 'behind the red door it is the goal');
  assert.equal(thermostatWarning(at({ heat: { open: [], thermostat: stat({ on: false }) }, red: { thermostat: 'hung', found: [] }, stairs: { floor: HOME } })), 'Termostat oprit');
  assert.equal(radiatorCount(at()), `Calorifere 1/${heaters.length}`);
});

test('another player\'s lecture is one line, and none on their own phone', () => {
  const state = at({ players: [{ character: 'alex', held: 'lecture' }], advice: { character: 'alex', seconds: 40 } });
  assert.equal(lectureLine(state, 'rada'), 'Alex e la predică · 40 s');
  assert.equal(lectureLine(state, 'alex'), '');
  assert.equal(lectureLine({ ...state, advice: undefined }), 'Alex e la predică');
});

test('a sound as Sebi hangs the thermostat in another room, once', () => {
  const before = at(), now = at({ tick: 101, heat: { open: ['living'], thermostat: stat({ room: 'living', on: false }) } });
  assert.equal(cues(before, now).filter((c) => c.name === 'thermostatHang').length, 1);
  assert.equal(cues(now, { ...now, tick: 102 }).filter((c) => c.name === 'thermostatHang').length, 0);
});

test('every item says what it is for as it is taken', () => {
  for (const kind of [...ITEM_KINDS, ...FLOOR_ITEMS, ...FINDS]) assert.ok(itemHints.taken[kind], kind);
});
