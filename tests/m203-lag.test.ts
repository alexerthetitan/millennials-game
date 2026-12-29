// M-203: the phone's measuring view: what it writes down of hitches, places and the line.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLagLog, LAG } from '../client/lag.ts';

const held = { programs: 10, textures: 5, geometries: 8, calls: 100, triangles: 1000 };
test('a hitch is written down with its place and what was built in it', () => {
  const { log, frame } = createLagLog(0);
  for (let t = 0; t <= 160; t += 16) frame(t, 4, { room: 'hall', act: 1 }, held);
  frame(3160, 2900, { room: 'kitchen', act: 1, moment: 'chase x' }, { ...held, programs: 14, textures: 9 });
  assert.equal(log.hitches.length, 1);
  assert.deepEqual(log.hitches[0], { room: 'kitchen', act: 1, moment: 'chase x', at: 3.2, ms: 3000, work: 2900, programs: 4, textures: 4, geometries: 0 });
  assert.equal(log.places['1 hall'].frames, 10);
  assert.equal(log.places['1 hall'].late, 0);
  assert.equal(log.places['1 kitchen'].longest, 3000);
});
test('the time a page was away is no hitch, and only the longest are kept', () => {
  const { log, frame, rest } = createLagLog(0);
  frame(0, 1, { room: 'bath', act: 1 }, held);
  rest();
  frame(90000, 1, { room: 'bath', act: 1 }, held);
  assert.equal(log.hitches.length, 0);
  let t = 90000;
  for (let i = 0; i < LAG.most + 5; i++) frame(t += 200 + i, 1, { room: 'bath', act: 1 }, held);
  assert.equal(log.hitches.length, LAG.most);
  assert.equal(Math.min(...log.hitches.map((h) => h.ms)), 205);
  assert.ok(log.minutes.length >= 2);
});
test('late snapshots, and one error many times', () => {
  const { log, snapshot, note } = createLagLog(0);
  for (const at of [0, 50, 100, 400]) snapshot(at);
  assert.deepEqual([log.net.snapshots, log.net.late, log.net.longest], [4, 1, 300]);
  note(5, 'error: x'); note(9, 'error: x');
  assert.deepEqual(log.notes, [{ at: 0, what: 'error: x', times: 2 }]);
});
