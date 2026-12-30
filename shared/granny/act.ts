// M-049: what Bunica, her lamp and her TV look like at a moment, from the server's ticks alone: a phone that comes back in
// the middle sees the same as the others.
import { EVENING, GRANNY_FILMS, GRANNY_TIMES as T, HZ, KEY } from '../constants.ts';
import { onStairs, roomAt, type Point } from '../level/apartment.ts';
import type { PuzzleView } from '../protocol.ts';
import { FILM, ss } from './attack.ts';

export type Adverts = Extract<PuzzleView, { kind: 'adverts' }>;
export const CLIPS = ['SitIdle', 'HeadTurn', 'StandUp', 'Run', 'SlamDoor', 'SitDown'] as const;
export type Clip = typeof CLIPS[number];

/** How far to her left her head is turned at each frame of HeadTurn (30 a second), degrees; it stays there. */
const TURNED = [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 5, 9, 14, 19, 23, 26, 28, 28, 29, 30, 30, 31, 32, 36, 41, 47, 54, 60, 65, 69, 71, 71, 71, 72, 73, 76,
  81, 87, 93, 100, 107, 112, 116, 119, 120, 121, 124, 128];
/** The second of HeadTurn at which her head is `look` radians round. */
export function headTime(look: number) {
  const at = TURNED.findIndex((d) => d >= Math.round(look * 180 / Math.PI) - 1);
  return (at < 0 ? TURNED.length - 1 : at) / 30;
}

/** In the warning she changes at this second, in the dark between two flickers. */
export const SWAP = .5;
/** Her lamp and her TV, as [until second, level] steps: the warning and the show's return. At most three flashes in any
 *  second. `calm` (the lobby's switch): down, dark, and slowly up again. */
const WARN = [[.1, .35], [.42, .9], [.6, .04], [.95, .7], [1.2, .25]] as const, BACK = [[.16, .04], [.4, .8], [.52, .15]] as const;
const steps = (list: readonly (readonly [number, number])[], t: number) => list.find(([until]) => t < until)?.[1] ?? 1;
export function lampLevel(p: Adverts, t: number, calm = false) {
  // M-119: it goes off by itself: no flicker, just gone.
  if (p.tv === 'off') return Math.max(0, 1 - t / (calm ? .3 : .06));
  if (p.tv === 'warn') return calm ? Math.max(.04, 1 - t / (SWAP - .02) * .96) : steps(WARN, Math.min(t, 1.19));
  // The first show of the evening has no blink: nothing went before it.
  if (p.tv === 'show' && p.breaks) return calm ? Math.min(1, .04 + t) : steps(BACK, t);
  return 1;
}
/** The phones' torches in and before her room: out for the same moment, or they would show her change. */
export function torchLevel(p: Adverts, t: number, calm = false) {
  const up = (from: number, seconds: number) => Math.max(0, Math.min(1, (t - from) / seconds));
  // M-119: nor how she comes to stand before each of them.
  const held = heldFor(p, t);
  if (held !== undefined) return calm ? Math.max(0, Math.min(1, (held - BLACK) / .5)) : held < BLACK ? 0 : 1;
  // M-119: nobody sees her leave the chair.
  if (p.tv === 'off') return calm ? t < LEFT + .2 ? 1 - up(0, LEFT - .1) : up(LEFT + .2, .6) : t >= LEFT - .15 && t < LEFT + .5 ? 0 : 1;
  if (p.tv === 'warn') return calm ? t < SWAP ? 1 - up(0, SWAP - .02) : up(SWAP + .1, .6) : t >= .42 && t < .6 ? 0 : 1;
  if (p.tv === 'show' && p.breaks) return calm ? up(0, 1) : t < .16 ? 0 : 1;
  return 1;
}
/** M-119: the second of the last dark at which she is out of her chair. */
const LEFT = EVENING.moveTicks / HZ;
/** M-119: how long all torches are out as she takes them, seconds. */
export const BLACK = EVENING.blackTicks / HZ;
/** M-119: seconds since she has had everybody (undefined: she has not); `t` since the TV's change. */
export const heldFor = (p: Adverts, t: number) => p.granny.act === 'hold' && p.granny.each ? Math.max(0, t + (p.since - p.granny.since) / HZ) : undefined;
export const possessed = (p: Adverts, t: number) => p.tv === 'adverts' || p.tv === 'off' && (p.granny.act !== 'sit' || t >= LEFT) || p.tv === 'warn' && t >= SWAP;

/** The clip and its second; `t` since the TV's change, `at` since hers. `seat`: how much of her is still on the chair. */
export function pose(p: Adverts, t: number, at: number): { clip: Clip; time: number; seat: 0 | 1 } {
  const { act, look } = p.granny;
  // On her feet: the end of that clip.
  if (act === 'lurk') return { clip: 'StandUp', time: Infinity, seat: 0 };
  if (act === 'stand') return { clip: 'StandUp', time: Math.min(at, T.standTicks / HZ), seat: 1 };
  if (act === 'chase' || act === 'back') return { clip: 'Run', time: at * T.speed / 2.6 % (16 / 30), seat: 0 };
  if (act === 'hold' || act === 'throw') return { clip: 'Run', time: at * .42 % (16 / 30), seat: 0 };
  // M-106: her palm is on the glass as the leaf falls to.
  if (act === 'slam') return { clip: 'SlamDoor', time: .3 + Math.min(at, 2), seat: 0 };
  if (act === 'down') return { clip: 'SitDown', time: Math.min(at, 1.5), seat: 1 };
  if (p.tv === 'adverts') return { clip: 'HeadTurn', time: Math.min(t, headTime(look)), seat: 1 };
  if (possessed(p, t)) return { clip: 'HeadTurn', time: 0, seat: 1 };
  return { clip: 'SitIdle', time: at % 4, seat: 1 };
}

// ── M-119 ────────────────────────────────────────────────────────────────────────────────────────────────────────
const ramp = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** She laughs at her show: how much, 0 to 1. `s`: the page's clock. */
export function laughing(p: Adverts, s: number) {
  if (p.tv !== 'show' || p.granny.act !== 'sit' || !p.laugh) return 0;
  const t = s - p.laugh.since / HZ, long = KEY.laughTicks / HZ;
  return ramp(0, .18, t) * (1 - ramp(long - .35, long, t));
}
/** How far to her left her head is turned to whoever pulled, radians: quickly there, slowly back. */
export function glancing(p: Adverts, s: number) {
  if (p.tv !== 'show' || p.granny.act !== 'sit' || !p.glance) return 0;
  const t = s - p.glance.since / HZ, long = KEY.glanceTicks / HZ;
  return Math.min(1.5, p.glance.look) * ramp(0, .3, t) * (1 - ramp(long - .7, long, t));
}
/** M-195: how clear the picture is once it counts as whole. */
export const WHOLE = .94;
/** M-195: how much the aerial trembles just before it turns away by itself, 0 to 1: in little fits. */
export const trembling = (p: Adverts, s: number) => p.tv === 'show' && p.aerial.loose ? Math.max(0, Math.sin(s * 5.2)) ** 2 : 0;
/** M-195: the key hops on her belly as she laughs, metres: now it can be had. */
export const hopping = (p: Adverts, s: number) => p.key.out === undefined ? laughing(p, s) * .05 * Math.abs(Math.sin(s * 15.5)) : 0;
/** M-210: pulled at while she is quiet the string stands tight and shivers, metres. */
export const straining = (p: Adverts, s: number) => p.key.tight ? .006 * Math.sin(s * 71) : 0;
/** The key's way: 0 in her lap, 1 in the lock. M-210: it comes with the hand, as far as this step has got. */
export function keyAt(p: Adverts, s: number) {
  const { pull, out, tug = 0 } = p.key, before = KEY.need * .15;
  return out === undefined ? (pull + tug) * .15 : before + (1 - before) * ramp(0, KEY.runTicks / HZ, s - out / HZ);
}
/** M-106: how much of her is still running while she holds and throws; the rest stands straight. `t`: the film's second (attack.ts). */
export const running = (t: number) => (.5 + .5 * (1 - ss(FILM.grab - .1, FILM.grab + .25, t))) * (1 - .6 * ss(FILM.held - .3, FILM.out, t));

/** Which second of which film is on, `t` seconds after it began here. */
export function filmAt(p: Adverts, t: number) {
  const film = p.tv === 'show' || p.tv === 'off' ? 'show' as const : 'ad' as const;
  return { film, at: (p.film.from + Math.max(0, t)) % GRANNY_FILMS[film] };
}

/** The candle: slow breathing, quick trembling, now and then a deep dip. */
export function candle(t: number) {
  const dip = Math.max(0, Math.sin(t * .83) * Math.sin(t * 2.17) - .72) * 2.2;
  return Math.max(.25, 1 + .07 * Math.sin(t * 9.1) + .06 * Math.sin(t * 15.7 + 1) + .04 * Math.sin(t * 31.3) - dip);
}

/** How it reaches an ear at `at`: the level, and how much of the top is left (Hz). */
export function heardAt(at: Point, shut: boolean): { level: number; top: number } {
  if (onStairs(at)) return shut ? { level: .08, top: 420 } : { level: .2, top: 700 };
  const room = roomAt(at);
  if (room === 'living') return { level: 1, top: 18000 };
  if (room === 'hall') return shut ? { level: .3, top: 560 } : { level: .62, top: 1300 };
  return { level: 0, top: 420 };
}

/** A page's own clock in seconds: the ticks, made smooth between two snapshots. */
export function tickClock() {
  let clock = 0, last = 0;
  return (tick: number, now: number) => {
    const at = tick / HZ;
    clock += Math.min(.2, (now - last) / 1000);
    if (!last || Math.abs(at - clock) > .4) clock = at;
    else clock += (at - clock) * .06;
    last = now;
    return clock;
  };
}
