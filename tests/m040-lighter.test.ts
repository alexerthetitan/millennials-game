// M-040 B4: the phone's lighter picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLighter, LIGHTER } from '../client/lighter.ts';

const run = (light: ReturnType<typeof createLighter>, from: number, ms: number, each: number) => {
  let now = from;
  while (now < from + ms) { now += each; light.frame(now); }
  return now;
};

test('M-040: a slow phone steps down once per 3 s, never up again, and stops at the last step', () => {
  const steps: number[] = [], light = createLighter((step) => steps.push(step));
  let now = run(light, 0, 2800, 45);
  assert.deepEqual(steps, [], 'not before three seconds');
  now = run(light, now, 600, 45);
  assert.deepEqual(steps, [1]);
  now = run(light, now, 30000, 45);
  assert.deepEqual(steps, [1, 2, 3, 4]);
  now = run(light, now, 30000, 16);
  assert.equal(light.step, 2 + LIGHTER.ratios.length, 'never back up');
});

test('M-040: 60 and 30 pictures a second, one hitch and a hidden page change nothing', () => {
  const steps: number[] = [], light = createLighter((step) => steps.push(step));
  let now = run(light, 0, 10000, 1000 / 60);
  now = run(light, now, 10000, 1000 / 30);
  now = run(light, now + 60000, 5000, 1000 / 60);
  light.frame(now + 300);
  run(light, now + 300, 6000, 1000 / 60);
  assert.deepEqual(steps, []);
});
