import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page } from './screen.ts';
import { createSeen, HOLD_MS, holdToSkip, seen } from '../host/skip.ts';

page.open();

test('M-123: a scene never seen cannot be skipped, and its keys do nothing behind it', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let skips = 0;
  const end = holdToSkip('win', () => skips++);
  assert.equal(page.fire('keydown'), true);
  t.mock.timers.tick(HOLD_MS * 2);
  page.fire('keyup');
  assert.equal(skips, 0);
  end();
  assert.equal(page.listening(), 0);
});

test('M-123: a seen one: three seconds of one key, once per press; let go, another window or a tap: nothing', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  seen.add('opening');
  let skips = 0;
  const end = holdToSkip('opening', () => skips++);
  page.fire('keydown'); t.mock.timers.tick(HOLD_MS - 1); page.fire('keyup'); t.mock.timers.tick(HOLD_MS);
  assert.equal(skips, 0, 'let go');
  page.fire('keydown'); t.mock.timers.tick(HOLD_MS - 1); page.fire('blur'); t.mock.timers.tick(HOLD_MS);
  assert.equal(skips, 0, 'another window');
  page.fire('keydown', 'Shift'); page.fire('keydown', 'r', { metaKey: true }); t.mock.timers.tick(HOLD_MS);
  assert.equal(skips, 0, 'the computer\'s own keys');
  page.fire('keydown', 'a'); page.fire('keydown', 'b'); page.fire('keyup', 'b'); t.mock.timers.tick(HOLD_MS);
  assert.equal(skips, 1, 'the first key is still down');
  page.fire('keydown', 'a', { repeat: true }); t.mock.timers.tick(HOLD_MS);
  assert.equal(skips, 1, 'once per press');
  end();
  assert.equal(page.fire('keydown', 'a', { repeat: true }), true, 'the held key does not reach what comes next');
  page.fire('keyup', 'a');
  assert.equal(page.listening(), 0);
});

test('M-123: ended while held, its key-up lost: the next press is free', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const end = holdToSkip('opening', () => {});
  page.fire('keydown');
  end();
  assert.equal(page.fire('keydown', 'Enter'), false);
  assert.equal(page.listening(), 0);
});

test('M-123: which scenes were seen: each by itself, over a reload, and with storage refused or broken', () => {
  const kept = new Map<string, string>();
  const storage = () => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } });
  createSeen(storage).add('loss');
  assert.deepEqual([createSeen(storage).has('loss'), createSeen(storage).has('win')], [true, false]);
  for (const bad of ['{', '{"loss":1}', 'null']) { kept.set('millennials.seen', bad); assert.equal(createSeen(storage).has('loss'), false); }
  const none = createSeen(() => { throw new Error('refused'); });
  none.add('win');
  assert.equal(none.has('win'), true);
});
