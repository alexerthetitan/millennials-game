// M-096: Marică's monitor cracks with every hint and breaks for good once the last one has been read and put away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Computer } from '../server/pc.ts';
import { cracksOf } from '../shared/cracks.ts';
import { crackStep } from '../shared/pc.ts';

const builds = new Map();
for (const id of ['barricade', 'jam', 'bleed', 'trap']) builds.set(id, { n: 0 });

test('a crack a hint; it breaks when the last one is put away, not before', () => {
  const pc = new Computer(), steps: number[] = [];
  for (let i = 0; i < 3; i++) {
    steps.push(crackStep({ open: [...pc.open], ...(pc.spent(builds) ? { spent: true } : {}) }));
    pc.leave(builds);
    assert.ok(!pc.broken);
    pc.hint(builds, []);
  }
  steps.push(crackStep({ open: [...pc.open], ...(pc.spent(builds) ? { spent: true } : {}) }));
  assert.deepEqual(steps, [0, 1, 2, 3]);
  assert.ok(!pc.broken, 'the last hint can be read first');
  pc.leave(builds);
  assert.ok(pc.broken);
});

test('where fewer builds can be made, the last of those is the last', () => {
  const pc = new Computer(['jam']);
  pc.hint(builds, []);
  assert.ok(pc.spent(builds));
  assert.ok(!new Computer([]).spent(builds), 'none to open: nothing to break');
});

test('the same cracks on every page', () => {
  const hit = [{ x: .5, y: .5, reach: 1, rays: 9, rings: 2, seed: 3 }];
  assert.deepEqual(cracksOf(hit), cracksOf(hit));
});

test('what the team has made already needs no hint: the last one left is the last', () => {
  const pc = new Computer(['jam', 'trap']), made = new Map(builds).set('trap', { n: 3, done: true });
  pc.hint(made, []);
  assert.ok(pc.spent(made) && !pc.spent(builds));
});
