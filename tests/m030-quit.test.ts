import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';

// M-030 step 4: "Ieși din cameră" from the phone menu.

test('quit in the lobby frees the character at once; in a round the seat waits for a rejoin with the token', () => {
  const room = new Room('QUIT', () => 0);
  const a = room.join('a', 'QUIT');
  assert.ok(a.ok);
  room.pick('a', 'alex');
  room.quit('a');
  assert.equal(room.snapshot().players.length, 0, 'lobby: gone at once, no 15 s reserve');
  const b = room.join('b', 'QUIT');
  assert.ok(b.ok);
  assert.equal(room.pick('b', 'alex').ok, true, 'alex is free for someone else');
  room.join('c', 'QUIT');
  room.pick('c', 'rada');
  room.navigate('select');
  room.navigate(1);
  const token = (b as { token: string }).token;
  room.quit('b');
  const alex = room.snapshot().players.find((p) => p.character === 'alex');
  assert.ok(alex && !alex.connected, 'round: the seat stays, offline');
  const back = room.join('b2', 'QUIT', token);
  assert.ok(back.ok && back.character === 'alex', 'the same code and token bring the player back to alex');
});
