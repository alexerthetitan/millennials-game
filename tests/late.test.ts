import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HZ } from '../shared/constants.ts';
import { lateness } from '../shared/late.ts';

const MS = 1000 / HZ;

test('a server tick that drifts 1 ms per tick is never late', () => {
  const lag = lateness();
  let worst = 0;
  for (let tick = 0; tick < 20 * 60 * 15; tick++) worst = Math.max(worst, lag(tick, tick * (MS + 1)));
  assert.ok(worst < 100, `worst lateness ${worst} ms`);
});

test('snapshots queued by a 3 s freeze are late, the page recovers after it', () => {
  const lag = lateness();
  for (let tick = 0; tick < 100; tick++) lag(tick, tick * MS);
  // Ticks 100..159 were sent during the freeze and all arrive at 8000 ms.
  const queued = Array.from({ length: 60 }, (_, i) => lag(100 + i, 8000));
  assert.ok(queued[0] > 2500, `first queued ${queued[0]} ms`);
  assert.ok(queued.filter((late) => late >= 500).length > 40);
  let late = 0;
  for (let tick = 160; tick < 160 + 20 * 30; tick++) late = lag(tick, 8000 + (tick - 159) * MS);
  assert.ok(late < 500, `still ${late} ms late 30 s after the freeze`);
});

test('a pause this page did not see (its phone was away) is forgotten after 2 s, not after minutes', () => {
  const lag = lateness();
  for (let tick = 0; tick < 200; tick++) lag(tick, tick * MS);
  // 60 s in which the server's tick stood still and the page's clock did not.
  assert.ok(lag(200, 200 * MS + 60_000) > 59_000);
  let late = 0;
  for (let tick = 201; tick < 200 + 2.5 * HZ; tick++) late = lag(tick, tick * MS + 60_000);
  assert.ok(late < 100, `still ${late} ms late`);
  // And a freeze after that is a freeze again.
  assert.ok(lag(260, 260 * MS + 63_000) > 2500);
});
