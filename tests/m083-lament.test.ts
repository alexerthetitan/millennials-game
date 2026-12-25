import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lament, lossEnding } from '../host/losing/flow.ts';
import type { LossOptions } from '../host/losing/scene.ts';
import { HOLD_MS, seen as before } from '../host/skip.ts';
import { page } from './screen.ts';

type Any = any;
const element = page.element;
page.open();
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
  assert.equal(page.listening(), 0);
  assert.equal(lossEnding(false, ['alex'], false), undefined);
});

test('M-083, M-123: whole every time; skipped only once it was seen to its end; a new round stops it without the recap', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const shown: LossOptions[] = [], told: Any[] = [];
  let ended = 0, stopped = 0, close = () => {};
  const scene = (_panel: Any, options: LossOptions, onEnd: () => void) => { shown.push(options); close = onEnd; return { skip: onEnd, stop() { stopped++; } }; };
  const play = () => lament(element(), 'scene', { ...room, scene, tell: (step) => told.push(step) }, () => ended++);
  const hold = () => { page.fire('keydown'); t.mock.timers.tick(HOLD_MS); page.fire('keyup'); };
  play()();
  assert.equal(before.has('loss'), false, 'a new round broke it off');
  play();
  hold();
  assert.equal(ended, 0, 'the first time');
  close();
  assert.deepEqual([ended, before.has('loss')], [1, true]);
  play();
  hold();
  assert.equal(ended, 2);
  assert.deepEqual(told, ['over']);
  play()();
  hold();
  assert.deepEqual([ended, stopped], [2, 4]);
  assert.deepEqual(shown.map(({ from }) => from), [0, 0, 0, 0]);
  assert.equal(shown[0].visit, 'side');
  assert.notEqual(shown[1].visit, 'side');
});
