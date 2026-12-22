// M-030 step 11: the first-round hints must not repeat what the loading screen just said (no run of 4 words shared).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controls, loading } from '../shared/strings.ro.ts';

const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
const runs = (text: string, n: number) => {
  const w = words(text);
  return new Set(w.slice(0, Math.max(0, w.length - n + 1)).map((_, i) => w.slice(i, i + n).join(' ')));
};

test('no first-round hint shares 4 words in a row with a how-to page (TV or phone)', () => {
  const pages = loading.pages.flatMap((page) => [...page.lines, ...(page.laptop ?? [])]).join(' | ');
  for (const [name, hint] of Object.entries(controls.firstHints)) {
    const shared = [...runs(hint, 4)].filter((run) => words(pages).join(' ').includes(run));
    assert.deepEqual(shared, [], `hint "${name}" repeats the loading screen`);
  }
});
