// M-203: behind the losing screen the phones build the next try's flat; the TV's button waits for those that are here.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { ACTS } from '../shared/constants.ts';
import { preparing } from '../shared/levels.ts';

test('the TV waits for every phone that is here, and each loss asks anew', () => {
  const room = new Room('AGAIN', () => 0, { ejects: false });
  room.join('a', 'AGAIN'); room.pick('a', 'alex');
  room.join('b', 'AGAIN'); room.pick('b', 'rada');
  assert.ok(room.start().ok);
  assert.equal(room.loaded('a'), false, 'not in a round');
  type Inside = { sessions: Map<string, { character: string | null }>; round: { temperature: number }; lose(s: object): void };
  const inside = room as unknown as Inside;
  const lose = () => {
    for (const s of inside.sessions.values()) if (s.character) inside.lose(s);
    room.tick();
    assert.equal(room.snapshot().phase, 'lost');
  };
  // Past the first checkpoint, so that there is something to go back to.
  inside.round.temperature = ACTS.horror;
  room.tick();
  lose();
  assert.equal(preparing(room.snapshot()), true);
  assert.equal(room.loaded('a', 0), false, 'a word from the loading screen comes too late');
  assert.equal(room.loaded('a'), true);
  assert.equal(room.loaded('a'), false, 'once');
  assert.equal(preparing(room.snapshot()), true, 'one is still at it');
  room.disconnect('b');
  assert.equal(preparing(room.snapshot()), false, 'nobody waits for a phone that is gone');
  assert.ok(room.again(0).ok);
  lose();
  assert.equal(preparing(room.snapshot()), true);
});
