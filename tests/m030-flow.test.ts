import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { LOADING_MS, RESERVE_MS } from '../shared/constants.ts';

// M-030 step 11: mode screen → lobby → loading screen → READY → round (the real server's flow).

function seat(room: Room, socket: string, character: 'alex' | 'rada' | 'marica' | 'klax') {
  const joined = room.join(socket, 'FLOW');
  assert.ok(joined.ok, 'joins');
  assert.equal(room.pick(socket, character).ok, true);
  return (joined as { token: string }).token;
}

test('no room before the TV picks a mode; then the lobby carries the mode', () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  assert.equal(room.snapshot().phase, 'mode');
  assert.equal(room.snapshot().mode, undefined);
  assert.deepEqual(room.join('a', 'FLOW'), { ok: false, error: 'noRoom' });
  assert.equal(room.chooseMode('nope').ok, false);
  assert.equal(room.chooseMode('heat').ok, true);
  assert.equal(room.snapshot().phase, 'lobby');
  assert.deepEqual(room.snapshot().mode, { id: 'heat', min: 1, max: 4 });
  seat(room, 'a', 'alex');
});

test('START opens the loading screen; the round starts when every connected player is READY', () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  assert.equal(room.navigate(1).ok, false, 'nobody yet');
  seat(room, 'a', 'alex');
  seat(room, 'b', 'rada');
  assert.equal(room.navigate(1).ok, true);
  assert.equal(room.snapshot().phase, 'loading');
  assert.deepEqual(room.snapshot().players.map((p) => p.ready), [false, false]);
  assert.equal(room.ready('a'), true);
  assert.equal(room.ready('a'), false, 'once');
  assert.equal(room.snapshot().phase, 'loading', 'rada still loading');
  assert.equal(room.join('late', 'FLOW').ok, false, 'no new players while loading');
  room.ready('b');
  assert.equal(room.snapshot().phase, 'playing');
  assert.equal(room.snapshot().players.every((p) => p.ready === undefined), true, 'READY is only shown while loading');
});

test('a phone that drops while loading holds the start for 45 s: back with its token it loads again, or the others start', () => {
  let now = 0;
  const room = new Room('FLOW', () => now, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  const rada = seat(room, 'b', 'rada');
  room.navigate(1);
  room.ready('b');
  room.disconnect('b');
  assert.equal(room.snapshot().players.find((p) => p.character === 'rada')?.reconnect, 45, 'M-046: 45 s');
  room.ready('a');
  room.sweep();
  assert.equal(room.snapshot().phase, 'loading', 'a dropped player holds the start while its 45 s run');
  const back = room.join('b2', 'FLOW', rada);
  assert.ok(back.ok && back.character === 'rada', 'the same token takes the seat back');
  assert.equal(room.snapshot().players.find((p) => p.character === 'rada')?.ready, false, 'a reloaded page loads again');
  room.ready('b2');
  assert.equal(room.snapshot().phase, 'playing', 'back and READY: the round starts');

  const freed = new Room('FLOW', () => now, { flow: true });
  freed.chooseMode('heat');
  seat(freed, 'a', 'alex');
  seat(freed, 'b', 'rada');
  freed.navigate(1);
  freed.ready('a');
  freed.disconnect('b');
  now += LOADING_MS + 1;
  freed.sweep();
  assert.equal(freed.snapshot().phase, 'playing', 'the 45 s ran out: the READY rest start');
  assert.deepEqual(freed.snapshot().players.map((p) => p.connected), [true, false], 'rada keeps her seat');

  const empty = new Room('FLOW', () => now, { flow: true });
  empty.chooseMode('heat');
  seat(empty, 'a', 'alex');
  empty.navigate(1);
  empty.disconnect('a');
  empty.sweep();
  assert.equal(empty.snapshot().phase, 'loading', 'a solo player who reloads keeps the loading screen');
  now += RESERVE_MS + 1;
  empty.sweep();
  assert.equal(empty.snapshot().phase, 'lobby', 'nobody left after 60 s: back to the lobby');
});

test('the TV can go back from the loading screen to the lobby; replay goes through the loading screen again', () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  seat(room, 'a', 'alex');
  room.navigate(1);
  assert.equal(room.navigate(1).ok, false);
  assert.equal(room.navigate('lobby').ok, true);
  assert.equal(room.snapshot().phase, 'lobby');
  room.navigate(1);
  room.ready('a');
  assert.equal(room.snapshot().phase, 'playing');
  (room as unknown as { phase: string }).phase = 'lost';
  assert.equal(room.navigate('replay').ok, true);
  assert.equal(room.snapshot().phase, 'loading');
  assert.equal(room.snapshot().players[0].ready, false);
});

test('tests and sims keep the old start (no flow): navigate(1) starts at once', () => {
  const room = new Room('FLOW', () => 0);
  seat(room, 'a', 'alex');
  room.navigate('select');
  assert.equal(room.navigate(1).ok, true);
  assert.equal(room.snapshot().phase, 'playing');
});

test('M-036: a phone that has the flat but has not pressed READY says so; a reloaded page starts over', () => {
  const room = new Room('FLOW', () => 0, { flow: true });
  room.chooseMode('heat');
  const alex = seat(room, 'a', 'alex');
  assert.equal(room.loaded('a'), false, 'only on the loading screen');
  room.navigate(1);
  assert.equal(room.snapshot().players[0].loaded, undefined);
  assert.equal(room.loaded('a'), true);
  assert.equal(room.loaded('a'), false, 'once');
  assert.deepEqual([room.snapshot().players[0].loaded, room.snapshot().players[0].ready, room.snapshot().phase], [true, false, 'loading']);
  room.disconnect('a');
  room.join('a2', 'FLOW', alex);
  assert.equal(room.snapshot().players[0].loaded, undefined);
  room.ready('a2');
  assert.equal(room.snapshot().players[0].loaded, undefined, 'not in the round');
});
