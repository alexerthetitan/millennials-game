// M-175: the server's ticks keep real time; after a stall there is no burst of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TICK_MS } from '../shared/constants.ts';
import { keepTicking, LOST } from '../server/ticker.ts';

/** A machine whose timers come `late(n)` ms after they should, and whose ticks take `busy(n)` ms. Gives the time of every tick in `seconds`. */
function run(seconds: number, late: (n: number) => number, busy: (n: number) => number = () => 0) {
  const at: number[] = [], end = seconds * 1000;
  let t = 0, n = 0, next: { go: () => void; at: number } | undefined;
  keepTicking(() => { at.push(t); t += busy(at.length); }, TICK_MS, { now: () => t, wait: (go, ms) => { next = { go, at: t + Math.max(1, Math.trunc(ms)) + late(n++) }; } });
  while (next && next.at <= end) { const { go } = next; t = next.at; next = undefined; go(); }
  return at;
}
const gaps = (at: number[]) => at.slice(1).map((t, i) => t - at[i]);

test('timers that are always late: ten minutes of ticks take ten minutes', () => {
  for (const late of [() => 0, () => 1.6, (n: number) => n % 7 * 4]) {
    const at = run(600, late);
    assert.ok(Math.abs(at.length - 600_000 / TICK_MS) <= 1, `${at.length} ticks`);
    at.forEach((t, i) => assert.ok(Math.abs(t - (i + 1) * TICK_MS) < 30, `tick ${i + 1} at ${t}`));
  }
});
test('a short delay is made up for', () => {
  const at = run(20, (n) => n === 100 ? 150 : 0);
  assert.ok(Math.abs(at.length - 20_000 / TICK_MS) <= 1, `${at.length} ticks`);
});
test('up to 200 ms late is made up for, more is lost', () => {
  for (const [late, lost] of [[LOST - 1, 0], [LOST + 30, 4]]) assert.ok(Math.abs(20_000 / TICK_MS - lost - run(20, (n) => n === 100 ? late : 0).length) <= 1, `${late} ms`);
});
test('after a real stall the time is lost: no burst, and the ticks go on evenly', () => {
  for (const stall of [LOST + 100, 5_000, 3_600_000]) for (const how of ['timer', 'tick']) {
    const at = run((stall + 20_000) / 1000, (n) => how === 'timer' && n === 100 ? stall : 0, (n) => how === 'tick' && n === 100 ? stall : 0);
    const after = gaps(at).slice(100);
    assert.ok(after.every((ms) => ms >= TICK_MS - 2), `${how} ${stall}: ${Math.min(...after)} ms`);
    assert.ok(Math.abs(at.length - 20_000 / TICK_MS) <= 1, `${how} ${stall}: ${at.length} ticks`);
  }
});
test('ticks that take too long do not pile up', () => {
  const at = run(20, () => 0, (n) => n <= 100 ? 80 : 0);
  assert.ok(gaps(at).filter((ms) => ms < TICK_MS - 2).length <= Math.ceil(LOST / TICK_MS) + 1);
});
test('a tick that throws: the next one comes', () => {
  let ticks = 0, next: (() => void) | undefined;
  const fire = () => { const go = next!; next = undefined; go(); };
  keepTicking(() => { if (++ticks === 1) throw new Error('once'); }, TICK_MS, { now: () => 0, wait: (go) => { next = go; } });
  assert.throws(fire, /once/);
  assert.ok(next, 'no tick is waiting');
  fire();
  assert.equal(ticks, 2);
});
