// M-106: her attack as numbers: what the server's ticks make of a moment in the film Xer approved (clip v2, its seconds), and
// what the picture, the bodies, her face and the sound take from that moment. Nothing here knows of a page or of Three.js.
import { GRANNY_TIMES as T, HZ, type Character } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import type { Adverts } from './act.ts';

/** The film's seconds: she has them, the arm is stretched, they fly, they are down, the door is shut, their eyes open again, up. */
export const FILM = { grab: .55, held: 3.35, out: 3.5, land: 3.5 + T.flyTicks / HZ, slam: 3.5 + (T.throwTicks + T.slamAt) / HZ, open: 5.6, up: 3.5 + T.upTicks / HZ,
  /** Between these two the film waits when she has further to go. */
  slow: [1.5, 2.9],
  strokes: [1, 1.3, 1.62, 1.9, 2.22, 2.5, 2.76, 3, 3.2], blinks: [1.42, 2.55, 4.95] } as const;
const SHORT = FILM.out - FILM.grab;

export const ss = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp = (a: number, b: number, x: number) => Math.max(a, Math.min(b, x));
export const noise = (t: number, s: number) => Math.sin(t * 7.3 + s) * .5 + Math.sin(t * 13.1 + s * 2.7) * .3 + Math.sin(t * 23.7 + s * 5.1) * .2;

/** `t`: the film's second; `early`, `late`: the same second counted from the grab and from the throw (they differ while the film
 *  waits). `extra`: how much longer than the film she holds them. `key`: this attack and no other. */
export interface Moment { who: Character; t: number; early: number; late: number; extra: number; key: number;
  /** What is left of it in her own body, 0 to 1 (undefined: all): after the next one already, she lets the throw go. */
  left?: number }
/** Everybody in it now: whom she holds, then those she has thrown, the last one first. `s`: the page's clock in seconds of ticks (act.ts tickClock). */
export function momentsOf(p: Adverts, s: number): Moment[] {
  const { grip, since, out } = p.granny, all: Moment[] = [];
  if (p.granny.act === 'hold' && grip) {
    const from = since / HZ, to = grip.out / HZ, extra = Math.max(0, to - from - SHORT), [a, b] = FILM.slow;
    const early = Math.max(FILM.grab, FILM.grab + s - from), late = Math.min(FILM.out, FILM.out + s - to);
    all.push({ who: grip.who, early, late, extra, key: grip.out, t: early < a ? early : late > b ? late : a + (early - a) * (b - a) / (b - a + extra) });
  }
  for (const thrown of out?.toReversed() ?? []) if (!thrown.dark) {
    const t = Math.max(FILM.out, FILM.out + s - thrown.since / HZ);
    if (t < FILM.up + .05) all.push({ who: thrown.who, t, early: t, late: t, extra: 0, key: thrown.since });
  }
  return all;
}
/** This player's own moment, whatever she does with the next one meanwhile. */
export const momentOf = (p: Adverts, s: number, who: Character) => momentsOf(p, s).find((m) => m.who === who);
/** Hers: whom she holds or has just thrown. Once she is after the next one it is over, in a quarter of a second. */
export function hersOf(p: Adverts, s: number): Moment | undefined {
  const m = momentsOf(p, s)[0];
  if (!m || p.granny.act !== 'chase') return m;
  const left = 1 - ss(0, .25, s - p.granny.since / HZ);
  return left > 0 ? { ...m, left } : undefined;
}
/** Nobody walks through her and whom she holds (server/granny.ts `past`): is this step barred? */
export function barred(at: { x: number; z: number }, way: { x: number; z: number }, pair: readonly { x: number; z: number }[]) {
  return pair.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < PAIR_ROOM + .04 && way.x * (p.x - at.x) + way.z * (p.z - at.z) > 0);
}
/** M-106: how near anybody comes to the two of them. */
export const PAIR_ROOM = .45;
/** Seconds since this player's picture began to go black to be moved out of the way. */
export function movedSince(p: Adverts, who: Character, s: number) {
  const it = p.granny.out?.find((o) => o.dark && o.who === who);
  return it && s - it.since / HZ;
}

/** When each stroke of the jaw begins, by `late`: the film's nine, and before them as many more as the longer way takes. */
export function strokesOf(extra: number): number[] {
  const more = Math.round(extra / .31), first = FILM.strokes[0];
  return [...Array.from({ length: more }, (_, i) => first - extra + i * extra / more), ...FILM.strokes];
}
/** Her lower jaw: how far aside (- to her right), and down, in her head's own units (it is 2 high). */
export function jawAt({ t, late, extra }: Moment): { x: number; y: number } {
  let x = 0, side = -1;
  for (const at of strokesOf(extra)) { x = mix(x, side, ss(at, at + .2, late)); side = -side; }
  const on = ss(.85 - extra, 1.05 - extra, late) * (1 - ss(3.3, 3.45, late));
  // A little stick before each slip.
  return { x: on * (x * .043 + .004 * Math.sin(late * 160) * Math.abs(Math.sin(late * 9))), y: -.012 * ss(.9, 1.1, t) * (1 - ss(3.3, 3.5, t)) };
}
const JUMPS = [[.2, 0, 0], [.85, .022, -.008], [1.2, -.016, .012], [1.75, .01, .018], [2.05, -.024, -.006], [2.5, .014, -.014], [2.9, 0, .01]] as const;
/** Her eyes: small jumps round whom she looks at (radians), and how far the heavy lids are down, 0 to 1. */
export function eyesAt({ t, early, late }: Moment): { yaw: number; pitch: number; shut: number } {
  const by = (at: number) => at < FILM.slow[0] ? early : late;
  let yaw = 0, pitch = 0;
  for (const [at, x, y] of JUMPS) { const k = ss(at, at + .045, by(at)); yaw = mix(yaw, x, k); pitch = mix(pitch, y, k); }
  let shut = (.13 + .1 * ss(1.1, 2, t)) * ss(FILM.grab, FILM.grab + .12, t) * (1 - ss(6, FILM.up, t));
  for (const at of FILM.blinks) shut = Math.max(shut, ss(at, at + .075, by(at)) * (1 - ss(at + .11, at + .25, by(at))));
  return { yaw, pitch, shut };
}

/** 0 to 1: they are held, they fly, they lie or have not quite got up. */
export const heldAt = (t: number) => ss(FILM.grab - .02, FILM.grab + .12, t) * (1 - ss(FILM.out - .02, FILM.out + .1, t));
export const flownAt = (t: number) => clamp(0, 1, (t - FILM.out) / (FILM.land - FILM.out));
export const downAt = (t: number) => 1 - ss(FILM.open - .05, FILM.up, t);

/** What the one she has sees: how high the eye is, how far it is moved (`along` her way of looking, `aside`: to her right), its roll, how much it looks at the
 *  door and not at her, the lens on top of the usual one, and what is black. `s`: seconds that never wait. */
export interface Throat { y: number; along: number; aside: number; roll: number; door: number; lens: number; shut: number; lid: number; veil: number }
export function throatAt(m: Moment, s: number, eye: number, sink: number, calm: boolean): Throat {
  const { t, early, late } = m, hold = heldAt(t), fly = flownAt(t), down = downAt(t), since = early - FILM.grab;
  const lens = mix(0, -8, ss(1, 2, t)) + 8 * fly, door = ss(0, .6, fly);
  const y = fly > 0 ? mix(eye, mix(eye - sink, .4, ss(.15, 1, fly) * .9 + .1 * fly) + .22 * Math.sin(Math.PI * fly), down) : eye - sink;
  if (calm) return { y: fly > 0 ? eye : y, along: 0, aside: 0, roll: 0, door, lens: 0, shut: 0, lid: 0, veil: ss(2.98, 3.3, t) * (1 - ss(FILM.open, FILM.open + .5, t)) };
  const jolt = since > 0 && since < 1 ? Math.exp(-since * 7) * Math.sin(since * 38) : 0, after = t - FILM.land;
  let roll = hold * (.06 + .1 * ss(1, 3, t) + .018 * noise(s * 1.1, 2)) + .12 * jolt, up = 0;
  if (fly > 0) roll = mix(.16, -.5, ss(0, .75, fly));
  if (after > 0) { roll = mix(-.5, .05, ss(0, .45, after)) * down; up = .09 * Math.exp(-after * 9) * Math.abs(Math.sin(after * 19)); }
  let rim = (.15 * ss(FILM.grab, FILM.grab + .2, t) + .55 * ss(1.2, 2.9, t)) * (1 - .6 * ss(FILM.out, FILM.land, t)) * down;
  rim += .06 * Math.max(0, Math.sin(since * Math.PI * 2 * 1.7)) ** 6 * hold;
  // They close before the throw, are open for the flight, blink on the floor, close, and open again.
  let lid = 0;
  if (late > 2.35) lid = .38 * ss(2.35, 2.75, late) - .2 * ss(2.75, 2.95, late) + .82 * ss(2.98, 3.3, late);
  if (t > FILM.held && late > FILM.held) lid = 1 - .95 * ss(FILM.held + .08, FILM.held + .22, late);
  if (after > 0) lid = .05 + .45 * ss(4.55, 4.75, t) * (1 - ss(4.8, 4.95, t)) + .95 * ss(5.05, 5.5, t);
  if (t > FILM.open - .1) lid = 1 - ss(FILM.open, FILM.open + .5, t);
  return { y: y + up + .05 * Math.abs(jolt) + (.012 * noise(s * 1.3, 4) + .014 * Math.sin(s * 9)) * hold, along: .035 * Math.max(0, jolt), aside: .012 * noise(s * 1.2, 1) * hold,
    // (blood.ts draws both a little harder than the film.)
    roll, door, lens, shut: .65 * rim, lid: lid <= 0 ? 0 : (1 - (1.3 * (1 - lid) + .08) / 1.75) * Math.min(1, lid / .05), veil: 0 };
}
/** The one moved out of the way: black before they are, and seeing again when they stand outside. */
export const veilAt = (since: number) => Math.min(ss(0, T.dark[0] / HZ - .08, since), 1 - ss(T.dark[0] / HZ + .1, T.dark[1] / HZ, since));

/** The chase's music: from the moment she gets up until the door is `shut` behind them, a little lower from the hold on. */
export function musicAt({ granny }: Adverts, shut: boolean): number {
  return granny.act === 'stand' || granny.act === 'chase' ? 1 : granny.act === 'hold' || granny.act === 'throw' || granny.act === 'slam' && !shut ? .7 : 0;
}

// ── M-119, the end of her evening: she has everybody at once, and every phone shows its own player's (Xer, 2026-12-25) ──
/** The snapshot as `me` lives it: she stands before them, has them, and throws them last. For everybody else (and the TV) it is the one she took by chance. */
export function asSeen(state: Snapshot, me: Character): Snapshot {
  const puzzle = state.stairs?.puzzle, g = puzzle?.kind === 'adverts' ? puzzle.granny : undefined;
  if (!g) return state;
  const mine = g.grip && g.each?.find((h) => h.who === me), flight = g.out?.find((o) => o.who === me && o.aside);
  if (!mine && !flight) return state;
  const granny = { ...g, ...(mine ? { x: mine.x, z: mine.z, yaw: mine.yaw, grip: { ...g.grip!, who: me } } : {}), ...(flight ? { out: [...g.out!.filter((o) => o !== flight), flight] } : {}) };
  return { ...state, stairs: { ...state.stairs!, puzzle: { ...puzzle!, granny } as Adverts } };
}
/** Whom she has at the same time is not in this picture: not beside `me`, until their eyes are open again; and on the TV (`tv`) not until its cameras are back. */
export function unseen(state: Snapshot, me?: Character, tv = false): readonly Character[] {
  const puzzle = state.stairs?.puzzle, g = state.phase === 'playing' && puzzle?.kind === 'adverts' ? puzzle.granny : undefined;
  if (!g) return [];
  const held = g.grip && g.each ? g.each.filter((h) => h.who !== g.grip!.who).map((h) => h.who) : [];
  const all = g.out?.filter((o) => o.aside !== undefined) ?? [], own = all.some((o) => o.who === me);
  return [...held, ...all.filter((o) => own ? o.who !== me && (state.tick - o.since) / HZ < FILM.open - FILM.out : tv && o.aside && state.tick - o.since < STORY_TICKS).map((o) => o.who)];
}
/** M-119: how long after the throw the TV stays with her and the shut door. */
export const STORY_TICKS = T.throwTicks + T.slamAt + 1.4 * HZ;
