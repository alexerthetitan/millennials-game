import assert from 'node:assert/strict';
import test from 'node:test';
import { TakeDeck } from '../server/lecture.ts';
import { Room } from '../server/room.ts';
import { HZ, type Character } from '../shared/constants.ts';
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

// ── Step 2: phones that lock ─────────────────────────────────────────────────────────────────────────────────────
function lobby(...names: Character[]) {
  let now = 0;
  const room = new Room('EVEN', () => now, { flow: true });
  room.chooseMode('heat');
  const tokens: Record<string, string> = {};
  for (const name of names) {
    const joined = room.join(name, 'EVEN');
    assert.ok(joined.ok);
    tokens[name] = joined.token;
    assert.equal(room.pick(name, name).ok, true);
  }
  return { room, tokens, wait(ms: number) { for (const end = now + ms; now < end;) { now += 1000; if (room.playing) for (let i = 0; i < HZ; i++) room.tick(); else room.sweep(); } },
    seat: (name: string) => room.snapshot().players.find((p) => p.character === name) };
}

test('a phone away for 50 s on the loading screen: the round starts after 45, and it comes back into it as who it was', () => {
  const { room, tokens, wait, seat } = lobby('alex', 'rada');
  room.navigate(1);
  room.disconnect('rada');
  room.ready('alex');
  wait(44_000);
  assert.equal(room.snapshot().phase, 'loading');
  wait(1000);
  assert.equal(room.snapshot().phase, 'playing', 'no longer than 45 s');
  assert.equal(seat('rada')?.connected, false);
  wait(5000);
  assert.deepEqual(room.join('rada-2', 'EVEN', tokens.rada), { ok: true, token: tokens.rada, character: 'rada' });
  const before = seat('rada')!;
  for (let i = 0; i < 10; i++) { room.input('rada-2', { x: 0, z: 1, yaw: 0, seq: i }); room.tick(); }
  const after = seat('rada')!;
  assert.ok(after.connected && Math.hypot(after.x - before.x, after.z - before.z) > .1, 'and walks');
});

test('the same after "Joacă din nou"', () => {
  const { room, tokens, wait, seat } = lobby('alex', 'rada');
  room.navigate(1);
  room.ready('alex'); room.ready('rada');
  (room as unknown as { phase: string }).phase = 'lost';
  room.disconnect('rada');
  wait(100_000);
  assert.equal(room.navigate('replay').ok, true);
  room.ready('alex');
  wait(44_000);
  assert.equal(room.snapshot().phase, 'loading');
  wait(1000);
  assert.equal(room.snapshot().phase, 'playing');
  assert.equal(room.join('rada-2', 'EVEN', tokens.rada).ok, true);
  assert.equal(seat('rada')?.connected, true);
});

test('a phone given up after a ping it never answered has used that time already; leaving on purpose frees the seat at once', () => {
  const { room, tokens, wait, seat } = lobby('alex', 'rada', 'klax');
  room.navigate(1);
  room.ready('alex');
  room.quit('klax');
  assert.equal(seat('klax'), undefined);
  assert.equal(room.join('klax-2', 'EVEN', tokens.klax).ok, false, 'no seat left to come back to');
  room.disconnect('rada', 20_000);
  wait(24_000);
  assert.equal(room.snapshot().phase, 'loading');
  wait(1000);
  assert.equal(room.snapshot().phase, 'playing');
});
