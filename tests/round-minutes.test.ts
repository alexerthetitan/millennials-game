// The TV lobby's difficulty is how long a round lasts: easy 25, medium 20, hard 15 minutes, the stairwell's on top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.ts';
import { readFileSync } from 'node:fs';
import { EASY, HARD, HZ, ROUND, STAIRS } from '../shared/constants.ts';
import { timer } from '../host/cameras.ts';
import { starMinutes } from '../shared/levels.ts';
import { lasting } from '../shared/strings.ro.ts';

function lobby() {
  const room = new Room('TEST', () => 0);
  room.join('a', 'TEST'); room.pick('a', 'alex'); room.join('b', 'TEST'); room.pick('b', 'rada');
  return room;
}
const start = (room: Room) => { room.navigate('select'); assert.ok(room.navigate(1).ok); };
const inside = (room: Room) => room as unknown as { round: { elapsed: number; extra: number } };

test('a bare room: 15 minutes, and nothing new in the snapshot', () => {
  const room = lobby(); start(room);
  const state = room.snapshot();
  assert.equal(state.minutes, undefined); assert.equal(state.extra, undefined);
  assert.equal(timer(state.tick, state.extra), '15:00');
});

for (const minutes of [20, 25]) test(`${minutes} minutes: the clock, the third star and the end; kept for the next round`, () => {
  const room = lobby();
  assert.equal(room.lasts(minutes), true); assert.equal(room.lasts(minutes), false, 'no news');
  assert.equal(room.snapshot().minutes, minutes);
  for (let n = 0; n < 2; n++) {
    start(room);
    const state = room.snapshot(), more = (minutes - 15) * 60 * HZ;
    assert.equal(timer(state.tick, state.extra), minutes + ':00');
    assert.equal(starMinutes(state), 11 + minutes - 15);
    inside(room).round.elapsed = ROUND.durationTicks + 5; room.tick();
    assert.equal(room.snapshot().phase, 'playing', 'not at 15');
    inside(room).round.extra += STAIRS.clockTicks;
    inside(room).round.elapsed = ROUND.durationTicks + more + 5; room.tick();
    assert.equal(room.snapshot().phase, 'playing', 'the stairwell adds its five');
    inside(room).round.elapsed = ROUND.durationTicks + more + STAIRS.clockTicks - 1; room.tick();
    assert.equal(room.snapshot().phase, 'lost');
  }
});

test('a room can open on easy, as the real server does, and go to hard', () => {
  const room = new Room('TEST', () => 0, { minutes: EASY });
  room.join('a', 'TEST'); room.pick('a', 'alex');
  assert.equal(room.snapshot().minutes, 25);
  assert.equal(room.lasts(HARD), true);
  start(room);
  assert.equal(timer(room.snapshot().tick, room.snapshot().extra), '15:00');
  assert.match(readFileSync(new URL('../server/index.ts', import.meta.url), 'utf8'), /minutes: EASY/);
});

test('only the three choices, and only in the lobby', () => {
  const room = lobby();
  for (const wrong of [0, 16, 60, -15, '20', NaN, null, undefined, {}]) assert.equal(room.lasts(wrong), false);
  start(room);
  assert.equal(room.lasts(20), false);
  assert.equal(room.snapshot().minutes, undefined);
});

test('the words: 15 minute, 20 de minute', () => {
  assert.deepEqual([15, 20, 25, 101].map(lasting.minutes), ['15 minute', '20 de minute', '25 de minute', '101 minute']);
});
