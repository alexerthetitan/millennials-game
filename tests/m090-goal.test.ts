import assert from 'node:assert/strict';
import test from 'node:test';
import { createWindowNews, currentGoal, lectureLine, radiatorCount, thermostatWarning, windowCount } from '../shared/goal.ts';
import { cues } from '../shared/cues.ts';
import { ITEM_KINDS, FINDS, FLOOR_ITEMS } from '../shared/level/items.ts';
import { HOME } from '../shared/level/stairs.ts';
import { heaters } from '../shared/level/apartment.ts';
import { goals, itemHints, stairwell } from '../shared/strings.ro.ts';

type Any = any;
const stat = (more = {}) => ({ room: 'sebi', on: true, tape: 0, carried: false, ...more });
const at = (more: Any = {}): Any => ({ phase: 'playing', tick: 100, windows: [], temperature: 5, holdTicks: 0, heating: true, players: [], closed: [], clothes: [], water: [],
  heat: { open: ['living'], thermostat: stat() }, ...more });

test('the goal, one step at a time, is never empty in the flat', () => {
  assert.equal(currentGoal(at({ heat: { open: [], thermostat: stat() } })).text, goals.radiators);
  assert.equal(currentGoal(at()).text, goals.toTheDoor);
  assert.equal(currentGoal(at({ heat: { open: ['living'], thermostat: stat({ on: false, room: 'living' }) } })).text, 'Porniți termostatul');
  assert.match(currentGoal(at({ heat: { open: ['living'], thermostat: stat({ tape: 3 }) } })).text, /banda/);
  const ice = { thermostat: 'ice', found: [] as string[] };
  assert.equal(currentGoal(at({ red: ice })).text, goals.redDoor);
  assert.equal(currentGoal(at({ red: { ...ice, found: ['a', 'b', 'c'] } })).text, goals.redDoor);
  const inside = { ...ice, inside: 'alex' };
  for (const [red, text] of [[inside, goals.look], [{ ...inside, found: ['a', 'b', 'c'] }, goals.take],
    [{ ...inside, thermostat: 'floor' }, goals.take], [{ ...inside, thermostat: 'carried' }, goals.out]] as const) {
    assert.equal(currentGoal(at({ red }), 'alex').text, text);
    assert.equal(currentGoal(at({ red }), 'rada').text, goals.inside('Alex'));
    assert.equal(currentGoal(at({ red })).text, goals.inside('Alex'), 'the TV keeps the question too');
  }
  assert.equal(currentGoal(at({ red: { thermostat: 'sebi', found: [] } })).text, goals.wait);
  assert.equal(radiatorCount(at({ red: ice })), `Calorifere 1/${heaters.length - 1}`);
  assert.equal(currentGoal(at({ red: { thermostat: 'hung', found: [] } })).text, goals.toTheEnd);
  assert.equal(currentGoal(at({ temperature: 23, red: { thermostat: 'hung', found: [] } })).text, goals.hold(15));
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
  assert.equal(currentGoal(at({ windows: ['kitchen'] })).text, goals.toTheDoor, 'the goal stays the goal');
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
