import test from 'node:test';
import assert from 'node:assert/strict';
import { HZ } from '../shared/constants.ts';
import { fillLevel } from '../shared/fx/level.ts';

test('M-065: water advances off camera, holds on pause, caps below the rim and reverses without jumping', () => {
  const level = fillLevel();
  assert.equal(level(0, true), 0);
  assert.equal(level(5 * HZ, false), .125);
  assert.equal(level(5 * HZ, false), .125);
  assert.equal(level(6 * HZ, true), .109);
  assert.equal(level(20 * HZ, false), .25);
  assert.equal(level(40 * HZ, false), 0);
  level(42 * HZ, true);
  assert.equal(level(44 * HZ, true, true), 0);
  assert.equal(level(45 * HZ, true), 0);
  assert.equal(level(0, false), 0);
});
