// M-128: slow motion while a ring closes (shared/slowmo.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import { CHASE, type ChaseScript } from '../shared/chases.ts';
import { roundNow, roundTime, roundTimeout } from '../shared/pause.ts';
import { drawSlow, lostIn, onFilm, SLOW } from '../shared/slowmo.ts';

const script = (slow?: true): ChaseScript => ({ first: 'one', caught: 'caught', parts: {
  one: { do: 'press', ticks: 60, word: 'pull', marks: [[24, 50]], next: 'two', ...slow ? { slow } : {} },
  two: { do: 'press', ticks: 40, word: 'pull', marks: [[26]], next: 'rest', ...slow ? { slow } : {} },
  rest: { do: 'watch', ticks: 20, next: 'away' }, caught: { do: 'watch', ticks: 20, next: 'away' },
} });
/** Plays it; `hits`: which presses come, each `off` ticks beside its ring. Every quarter of a tick as a page draws it. */
function film(hits: string, { slow = true, off = 0, drops = false } = {}) {
  const chase = new Chase('struggle', 'alex', 0, { script: script(slow || undefined), danger: { kills: true, steps: 2, miss: 1, silent: 1, window: 5 } }), seen: { real: number; tick: number; rate: number; at: number; part: string; said?: number }[] = [];
  let n = 0, waited = 0;
  for (let tick = 0; tick < 400; tick++) {
    const mark = chase.view().marks?.find((m) => m.hit === undefined);
    if (mark && tick === mark.at + off) { if (hits[n] === 'h') chase.act({ part: chase.view().part, at: tick }, tick); n++; }
    const view = chase.view();
    if (!view.waits) for (let k = 0; k < 4; k++) { const { state, tick: on, rate } = onFilm({ tick, phase: 'playing', moment: view }, tick + k / 4), it = state.moment as typeof view; seen.push({ real: tick + k / 4 - waited, tick: on, rate, at: it.at, part: view.part }); }
    else if (drops) waited++;
    if (chase.tick(tick + 1, !(drops && tick > 30 && tick < 40))) break;
  }
  return seen;
}

test('the picture never stops, never jumps and never runs faster than the clock, through every press and part', () => {
  for (const hits of ['hhh', 'mhh', 'hmh', 'hhm', 'mm', 'hmm']) for (const off of [-3, 0, 4]) {
    const seen = film(hits, { off }), steps = seen.slice(1).map((it, i) => ({ ...it, by: (it.tick - seen[i].tick) * 4, was: seen[i].rate }));
    for (const it of steps) assert.ok(it.by > SLOW.rate - .02 && it.by < 1.02, `${hits} ${off}: ${it.by.toFixed(2)} at ${it.real} (${it.part})`);
    // Down with an ease; back within SLOW.out ticks of the press.
    for (const it of steps) assert.ok(it.was - it.rate < .06 && it.rate - it.was < .11, `${hits} ${off}: from ${it.was} to ${it.rate} at ${it.real}`);
    assert.ok(Math.min(...seen.map((it) => it.rate)) === SLOW.rate && seen.at(-1)!.rate === 1, hits);
  }
});

test('the rings, the rules and how long it lasts stay in real time', () => {
  for (const hits of ['hhh', 'mhh', 'mm']) assert.equal(film(hits).at(-1)!.real, film(hits, { slow: false }).at(-1)!.real, hits);
  for (const { real, tick } of film('hhh', { slow: false })) assert.equal(tick, real);
  const state = { tick: 20, phase: 'playing', moment: new Chase('struggle', 'alex', 0, { script: script() }).view() };
  assert.equal(onFilm(state, 20.5).state, state, 'a chase without it is not touched');
});

test('a page that comes in the middle is where the others are', () => {
  const chase = new Chase('struggle', 'alex', 0, { script: script(true) });
  for (let tick = 0; tick < 70; tick++) { const mark = chase.view().marks?.find((m) => m.hit === undefined); if (mark?.at === tick) chase.act({ part: chase.view().part, at: tick }, tick); chase.tick(tick + 1, true); }
  const view = chase.view(), { tick } = onFilm({ tick: 70, phase: 'playing', moment: view }, 70);
  assert.equal(view.part, 'two');
  const whole = lostIn([{ at: 24, said: 24, slow: true }, { at: 50, said: 50, slow: true }], 0, 70);
  assert.ok(Math.abs(70 - tick - whole) < .8, `${70 - tick} ${whole}`);
  assert.ok(whole > 2 * .75 * (CHASE.lead - SLOW.in) && whole < 2 * CHASE.lead, String(whole));
});

test('their phone away: the scene waits, and goes on where it was', () => {
  const seen = film('hhh', { drops: true });
  for (const [i, it] of seen.slice(1).entries()) assert.ok(it.tick - seen[i].tick > 0 || it.at !== seen[i].at, String(it.real));
});

test('the page clock goes behind only while the world is drawn, and never its timers', async () => {
  const behind = () => roundTime(performance.now()) - roundNow();
  let ran = false;
  drawSlow(18, () => { assert.ok(Math.abs(behind() - 900) < 5); roundTimeout(() => { ran = true; }, 20); });
  assert.ok(Math.abs(behind()) < 5);
  assert.throws(() => drawSlow(18, () => { throw new Error('x'); }));
  assert.ok(Math.abs(behind()) < 5);
  await new Promise((done) => setTimeout(done, 60));
  assert.ok(ran);
});
