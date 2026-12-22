// M-054 step 4: a sweater before 16 °C, cold legs after it: the same slow, never both.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { cues } from '../shared/cues.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { hiding } from '../shared/strings.ro.ts';

test('the sweater ends with act 2: from 16 °C the snapshot says cold, and no wool is heard', () => {
  const room = new Room('WOOL', undefined, { ejects: false });
  room.join('one', 'WOOL');
  room.pick('one', 'alex');
  assert.equal(room.start().ok, true);
  const inside = room as unknown as { sessions: Map<string, { sweaterUntil?: number }>; round: ThermalRound };
  const session = [...inside.sessions.values()][0], me = () => room.snapshot().players[0];
  room.tick();
  const before = room.snapshot();
  session.sweaterUntil = 60 * HZ;
  assert.deepEqual([me().sweater, me().cold], [true, undefined]);
  assert.ok(cues(before, room.snapshot(), 'alex').some((c) => c.name === 'clothesDrop'), 'a rustle');
  inside.round.temperature = ACTS.horror;
  room.tick();
  assert.deepEqual([me().sweater, me().cold], [undefined, true]);
  session.sweaterUntil = undefined;
  const calm = room.snapshot();
  session.sweaterUntil = 60 * HZ;
  assert.ok(!cues(calm, room.snapshot(), 'alex').some((c) => c.name === 'clothesDrop'));
  assert.notEqual(hiding.cold, hiding.sweater);
  assert.doesNotMatch(hiding.cold, /pulover/i);
});
