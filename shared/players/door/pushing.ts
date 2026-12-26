// M-115b: one who stands and pushes the door shut with the back. The steps are filmed (dragged.ts): a man who drags something heavy
// backwards, his feet driving away in front of him. Here the back cannot go anywhere, so the feet do: they hold, slip when he strikes, and
// are set back under the body one after the other. A blow runs the film to where the feet are far out; then comes the step.
import { doorGap, HINGE, SIDE, struck } from '../../door.ts';
import { smooth, SIDES, type Bracer, type Side, type Turn } from './bracing.ts';
import { DRAGGED, WAITING } from './dragged.ts';

export interface Blow { t: number; hard: number }
export interface Beat { blows: readonly Blow[]; quiet: readonly (readonly [number, number])[] }
export const pulse = (d: number, up: number, stay: number, down: number) => d < 0 ? 0 : smooth(0, up, d) * (1 - smooth(up + stay, up + stay + down, d));
/** The same for what a blow does to them. */
const jolt = (d: number, up: number, down: number) => d < 0 ? 0 : struck(d, up) * (1 - smooth(up * .6, up + down, d));
/** From the left foot's step to the right one's, in the film: its first row, rows. A step is in the air for the first part of it. */
const FROM = 10.5, HALF = 41.25, AIR = .42, STEP = 1 / 30;
/** The film at `u` steps, round and round. */
function film(u: number): number[] {
  const at = (row: number) => { const k = Math.floor(row), a = DRAGGED[k], b = DRAGGED[k + 1]; return a.map((v, i) => v + (b[i] - v) * (row - k)); };
  const w = ((u % 2) + 2) % 2, row = FROM + w * HALF, end = smooth(1.8, 2, w), a = at(Math.min(row, DRAGGED.length - 1.01));
  if (!end) return a;
  const b = at(row - 2 * HALF);
  return a.map((v, i) => v + (b[i] - v) * end);
}
/** The one who waits, at `t` seconds: there and back again, slower at the ends. */
function waiting(t: number): number[] {
  const last = WAITING.length - 1.01, row = last * (.5 - .5 * Math.cos(t * 15 / last * 2)), k = Math.floor(row);
  return WAITING[k].map((v, i) => v + (WAITING[k + 1][i] - v) * (row - k));
}
/** The film's own middle: what is left is how the body works. */
const MEAN = DRAGGED[0].map((_, i) => DRAGGED.reduce((a, r) => a + r[i], 0) / DRAGGED.length);

export function createPusher(body: Bracer, x: number, i: number, hushed: (t: number, it: Beat) => number, late: number, second = false, knees?: readonly { x: number; at(name: string): { x: number; z: number } }[]) {
  const own = (k: number) => { const s = Math.sin((i + 1) * 91.7 + k * 311.7) * 43758.5; return s - Math.floor(s); }, phase = i * 2.1 + own(1) * 3, leg = body.leg, beat = 5.2 + 1.6 * own(2);
  let u = i + .5 + .3 * own(3), strained = 0;
  const stood: Partial<Record<Side, { z: number; x: number; slides: boolean }>> = {};
  // The arms hang long, the palms low beside the hips: higher up neither shoulder nor wrist could lay them flat behind the back,
  // lowest on the side wall (Marica's shoulder turned too far there at a blow).
  const inner = Math.abs(x) < .1 ? 0 : x < 0 ? 1 : -1, tall = body.tallest * .64 - .27, tight = SIDE - x < .4, behind = x < -.2;
  const hand = (out: number, k: number) => out === inner ? { x: out * .185, y: tall - .05, off: 0, turn: .05, poke: -.4 }
    : out > 0 ? { x: tight ? SIDE - x - .1 : Math.min(.27, .26 - x), y: tall + .02 * own(k) - (tight ? .05 : 0), off: 0, turn: tight ? 0 : .12 + .4 * own(k + 2), poke: -.4 }
    : { x: -.27, y: tall - .03 * own(k), off: 0, turn: .12 + .4 * own(k + 2), poke: -.4 };
  let plane: number | undefined, ground: number | undefined;
  return (t: number, it: Beat) => {
    const { blows } = it, h = hushed(t, it), strain = 1 - h, w = waiting(t * (.8 + .3 * own(7)) + i * 2.3 + own(9) * 3).map((v) => v * h), sum = (fn: (d: number, hard: number) => number) => blows.reduce((a, b) => a + fn(t - b.t - late, b.hard), 0);
    // Beside somebody there is less room to that side.
    if (inner) { w[0] *= w[0] * inner > 0 ? .3 : .8; w[7] *= .5; w[8] *= w[8] * inner < 0 ? .2 : .8; }
    strained += strain * STEP;
    const last = blows.findLast((b) => t >= b.t + late), since = last ? t - last.t - late : 99;
    const push = strain * Math.max(0, Math.sin(strained * beat + phase)) ** 2 * .55 + Math.max(0, -w[1]) * 5 + sum((d, hard) => hard * pulse(d - .3, .2, .3, .5));
    const hit = sum((d, hard) => hard * jolt(d, .17, .4)), snap = sum((d, hard) => hard * (jolt(d - .04, .17, .4) - .35 * pulse(d - .5, .15, .1, .3)));
    // ── the clock of the steps ──
    const part = u % 1, real = 1 / HALF;
    let go = 0;
    if (part < AIR) go = real * (1.25 + .5 * Math.min(1, hit));
    else if (since < .2) go = Math.max(0, .96 - part) / Math.max(1, (.2 - since) / STEP);
    else if (since > .34 + .1 * own(4) && since < 1) go = real * 2.2;
    else go = strain * STEP * (.14 + .16 * own(5) + .3 * push);
    // Nobody lifts a foot while he listens.
    if (h > .3 && part >= AIR) go = Math.min(go, Math.max(0, .985 - part));
    u += go;
    const f = film(u), dev = (n: number, k: number) => (f[n] - MEAN[n]) * k, inAir = u % 1 < AIR ? Math.floor(u) % 2 : -1;
    // On the floor: against the knees behind, shoved by them at once, pushing back slower.
    if (knees) {
      let near = -9;
      for (const k of knees) for (const s of SIDES) { const p = k.at(s + 'LowerLeg'); near = Math.max(near, p.z - Math.max(0, Math.abs(k.x + p.x - x) - .22) * 1.5); }
      plane = Math.max(near + .065, (plane ?? near + .065) + (near + .065 - (plane ?? near + .065)) * .2);
    }
    // With somebody at their knees the feet stay nearer.
    const [close, reach] = knees ? [.86, .26] : second ? [.4, .3] : [.44, .44];
    const feet = Object.fromEntries(SIDES.map((s, k) => {
      const [d, side, up, toe] = f.slice(k * 4), out = k ? -1 : 1;
      const target = { z: (ground ??= knees ? plane! + .14 : 0) + leg * (close + reach * smooth(-.35, 1.1, d) / smooth(-.35, 1.1, .57)) + .05 * Math.min(1.2, hit) * (.5 + own(6 + k)), x: out * (.125 + .03 * own(8 + k)) + side * .2 };
      const was = stood[s] ??= { ...target, slides: false };
      if (inAir === k) { was.z += (target.z - was.z) * .6; was.x += (target.x - was.x) * .6; was.slides = false; } else {
        // It holds until the push is too much for it, then it slips as far as it has to.
        const off = target.z - was.z;
        if (Math.abs(off) > .05) was.slides = true;
        if (was.slides) { was.z += off * .4; was.x += (target.x - was.x) * .4; if (Math.abs(off) < .006) was.slides = false; }
      }
      const air = inAir === k ? smooth(0, .06, u % 1) * (1 - smooth(AIR - .08, AIR, u % 1)) : 0;
      return [s, [was.x, was.z, air * Math.max(0, up - .03) * leg * .55, air * -toe * (knees ? .15 : .7) - (1 - air) * (knees ? .5 * smooth(.7, 1.1, (was.z - ground!) / leg) : .2 * strain * smooth(.7, .88, was.z / leg))]];
    })) as unknown as Record<Side, [number, number, number, number]>;
    const open = Math.tan(doorGap(t, blows)), at = (mx: number) => x + mx < -.41 || x + mx > HINGE ? .034 : open * Math.min(.82, HINGE - x - mx);
    const breath = Math.sin(t * (h > .5 ? 3.2 : 6.5) + phase) * (.012 + .02 * h);
    // The leaf turns about its hinge: it takes the shoulder on the handle's side further in.
    const askew = Math.atan(open), turn = (n: number, a: number, b: number, c: number, leaf: number): Turn => [dev(n, a) + w[n - 6] * .6, dev(n + 1, b) + w[n - 5] * .6 + askew * leaf, dev(n + 2, c) + w[n - 4]];
    if (knees) {
      const arm = (out: number, k: number) => ({ x: out * (out === inner ? .22 : out > 0 ? Math.min(.31, SIDE - x - .07, .29) : .29), y: .08, off: (i % 2 ? .1 : .02) + .04 * own(k), turn: out === inner || out > 0 && SIDE - x < .4 ? .1 : .7, poke: -.5 });
      body.stand({
        pelvis: turn(9, .15, .25, .2, 0), chest: turn(12, .25, .2, .25, 0), lean: .52 - .12 * hit + .05 * push, curl: .2 + .3 * hit + breath - .06 * push,
        head: [.1 + .3 * snap - .14 * push * (1 - Math.min(1, hit)) - .1 * h + w[9] * .7, dev(10, .3) + h * (i % 2 ? .4 : -.4) + w[10] * .8 + strain * .12 * Math.sin(strained * 1.1 + phase), dev(11, .4) + w[11] * .7],
        sway: w[0] * leg * .4, high: 0, wall: 0, feet, side: SIDE - x, at, room: { Left: inner > 0 ? .245 : 9, Right: inner < 0 ? .245 : 9 }, seat: { plane: plane!, hip: .14 + .01 * push }, hands: { Left: arm(1, 10), Right: arm(-1, 11) },
      });
      return;
    }
    body.stand({
      pelvis: turn(9, .35, .3, .35, .6), chest: turn(12, .3, .22, .3, .95), lean: (behind ? .37 : .3) - .17 * hit + .05 * push, curl: .1 + .3 * hit + breath - .06 * push,
      head: [.16 + .4 * snap - .2 * push * (1 - Math.min(1, hit)) - .08 * h + w[9] * .7, dev(10, .3) + h * (i % 2 ? .4 : -.4) + w[10] * .8 + strain * .12 * Math.sin(strained * 1.1 + phase), dev(11, .4) + w[11] * .7],
      sway: (inAir < 0 ? 0 : inAir ? 1 : -1) * .035 * Math.sin(Math.PI * Math.min(1, u % 1 / AIR)) + w[0] * leg * .7, high: .8 + dev(8, .7) + w[2] + .035 * push - .07 * hit, wall: Math.max(at(-.15), at(0), at(.15)) + .004 + .012 * hit + (behind ? .034 : 0),
      feet, side: SIDE - x, at, room: { Left: inner > 0 ? .235 : 9, Right: inner < 0 ? .235 : 9 },
      hands: { Left: hand(1, 10), Right: hand(-1, 11) },
    });
  };
}
