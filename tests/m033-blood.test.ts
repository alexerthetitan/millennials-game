// M-033 B, the blood on the screen at a catch: whose phone, from when to when, and what it looks like over time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, statSync } from 'node:fs';
import { BLOOD, bloodAt, grabbed } from '../client/blood.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';

type Mine = Partial<Player>;
const shot = (tick: number, act: 1 | 2 | 3, mine: Mine = {}, friend: Mine = {}, phase = 'playing') => ({ phase, act, tick,
  players: [{ character: 'alex', connected: true, x: 0, z: 0, yaw: 0, ...mine }, { character: 'rada', connected: true, x: 0, z: 0, yaw: 0, ...friend }] }) as unknown as Snapshot;

test('blood only from 16 °C on, only on the phone of whoever he has', () => {
  assert.deepEqual(grabbed(shot(1, 3), shot(2, 3, { held: 'ear' }), 'alex'), { caught: true, held: true });
  assert.deepEqual(grabbed(shot(1, 3), shot(2, 3, { held: 'ear' }), 'rada'), { caught: false, held: false });
  for (const act of [1, 2] as const) assert.deepEqual(grabbed(shot(1, act), shot(2, act, { held: 'ear' }), 'alex'), { caught: false, held: false });
  // A second snapshot of the same catch is no second hit.
  assert.equal(grabbed(shot(2, 3, { held: 'ear' }), shot(3, 3, { held: 'ear' }), 'alex').caught, false);
});

test('caught for good at once: the hit, and then it goes; put out in Baia 2: no catch', () => {
  assert.deepEqual(grabbed(shot(1, 3, { locked: 'out' }), shot(2, 3, { ghost: true }), 'alex'), { caught: true, held: false });
  assert.equal(grabbed(shot(1, 3, { locked: 'in' }), shot(2, 3, { ghost: true }), 'alex').caught, false);
});

test('gone after the walk, a reconnect and a new round', () => {
  assert.equal(grabbed(shot(1, 3, { held: 'ear' }), shot(2, 3, { locked: 'in' }), 'alex').held, false);
  assert.equal(grabbed(undefined, shot(2, 3, { held: 'ear' }), 'alex').caught, false, 'a page that has just come in');
  assert.equal(grabbed(shot(1, 3), shot(90, 3, { held: 'ear' }), 'alex').caught, false, 'one that was away');
  assert.equal(grabbed(shot(1, 3, { held: 'ear' }), shot(2, 1, {}, {}, 'loading'), 'alex').held, false);
});

test('the hit, the run-down, the held edges and the end', () => {
  const at = (t: number, gone?: number, calm = false) => bloodAt(t, gone, calm);
  assert.ok(at(.05).splash > .99 && at(.05).flash > .5 && at(.05).run === 0);
  assert.ok(at(BLOOD.hit + BLOOD.run).run > .999);
  assert.ok(at(3).edge === 1 && at(3).flash === 0);
  assert.equal(at(5, BLOOD.fade).all, 0);
  assert.equal(at(.1, -.2).all, 1, 'let go later');
  // The swell is slow: never more than a tenth of it from one frame to the next.
  for (let t = 3; t < 8; t += 1 / 60) assert.ok(Math.abs(at(t + 1 / 60).swell - at(t).swell) < .1);
});

test('the switch against flicker: no flash, it fades in, and the edges stay as they are', () => {
  for (let t = 0; t < 6; t += .05) { const look = bloodAt(t, undefined, true); assert.equal(look.flash, 0); assert.equal(look.swell, .5); }
  assert.ok(bloodAt(.1, undefined, true).splash < .3 && bloodAt(BLOOD.calm, undefined, true).splash === 1);
});

test('six pictures, 0.7 MB at most', () => {
  const files = ['hit_1', 'hit_2', 'hit_3', 'edge_1', 'edge_2', 'veins'].map((name) => `client/gore/catch_${name}.webp`);
  assert.ok(files.every((file) => existsSync(file)));
  assert.ok(files.reduce((sum, file) => sum + statSync(file).size, 0) < 700_000);
});
