import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lament, lossEnding } from '../host/losing/flow.ts';
import { SHORT_FROM } from '../host/losing/timeline.ts';
import type { LossOptions } from '../host/losing/scene.ts';

type Any = any;
const keys = new Set<Any>();
const element = (): Any => { const node: Any = { dataset: {}, children: [], addEventListener() {}, removeEventListener() {}, append() {}, replaceChildren(...items: Any[]) { node.children = items; } }; return node; };
Object.assign(globalThis, { document: { createElement: element }, window: { addEventListener: (_n: string, f: Any) => keys.add(f), removeEventListener: (_n: string, f: Any) => keys.delete(f) } });
const enter = () => { for (const f of [...keys]) f({ key: 'Enter', repeat: false, preventDefault() {} }); };
const later = () => new Promise((done) => setTimeout(done, 1));
const room = { who: ['alex'] as const, calm: false, spared: false };

test('M-083: a scene that cannot start, and no video for one player: the recap, once, and not before the caller can cancel it', async () => {
  let ended = 0;
  const broken = { ...room, scene: () => { throw new Error('test'); } };
  lament(element(), 'scene', broken, () => ended++);
  assert.equal(ended, 0);
  await later();
  assert.equal(ended, 1);
  lament(element(), 'scene', broken, () => ended++)();
  await later();
  assert.equal(ended, 1, 'cancelled');
  assert.equal(keys.size, 0);
  assert.equal(lossEnding(false, ['alex'], false), undefined);
});

test('M-083: the whole scene, then only its end; one key ends it; a new round stops it without the recap', () => {
  const seen: LossOptions[] = [];
  let ended = 0, stopped = 0;
  const scene = (_panel: Any, options: LossOptions, onEnd: () => void) => { seen.push(options); return { skip: onEnd, stop() { stopped++; } }; };
  lament(element(), 'scene', { ...room, scene }, () => ended++);
  enter();
  enter();
  assert.equal(ended, 1);
  const cancel = lament(element(), 'scene', { ...room, scene }, () => ended++);
  cancel();
  enter();
  assert.deepEqual([ended, stopped], [1, 2]);
  assert.deepEqual(seen.map(({ from }) => from), [0, SHORT_FROM]);
  assert.equal(seen[0].visit, 'side');
  assert.notEqual(seen[1].visit, 'side');
});
