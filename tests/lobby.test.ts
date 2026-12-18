import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';

const code = 'ABCD';

test('only phones with the room code can join', () => {
  const room = new Room(code);

  assert.equal(room.join('phone-1', 'WXYZ').ok, false);
  assert.equal(room.pick('phone-1', 'alex').ok, false);

  const joined = room.join('phone-1', code);
  assert.equal(joined.ok, true);
  assert.equal(joined.character, null);
  assert.ok(joined.token.length > 0);
});

test('the room validates character picks and only reserves each character once', () => {
  const room = new Room(code);
  assert.equal(room.join('phone-1', code).ok, true);
  assert.equal(room.join('phone-2', code).ok, true);
  assert.equal(room.join('phone-3', code).ok, true);

  assert.equal(room.pick('phone-1', 'unknown').ok, false);
  assert.equal(room.pick('phone-1', 'alex').ok, true);
  assert.equal(room.pick('phone-2', 'rada').ok, true);
  assert.equal(room.pick('phone-3', 'alex').ok, false);
  assert.deepEqual(room.snapshot().players.map((player) => player.character).sort(), ['alex', 'rada']);
  assert.equal(room.pick('phone-3', 'marica').ok, true);
});

test('a disconnected phone keeps its character and can resume with its token', () => {
  const room = new Room(code);
  const joined = room.join('phone-1', code);
  assert.equal(joined.ok, true);
  assert.equal(room.pick('phone-1', 'klax').ok, true);

  room.disconnect('phone-1');
  assert.equal(room.snapshot().players.find((player) => player.character === 'klax')?.connected, false);
  assert.equal(room.join('phone-2', code).ok, true);
  assert.equal(room.pick('phone-2', 'klax').ok, false);
  assert.equal(room.join('wrong-code', 'WXYZ', joined.token).ok, false);

  const resumed = room.join('phone-1-reconnected', code, joined.token);
  assert.equal(resumed.ok, true);
  assert.equal(resumed.character, 'klax');
  assert.equal(room.snapshot().players.find((player) => player.character === 'klax')?.connected, true);
  assert.equal(room.snapshot().players.filter((player) => player.character === 'klax').length, 1);
  assert.equal(JSON.stringify(room.snapshot()).includes(joined.token), false);
  assert.equal(JSON.stringify(room.snapshot()).includes(resumed.token), false);
});

test('starting requires two connected phones with characters', () => {
  const room = new Room(code);
  assert.equal(room.snapshot().phase, 'lobby');
  assert.equal(room.start().ok, false);
  assert.equal(room.join('phone-1', code).ok, true);
  assert.equal(room.pick('phone-1', 'alex').ok, true);
  assert.equal(room.join('phone-2', code).ok, true);
  assert.equal(room.start().ok, false);
  assert.equal(room.pick('phone-2', 'rada').ok, true);
  const thirdPhone = room.join('phone-3', code);
  assert.equal(thirdPhone.ok, true);
  room.disconnect('phone-2');
  assert.equal(room.start().ok, false);
  assert.equal(room.snapshot().phase, 'lobby');

  assert.equal(room.pick('phone-3', 'marica').ok, true);
  assert.equal(room.start().ok, true);
  assert.equal(room.snapshot().phase, 'playing');
});

test('a running round advances its tick and accepts only returning phones', () => {
  const room = new Room(code);
  const joined = room.join('phone-1', code);
  assert.equal(joined.ok, true);
  assert.equal(room.pick('phone-1', 'alex').ok, true);
  assert.equal(room.join('phone-2', code).ok, true);
  assert.equal(room.pick('phone-2', 'rada').ok, true);
  assert.equal(room.start().ok, true);

  const tick = room.snapshot().tick;
  room.tick();
  assert.equal(room.snapshot().tick, tick + 1);
  assert.equal(room.join('phone-3', code).ok, false);
  assert.equal(room.join('phone-3', code, 'unrecognized-token').ok, false);

  room.disconnect('phone-1');
  const resumed = room.join('phone-1-reconnected', code, joined.token);
  assert.equal(resumed.ok, true);
  assert.equal(resumed.character, 'alex');
  assert.equal(room.snapshot().phase, 'playing');
});

test('only the leader starts level one, with fresh positions on replay', () => {
  const room = new Room('ABCD');
  room.join('one', 'ABCD');
  room.join('two', 'ABCD');
  room.pick('two', 'klax');
  room.pick('one', 'rada');
  assert.equal(room.navigate('two', 'select').ok, true);
  assert.equal(room.navigate('one', 1).ok, false);
  for (const id of [2,3,'1',null]) assert.equal(room.navigate('two', id).ok, false);
  assert.equal(room.navigate('two', 1).ok, true);
  const spawn = room.snapshot().players;
  room.input('one', {x: 1, z: 0, yaw: 2});
  room.tick();
  assert.notDeepEqual(room.snapshot().players, spawn);
  room.navigate('two', 'select');
  room.restore();
  assert.equal(room.navigate('two', 2).ok, false);
  assert.equal(room.navigate('two', 1).ok, true);
  room.tick();
  assert.deepEqual(room.snapshot().players, spawn);
  assert.equal(room.snapshot().cleared, true);
  assert.equal(new Room('EFGH').snapshot().cleared, false);
});

test('movement acknowledgment follows server ticks and ignores stale commands', () => {
  const room = new Room(code);
  room.join('one', code);
  room.pick('one', 'alex');
  room.join('two', code);
  room.pick('two', 'rada');
  room.start();
  const spawn = room.snapshot().players[0];
  room.input('one', {x: 0, z: 1, yaw: 0, seq: 10});
  room.input('one', {x: 0, z: -1, yaw: 0, seq: 9});
  assert.equal(room.snapshot().players[0].ack, undefined);
  room.tick();
  const moved = room.snapshot().players[0];
  assert.equal(moved.ack, 10);
  assert.ok(moved.z > spawn.z);
});
