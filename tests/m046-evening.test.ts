import assert from 'node:assert/strict';
import test from 'node:test';
import { TakeDeck } from '../server/lecture.ts';
import { sebiTakes } from '../shared/data/sebi-questions.ts';

const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── Step 1: the lecture's answers ────────────────────────────────────────────────────────────────────────────────
/** The statements Sebi disagrees with. */
const AGAINST = ['therapy', 'burnout', 'waiters', 'spanking', 'hustle', 'billionaires', 'four-day', 'housing', 'poverty', 'young'];

test('no answer gives itself away with "De acord" or "Nu." first, and Sebi disagrees with half of the takes', () => {
  // "Nu mai cred în…" is a sentence of the card's own, not the label "Nu.".
  for (const take of sebiTakes) for (const answer of [take.answerSebi, take.answerOther]) assert.doesNotMatch(answer, /^(De acord|Nu[.,!])/, take.id);
  assert.equal(sebiTakes.filter((take) => AGAINST.includes(take.id)).length, 10);
  assert.equal(sebiTakes.length, 20);
});

test('a rematch draws the last round’s takes last', () => {
  for (let seed = 1; seed < 30; seed++) {
    const first = new TakeDeck(seeded(seed));
    const played = [...first.draw(3), ...first.draw(3)];
    const next = new TakeDeck(seeded(seed + 100), undefined, first.used);
    const order = [...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(2)];
    assert.equal(new Set(order).size, 20);
    assert.deepEqual(new Set(order.slice(14)), new Set(played));
  }
});
