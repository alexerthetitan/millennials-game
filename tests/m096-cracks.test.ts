// M-096: Marică's monitor cracks with every hint and breaks for good once the last one has been read and put away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Computer } from '../server/pc.ts';
import { cracksOf } from '../shared/cracks.ts';
import type { ItemKind } from '../shared/level/items.ts';
import { crackStep } from '../shared/pc.ts';

const none = new Set<ItemKind>();

test('a crack a hint; it breaks when the last one is put away, not before', () => {
  const pc = new Computer(), steps: number[] = [];
  for (let i = 0; i < 3; i++) {
    steps.push(crackStep({ open: [...pc.open], ...(pc.spent(none) ? { spent: true } : {}) }));
    pc.leave(none);
    assert.ok(!pc.broken);
    pc.hint(none, []);
  }
  steps.push(crackStep({ open: [...pc.open], ...(pc.spent(none) ? { spent: true } : {}) }));
  assert.deepEqual(steps, [0, 1, 2, 3]);
  assert.ok(!pc.broken, 'the last hint can be read first');
  pc.leave(none);
  assert.ok(pc.broken);
});

test('the same cracks on every page', () => {
  const hit = [{ x: .5, y: .5, reach: 1, rays: 9, rings: 2, seed: 3 }];
  assert.deepEqual(cracksOf(hit), cracksOf(hit));
});

test('what is used up already needs no hint: the last one left is the last', () => {
  const pc = new Computer(), used = new Set<ItemKind>(['cheie', 'ulei']);
  pc.hint(used, []);
  assert.ok(pc.spent(used) && !pc.spent(none));
  assert.ok(!new Computer().spent(used), 'nothing opened: nothing to break');
});
