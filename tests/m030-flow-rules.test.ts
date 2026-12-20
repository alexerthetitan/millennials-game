import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { RESERVE_MS, ROUND } from '../shared/constants.ts';

// M-030 step 11 (tester): the flow's server rules that tests/m030-flow.test.ts does not pin down.

type Seat = 'alex' | 'rada' | 'marica' | 'klax';
function seat(room: Room, socket: string, character: Seat) {
  const joined = room.join(socket, 'FLOW');
  assert.ok(joined.ok, 'joins');
  assert.equal(room.pick(socket, character).ok, true);
  return (joined as { token: string }).token;
}
const phase = (room: Room) => room.snapshot().phase;
/** A later minigame's numbers on today's room (the modes list has one mode, min 1). */
function withMode(room: Room, min: number, max: number) {
  (room as unknown as { mode: { id: 'heat'; min: number; max: number } }).mode = { id: 'heat', min, max };
}

test("START needs the mode's min connected players; a dropped seat does not count", () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  withMode(room, 2, 4);
  seat(room, 'a', 'alex');
  assert.deepEqual(room.navigate(1), { ok: false, error: 'needPlayer' }, '1 of min 2');
  seat(room, 'b', 'rada');
  room.disconnect('b');
  assert.deepEqual(room.navigate(1), { ok: false, error: 'needPlayer' }, 'rada dropped: still 1 connected');
  assert.equal(room.join('c', 'FLOW').ok, true, 'a third phone joins');
  assert.equal(room.pick('c', 'marica').ok, true);
  assert.equal(room.navigate(1).ok, true, '2 connected');
  assert.equal(phase(room), 'loading');
});

test("the mode's max: no pick past it", () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  withMode(room, 1, 2);
  seat(room, 'a', 'alex');
  seat(room, 'b', 'rada');
  assert.ok(room.join('c', 'FLOW').ok);
  assert.deepEqual(room.pick('c', 'marica'), { ok: false, error: 'full' });
});

test('loading: only the way back to the lobby is open; READY needs a seat', () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  assert.ok(room.join('watcher', 'FLOW').ok, 'a phone that never picks');
  room.navigate(1);
  assert.equal(room.navigate(1).ok, false);
  assert.equal(room.navigate('select').ok, false);
  assert.equal(room.navigate('replay').ok, false);
  assert.equal(room.ready('watcher'), false, 'no character: no READY');
  assert.equal(room.pick('watcher', 'rada').ok, false, 'no picks while loading');
  assert.equal(room.ready('a'), true);
  assert.equal(phase(room), 'playing', 'the phone without a character does not hold the round');
});

test("loading: the TV's back button returns to the lobby with the seats kept and READY gone", () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  seat(room, 'b', 'rada');
  room.navigate(1);
  room.ready('a');
  assert.equal(room.navigate('lobby').ok, true);
  assert.equal(phase(room), 'lobby');
  assert.deepEqual(room.snapshot().players.map((p) => [p.character, p.connected, p.ready]), [['alex', true, undefined], ['rada', true, undefined]]);
  assert.equal(room.navigate(1).ok, true, 'START again');
  assert.deepEqual(room.snapshot().players.map((p) => p.ready), [false, false], 'READY starts over');
});
test('quit during loading frees the seat at once; the READY ones then start on the next sweep', () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  seat(room, 'b', 'rada');
  room.navigate(1);
  room.ready('a');
  room.quit('b');
  assert.equal(room.snapshot().players.some((p) => p.character === 'rada'), false, 'rada freed at once');
  assert.equal(phase(room), 'loading', 'quit itself does not start the round');
  assert.equal(room.sweep(), true);
  assert.equal(phase(room), 'playing', 'the server tick (sweep) starts it');
});

test('a phone that drops during loading holds the start; back before 15 s it is on the loading screen, READY reset', () => {
  let now = 0;
  const room = new Room('FLOW', () => now, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  const rada = seat(room, 'b', 'rada');
  room.navigate(1);
  room.ready('b');
  room.disconnect('b');
  room.ready('a');
  assert.equal(phase(room), 'loading', 'rada dropped: alex waits for her');
  now += RESERVE_MS - 1000;
  room.sweep();
  assert.equal(phase(room), 'loading');
  assert.equal(room.snapshot().players.find((p) => p.character === 'rada')?.reconnect, 1);
  const back = room.join('b2', 'FLOW', rada);
  assert.ok(back.ok && back.character === 'rada');
  const view = room.snapshot().players.find((p) => p.character === 'rada');
  assert.equal(view?.connected, true);
  assert.equal(view?.ready, false, 'her READY from before the drop is gone (the page loads again)');
  assert.equal(view?.reconnect, undefined, 'the countdown is gone');
  now += 5000;
  assert.equal(room.sweep(), false);
  assert.equal(phase(room), 'loading', 'not freed after the old 15 s, and still not READY');
  assert.equal(room.ready('b2'), true);
  assert.equal(phase(room), 'playing');
});
test('a dropped seat that is not back in 15 s is freed during loading, then the READY ones start', () => {
  let now = 0;
  const room = new Room('FLOW', () => now, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  seat(room, 'b', 'rada');
  seat(room, 'c', 'marica');
  room.navigate(1);
  room.disconnect('b');
  now += 3000;
  room.disconnect('c');
  room.ready('a');
  assert.equal(phase(room), 'loading', 'two seats away hold the start');
  now = RESERVE_MS + 1;
  room.sweep();
  assert.equal(phase(room), 'loading', 'rada freed, marica still has 3 s');
  assert.equal(room.snapshot().players.some((p) => p.character === 'rada'), false);
  now = RESERVE_MS + 3001;
  room.sweep();
  assert.equal(phase(room), 'playing', 'both freed: alex starts');
  assert.deepEqual(room.snapshot().players.map((p) => p.character), ['alex']);
});
test('everyone drops during loading: loading stays until the 15 s run out, then the lobby', () => {
  let now = 0;
  const room = new Room('FLOW', () => now, { flow: true });
  room.chooseMode('heat');
  const alex = seat(room, 'a', 'alex');
  seat(room, 'b', 'rada');
  room.navigate(1);
  room.disconnect('a');
  room.disconnect('b');
  now += RESERVE_MS - 200;
  room.sweep();
  assert.equal(phase(room), 'loading', 'still waiting just before 15 s');
  assert.equal(room.join('a2', 'FLOW', alex).ok, true, 'alex can come back to it');
  room.disconnect('a2');
  now += 300;
  room.sweep();
  assert.equal(phase(room), 'loading', "alex's new drop has its own 15 s");
  assert.equal(room.snapshot().players.some((p) => p.character === 'rada'), false, 'rada freed');
  now += RESERVE_MS;
  assert.equal(room.sweep(), true);
  assert.equal(phase(room), 'lobby');
  assert.equal(room.snapshot().players.length, 0, 'freed');
});
test('replay from a result goes through the loading screen again, READY reset; so does a level from the select', () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  room.navigate(1);
  room.ready('a');
  // A scripted holder's last finale tick (as tests/celebration.test.ts), then the Room picks up the result.
  const end = (r: Room) => {
    const round = (r as unknown as { round: ThermalRound }).round;
    Object.assign(round, { temperature: ROUND.target, holdTicks: ROUND.holdTicks - 1 });
    round.tick({ radiators: 1, windows: 0, away: false });
    r.tick();
  };
  end(room);
  assert.equal(phase(room), 'won');
  assert.equal(room.navigate('replay').ok, true);
  assert.equal(phase(room), 'loading', 'replay: the loading screen');
  assert.equal(room.snapshot().players[0]?.ready, false);
  room.ready('a');
  assert.equal(phase(room), 'playing');
  end(room);
  assert.equal(room.navigate('select').ok, true);
  assert.equal(room.navigate(1).ok, true);
  assert.equal(phase(room), 'loading', 'a level from the select: loading again');
  assert.equal(room.snapshot().players[0]?.ready, false, 'READY starts over');
});
