// M-025 step 6: which TV feed gets the heavy effects (AO + SSR): Sebi's room first, then the most players; it holds
// for FOCUS.hold ms before it moves.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RED, roomAt, rooms } from '../shared/level/apartment.ts';
import { FOCUS, interest, nextFocus } from '../host/focus.ts';
import { feeds } from '../shared/level/cameras.ts';

const ids = feeds.map((feed) => feed.id);
const centre = (id: string) => {
  const a = rooms.find((r) => r.id === id)!.areas[0];
  return { x: a.x + a.w / 2, z: a.z + a.d / 2 };
};
const player = (id: string, extra = {}) => ({ ...centre(id), hidden: false, ghost: false, ...extra }) as never;

test('interest: Sebi counts more than a player; hidden players and ghosts count nothing', () => {
  const score = interest({ players: [player('living'), player('living'), player('kitchen', { hidden: true }),
    player('bath', { ghost: true })], sebi: { ...centre('sebi'), yaw: 0 } as never }, ids);
  assert.equal(score[ids.indexOf('living')], 2 * FOCUS.player);
  assert.equal(score[ids.indexOf('sebi')], FOCUS.sebi);
  assert.equal(score[ids.indexOf('kitchen')], 0);
  assert.equal(score[ids.indexOf('bath')], 0);
});

test('nextFocus: moves to the most interesting feed, but only after holding FOCUS.hold', () => {
  const state = { players: [player('kitchen')], sebi: { ...centre('sebi'), yaw: 0 } as never };
  let focus = { index: ids.indexOf('living'), since: 0 };
  assert.deepEqual(nextFocus(state, ids, focus, FOCUS.hold - 1), focus, 'too soon');
  focus = nextFocus(state, ids, focus, FOCUS.hold);
  assert.equal(ids[focus.index], 'sebi', 'Sebi wins');
  assert.equal(focus.since, FOCUS.hold);
  // A tie never steals the focus.
  const tie = { players: [player('kitchen'), player('kitchen'), player('kitchen')], sebi: { ...centre('sebi'), yaw: 0 } as never };
  assert.equal(nextFocus(tie, ids, focus, 10 * FOCUS.hold), focus);
  // Nobody anywhere: it stays where it is.
  assert.equal(nextFocus({ players: [], sebi: undefined }, ids, focus, 10 * FOCUS.hold), focus);
});

// Tester-6 additions (step 6): flicker at a doorway, the red room, crowds against Sebi.
test('nextFocus: a player bouncing across a doorway every 100 ms never moves the focus more often than FOCUS.hold', () => {
  let focus = { index: ids.indexOf('living'), since: -Infinity };
  const changes: number[] = [];
  for (let now = 0; now <= 20_000; now += 100) {
    // Two rooms with the same interest would tie; one player alone flips between living and the hall each tick.
    const room = (now / 100) % 2 ? 'living' : 'hall';
    const next = nextFocus({ players: [player(room)], sebi: undefined }, ids, focus, now);
    if (next.index !== focus.index) changes.push(now);
    focus = next;
  }
  assert.ok(changes.length >= 2, 'it does move');
  for (let i = 1; i < changes.length; i++) assert.ok(changes[i] - changes[i - 1] >= FOCUS.hold, `moved after ${changes[i] - changes[i - 1]} ms`);
});

test('nextFocus: the first move after load is immediate (since -Infinity), and a long-held focus moves at once', () => {
  const sebi = { ...centre('sebi'), yaw: 0 } as never;
  const first = nextFocus({ players: [], sebi }, ids, { index: 0, since: -Infinity }, 0);
  assert.equal(ids[first.index], 'sebi');
  const later = nextFocus({ players: [], sebi: { ...centre('kitchen'), yaw: 0 } as never }, ids, first, 60_000);
  assert.equal(ids[later.index], 'kitchen');
  assert.equal(later.since, 60_000);
});

test('interest: four players in one room beat Sebi alone; three tie him and do not steal the focus', () => {
  const sebi = { ...centre('sebi'), yaw: 0 } as never;
  const four = interest({ players: [1, 2, 3, 4].map(() => player('kitchen')), sebi }, ids);
  assert.ok(four[ids.indexOf('kitchen')] > four[ids.indexOf('sebi')]);
  const focus = { index: ids.indexOf('sebi'), since: 0 };
  assert.equal(nextFocus({ players: [1, 2, 3].map(() => player('kitchen')), sebi }, ids, focus, 10 * FOCUS.hold), focus);
  assert.equal(ids[nextFocus({ players: [1, 2, 3, 4].map(() => player('kitchen')), sebi }, ids, focus, 10 * FOCUS.hold).index], 'kitchen');
});

test('interest: Sebi in the red room (act 3, east of the flat) counts for the feed of the room whose door leads there', () => {
  const at = { x: RED.dx + 2, z: 5 };
  const room = roomAt(at);
  const score = interest({ players: [], sebi: { ...at, yaw: 0 } as never }, ids);
  assert.equal(score[ids.indexOf(room)], FOCUS.sebi, `red room maps to ${room}`);
  assert.equal(score.reduce((a, b) => a + b, 0), FOCUS.sebi);
});
