// M-172: the sound of Proprietara's TV keeps up with a slow round clock by its speed; it does not start again.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GRANNY_FILMS, HZ } from '../shared/constants.ts';
import type { Adverts } from '../shared/granny/act.ts';

class Param { value: number; constructor(v = 1) { this.value = v; } setTargetAtTime() {} setValueAtTime() {} linearRampToValueAtTime() {} cancelScheduledValues() {} }
class Gain { gain: Param; constructor(_: unknown, o?: { gain?: number }) { this.gain = new Param(o?.gain); } connect<T>(to: T) { return to; } disconnect() {} }
const starts: Source[] = [];
class Source extends Gain { playbackRate = new Param(); at = 0; stopped = false; start(_: number, at: number) { this.at = at; starts.push(this); } stop() { this.stopped = true; } }
class Context { state = 'running'; currentTime = 0; destination = {}; createGain() { return new Gain(this); } resume() { return Promise.resolve(); } }
Object.assign(globalThis, { AudioContext: Context, GainNode: Gain, AudioBufferSourceNode: Source, addEventListener() {}, document: { addEventListener() {}, hidden: false } });
const { audio } = await import('../shared/sound.ts');
const { createShowSound } = await import('../shared/granny/show-sound.ts');
const { filmAt } = await import('../shared/granny/act.ts');

type Film = { tv: 'show' | 'adverts'; at: number; from: number };
/** A page for `seconds`; the sound card's clock is right, the round's runs `slow` behind and trembles; at `sleep` the page misses 10 s. */
function hear(seconds: number, slow: number, on: (t: number) => Film, sleep = Infinity) {
  const ctx = audio().context as unknown as Context, sound = createShowSound(.5, () => ({ duration: 1000 }) as AudioBuffer), t0 = ctx.currentTime, FRAME = 1 / 20;
  starts.length = 0;
  let at = 0, before = 1, late = 0, quickest = 0, passed = 0;
  for (let t = 0; t < seconds; t += FRAME) {
    passed += FRAME;
    if (t > sleep && t < sleep + 10) continue;
    ctx.currentTime = t0 + t;
    const live = starts.at(-1), n = starts.length, { tv, ...film } = on(t);
    if (live) at += passed * live.playbackRate.value;
    passed = 0;
    // (Asleep, the page's sound went on, the round too, but for 5 s of it.)
    const s = t * (1 - slow) + .02 * Math.sin(t * 7.3) * Math.sin(t * 2.1) - (t > sleep ? 5 : 0), p = { tv, film } as unknown as Adverts;
    sound.update(p, s, {} as AudioNode);
    if (starts.length > n) { at = starts.at(-1)!.at; before = 1; }
    const rate = starts.at(-1)!.playbackRate.value, right = filmAt(p, s - film.at / HZ), long = GRANNY_FILMS[right.film];
    late = Math.max(late, Math.abs(((right.at - at) % long + long * 1.5) % long - long / 2));
    quickest = Math.max(quickest, Math.abs(rate - before) / FRAME); before = rate;
  }
  sound.stop();
  return { starts: starts.length, late, quickest, stopped: starts.every((it) => it.stopped) };
}
for (const tv of ['show', 'adverts'] as const) test(`${tv}: one start in ten minutes on a slow or a fast clock`, () => {
  for (const slow of [0, .02, .025, -.01]) {
    const it = hear(600, slow, () => ({ tv, at: 0, from: 7 }));
    assert.equal(it.starts, 1, `${slow}: ${it.starts} starts`);
    assert.ok(it.late < .5 && it.quickest < .0016, `${slow}: ${it.late.toFixed(2)} s off, ${it.quickest} a second`);
  }
});
test('another film, or the same one begun again by the server, starts at once and stops the one before', () => {
  const it = hear(90, .02, (t) => t < 30 ? { tv: 'show', at: 0, from: 0 } : t < 60 ? { tv: 'adverts', at: 580, from: 6.2 } : { tv: 'show', at: 1170, from: 30 });
  assert.equal(it.starts, 3);
  assert.ok(it.stopped && it.late < .5, `${it.late}`);
});
test('a page that slept starts again once, at the right place', () => {
  assert.equal(hear(120, .02, () => ({ tv: 'show', at: 0, from: 0 }), 40).starts, 2);
});
