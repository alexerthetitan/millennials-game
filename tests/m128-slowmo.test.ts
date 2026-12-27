// M-128: slow motion while a ring closes (shared/slowmo.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import { CHASE, CHASES, type ChaseScript } from '../shared/chases.ts';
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

/** A slow hold, then a slow stretch without a ring. `down`: whether the finger is on it, tick by tick. */
function holding(down: (tick: number) => boolean, there: (tick: number) => boolean = () => true) {
  const chase = new Chase('struggle', 'alex', 0, { danger: { kills: true, steps: 9, miss: 1, silent: 1, window: 5 }, script: { first: 'hold', caught: 'rest', parts: {
    hold: { do: 'hold', ticks: 60, word: 'pull', from: 16, next: 'rest', slow: true }, rest: { do: 'watch', ticks: 20, next: 'away' } } } });
  const seen: { real: number; tick: number; rate: number; part: string; closer: number }[] = [];
  let was = false, waited = 0;
  for (let tick = 0; tick < 300; tick++) {
    if (down(tick) !== was) chase.act({ part: chase.view().part, at: tick, hold: was = down(tick) }, tick);
    const view = chase.view();
    if (view.waits) waited++; else for (let k = 0; k < 4; k++) { const { tick: on, rate } = onFilm({ tick, phase: 'playing', moment: view }, tick + k / 4); seen.push({ real: tick + k / 4 - waited, tick: on - waited, rate, part: view.part, closer: view.closer }); }
    if (chase.tick(tick + 1, there(tick))) break;
  }
  return seen;
}

test('a hold: slow while they are asked to, full speed once the finger is down, slow again when they let go; it lasts as long as ever', () => {
  const rate = (seen: ReturnType<typeof holding>, real: number) => seen.find((it) => it.real === real)!.rate;
  const good = holding((t) => t >= 14), lets = holding((t) => t >= 14 && !(t >= 30 && t < 37)), never = holding(() => false), always = holding(() => true);
  assert.equal(rate(good, 12), SLOW.rate); assert.equal(rate(good, 18), 1); assert.ok(good.filter((it) => it.real > 18).every((it) => it.rate === 1));
  assert.ok(rate(lets, 36.75) < .5); assert.equal(rate(lets, 41), 1); assert.equal(lets.at(-1)!.closer, 0);
  assert.ok(never.at(-1)!.closer > 3); assert.equal(rate(never, 70), 1);
  assert.ok(always.filter((it) => it.real > 5).every((it) => it.rate === 1));
  for (const [name, seen] of Object.entries({ good, lets, never, always, away: holding((t) => t >= 14 && t < 20 || t > 40, (t) => t < 20 || t > 30), taps: holding((t) => t % 2 > 0) })) {
    assert.equal(seen.at(-1)!.real, good.at(-1)!.real, name);
    seen.slice(1).forEach((it, i) => { const by = (it.tick - seen[i].tick) * 4; assert.ok(by > SLOW.rate - .02 && by < 1.02, `${name}: ${by.toFixed(2)} at ${it.real} (${it.part})`); });
  }
});

test('a stretch without a ring is as slow, and the next part goes on from there', () => {
  const chase = CHASES.redDoor, part = Object.keys(chase.parts)[0], at = 100, was = chase.parts[part];
  (chase.parts as Record<string, unknown>)[part] = { do: 'watch', ticks: 40, next: 'away', slow: [7, 26] };
  try {
    const on = (tick: number) => onFilm({ tick, phase: 'playing', moment: { kind: 'chase', id: 'redDoor', who: 'alex', since: at, part, at, closer: 0 } as const }, tick);
    assert.equal(on(106).rate, 1); assert.equal(on(120).rate, SLOW.rate); assert.equal(on(130).rate, 1);
    assert.ok(on(130).lag > 10 && on(130).lag < 19);
  } finally { (chase.parts as Record<string, unknown>)[part] = was; }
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
