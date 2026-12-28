// M-130: the slipper that ends the chase lands first, and a phone that is gone holds everything still.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chase } from '../server/chase.ts';
import { LANDS, REACH } from '../shared/act1/slipper.ts';
import { DANGER, CHASES } from '../shared/chases.ts';

const run = (pick: 0 | 1, press: (part: string) => boolean) => {
  const it = new Chase('slipper', 'alex', 0), at = new Map<string, number>();
  let mark = 0;
  for (let now = 1; now < 600; now++) {
    const v = it.view();
    if (!at.has(v.part)) at.set(v.part, v.at);
    if (v.part === 'pick' && now === v.at + 10) it.act({ part: 'pick', at: now, pick }, now);
    for (const m of v.marks ?? []) { if (m.hit === undefined && m.at === now && press(v.part)) it.act({ part: v.part, at: now }, now); if (v.part === 'low' || v.part === 'door') mark = m.at; }
    if (it.tick(now, true)) break;
  }
  return { it, at, mark };
};

test('the third miss: the slipper is on the floor before he comes for them', () => {
  assert.equal(DANGER.slipper.steps, 3);
  const { at, mark } = run(0, () => false);
  assert.ok(at.has('caught'), [...at.keys()].join());
  assert.ok(at.get('caught')! >= mark + REACH + LANDS, 'it has landed');
  for (const part of ['low', 'door']) { const it = CHASES.slipper.parts[part] as unknown as { marks: number[][]; lands: number; ticks: number }; assert.ok(it.marks[0][0] + it.lands < it.ticks, part + ' is long enough for it'); }
});
