import assert from 'node:assert/strict';
import test from 'node:test';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HABIT, HZ } from '../shared/constants.ts';
import type { Player } from '../shared/protocol.ts';
import { world } from './places.ts';

// M-026 step 5: one lecture he chooses per player per act; a second catch in the act is a 20 s sweater on the spot.
type Inner = { cycle: string; cycleLeft: number; pose: { x: number; z: number; yaw: number }; state: string; path: unknown[];
  pause: number; lectured: Map<string, number>; spared: Map<string, number> };
const inner = (sebi: Sebi) => sebi as unknown as Inner;

function hunting(act: 1 | 2 | 3 = 1) {
  const round = new ThermalRound();
  Object.assign(round, { act });
  const sebi = new Sebi(0);
  const alex = { character: 'alex', connected: true, x: 6.0, z: 8.3, yaw: 0 } as Player;
  const w = world({ round, closed: [], dark: [], players: [alex] });
  const here = inner(sebi);
  Object.assign(here, { cycle: 'hunt', cycleLeft: 25 * HZ, state: 'Hunt', path: [], pause: 10 * HZ, pose: { x: 6.0, z: 9.5, yaw: 0 } });
  const step = () => { round.tick(); sebi.tick(w); };
  return { round, sebi, alex, w, here, step };
}

test('the first catch of the act is the ear and the lecture', () => {
  const t = hunting();
  t.step();
  assert.equal(t.sebi.snapshot().state, 'EjectPlayer');
  for (let i = 0; i < 3 * HZ && !t.sebi.captive(); i++) t.step();
  assert.ok(t.sebi.captive(), 'he holds the ear');
  assert.equal(t.sebi.takeSweatered(), null);
});

test('a second catch in the same act: the sweater on the spot, no lecture, and he leaves them for 20 s', () => {
  const t = hunting();
  t.here.lectured.set('alex', 1);
  let wrapped: string | null = null;
  for (let i = 0; i < 3 * HZ && !wrapped; i++) { t.step(); wrapped = t.sebi.takeSweatered(); }
  assert.equal(wrapped, 'alex');
  assert.equal(t.sebi.captive(), undefined, 'no ear');
  assert.notEqual(t.sebi.snapshot().state, 'Lecture');
  assert.equal(t.sebi.snapshot().say?.id, 'L09');
  assert.equal(t.sebi.sweaters, 1);
  assert.ok(t.here.spared.get('alex')! >= t.round.elapsed + HABIT.capSweaterTicks - 2);
  // Still the hunt, and Alex in front of him is left alone while the sweater lasts.
  assert.equal(t.sebi.snapshot().cycle?.phase, 'hunt');
  for (let i = 0; i < 10 * HZ; i++) {
    t.step();
    assert.notEqual(t.sebi.snapshot().state, 'EjectPlayer', `left alone (${i / HZ} s)`);
    t.here.cycleLeft = 25 * HZ;
  }
  assert.equal(HABIT.capSweaterTicks, 20 * HZ);
});

test('a lecture in act 1 does not count in act 2', () => {
  const t = hunting(2);
  t.here.lectured.set('alex', 1);
  t.step();
  assert.equal(t.sebi.snapshot().state, 'EjectPlayer');
  for (let i = 0; i < 3 * HZ && !t.sebi.captive(); i++) t.step();
  assert.ok(t.sebi.captive());
});

test('a wrapped player staying in his room (acts 1–2 calm) is not caught again every tick', () => {
  const t = hunting();
  Object.assign(t.here, { cycle: 'calm', cycleLeft: 1e6, state: 'Investigate', pose: { x: 1.6, z: 3.6, yaw: -Math.PI / 2 } });
  Object.assign(t.alex, { x: 2.6, z: 3.6 });
  (t.sebi as unknown as { ejects: boolean }).ejects = true;
  t.here.lectured.set('alex', 1);
  for (let i = 0; i < 10 * HZ; i++) { t.step(); t.sebi.takeSweatered(); }
  assert.equal(t.sebi.sweaters, 1, 'one sweater, then left alone');
});
