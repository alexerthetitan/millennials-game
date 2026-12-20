import assert from 'node:assert/strict';
import test from 'node:test';

// M-028 step 3: stars saved per level on the TV. host/progress.ts imports the lobby (document): a stub is enough.
Object.assign(globalThis, { document: { title: '', querySelector: () => null, createElement: () => ({}) } });
const { progress } = await import('../host/progress.ts');

test('stars: saved per level, only when better; private mode keeps them in memory', () => {
  const values = new Map<string, string>();
  const storage = () => ({ getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } });
  const save = progress(storage);
  assert.equal(save.stars(), 0);
  save.record(2);
  save.record(1);
  assert.equal(save.stars(), 2);
  assert.equal(progress(storage).stars(), 2, 'a new TV page reads it back');
  save.record(3);
  assert.equal(values.get('millennials.level1.stars'), '3');
  const none = progress(() => { throw new Error('no storage'); });
  none.record(2);
  assert.equal(none.stars(), 2);
});
