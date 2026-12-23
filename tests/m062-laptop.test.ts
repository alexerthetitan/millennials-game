// M-062: who gets the detailed picture, and when a laptop gives it up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPace, LIGHTER } from '../client/lighter.ts';

const local = new Map<string, string>(), session = new Map<string, string>();
const store = (map: Map<string, string>) => ({ getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => map.set(k, v), removeItem: (k: string) => map.delete(k) });
let search = '';
Object.assign(globalThis, { localStorage: store(local), sessionStorage: store(session), matchMedia: () => ({ matches: true }), addEventListener() {} });
Object.defineProperty(globalThis, 'location', { value: { get search() { return search; } }, configurable: true });
const { force } = await import('../client/device.ts');
let loads = 0;
/** A fresh page. */
const page = async () => await import('../client/graphics.ts?load=' + ++loads) as typeof import('../client/graphics.ts');

test('M-062: a laptop gets the detailed picture, a phone the light one, and the choice holds for the whole loading', async () => {
  const laptop = await page();
  assert.equal(laptop.graphics(), 'full');
  force('phone');
  assert.equal(laptop.graphics(), 'full', 'decided once: the preload and the round agree');
  assert.equal(laptop.decideAgain(), true, 'the next loading: another picture, what was loaded is of no use');
  assert.equal(laptop.graphics(), 'light');
  assert.equal(laptop.decideAgain(), false);
  force(undefined);
  search = '?graphics=light';
  assert.equal((await page()).graphics(), 'light');
  search = '';
});

test('M-062: a slow laptop is remembered for a week, a failed one until the tab closes', async () => {
  const now = 1e12, it = await page();
  it.tooSlow(now);
  assert.equal((await page()).graphics(now + 1000), 'light');
  assert.equal((await page()).graphics(now + it.FORGET_MS + 1), 'full');
  local.clear();
  (await page()).failed();
  assert.equal((await page()).graphics(), 'light');
  session.clear();
  assert.equal((await page()).graphics(), 'full');
});

test('M-062: pixels go one step at a time after two slow windows, then the round ends in "too slow" once', () => {
  const steps: number[] = [];
  let ends = 0, now = 0;
  const pace = createPace(LIGHTER.laptop.length, (step) => steps.push(step), () => ends++);
  const run = (ms: number, each: number) => { const to = now + ms; while (now < to) { now += each; pace.frame(now); } };
  run(20000, 1000 / 60);
  assert.deepEqual(steps, [], '60 pictures a second');
  now += 1000; // A pause (a hidden tab): the windows start again here.
  run(3100, 40);
  run(6000, 1000 / 60);
  assert.deepEqual(steps, [], 'one bad window');
  run(6200, 40);
  assert.deepEqual(steps, [1]);
  run(60000, 40);
  assert.deepEqual(steps, [1, 2, 3]);
  assert.equal(ends, 1);
});

test('M-062: a tablet or a phone with a keyboard keeps the light picture; files that failed beat ?graphics=full', async () => {
  const set = (userAgent: string, maxTouchPoints: number) => Object.defineProperty(globalThis, 'navigator', { value: { userAgent, maxTouchPoints }, configurable: true });
  force('desktop');
  for (const [agent, touch] of [['Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile', 5], ['Mozilla/5.0 (Linux; Android 14; SM-X910)', 10], ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5]] as const) {
    set(agent, touch);
    assert.equal((await page()).graphics(), 'light', agent);
  }
  set('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0);
  assert.equal((await page()).graphics(), 'full');
  set('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10);
  assert.equal((await page()).graphics(), 'full', 'a Windows laptop with a touch screen');
  force(undefined);
  search = '?graphics=full';
  (await page()).failed();
  assert.equal((await page()).graphics(), 'light', 'no reload for ever');
  search = '';
  session.clear();
});

test('M-062: 30 steady pictures a second are a browser that saves the battery, not a slow laptop', () => {
  const ends: boolean[] = [];
  for (const each of [33.4, 45]) {
    const pace = createPace(1, () => {}, (steady) => ends.push(steady));
    for (let now = 0; now < 40000; now += each) pace.frame(now);
  }
  assert.deepEqual(ends, [true, false]);
});
