// M-096: a broken screen looks the same on every page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cracksOf } from '../shared/cracks.ts';

test('the same cracks on every page', () => {
  const hit = [{ x: .5, y: .5, reach: 1, rays: 9, rings: 2, seed: 3 }];
  assert.deepEqual(cracksOf(hit), cracksOf(hit));
});
