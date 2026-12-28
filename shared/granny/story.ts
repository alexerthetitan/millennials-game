// M-119: the end of her evening on the TV: a scene of its own, not a security camera's picture (Xer, 2026-12-25: "e moment cheie de poveste").
// The dead set, the room in the dark; then she has one of them by the throat; then the door. Only where the picture is taken from: host/monitor.ts.
import { EVENING, HZ, type Character } from '../constants.ts';
import type { Point } from '../level/apartment.ts';
import { GRANNY } from '../level/stairs.ts';
import type { Shot } from '../moment.ts';
import type { Snapshot } from '../protocol.ts';
import { FILM, ss, STORY_TICKS } from './attack.ts';

/** The room she is in, a hand's breadth from its walls, and what is too tall to look over (her chair, the wardrobe). */
const ROOM = { x0: 7.2, x1: 11.6, z0: .85, z1: 4.4 }, TALL = [{ x: 10.05, z: 2.45, w: 1.2, d: 1.2 }, { x: 11, z: 0, w: 1, d: 1 }];
/** By the door, over the dead set to her empty chair. From beside the way out: both faces, then the shut door. */
const WIDE = { x: 7.2, y: 1.72, z: 4.3, tx: 10.1, ty: .85, tz: 2.5 }, DOORWAY = { x: 9.95, y: 1.4, z: 3.5 };
/** Seconds of the hold after which the picture goes to the door. */
const FIRST = 1.9;

/** Whether the scene is on. M-194: hers in the middle of the evening too (whoever wakes her), from the hold on: before, only the end had a picture and
 *  the wall kept its nine cameras. `one`: it is that one. (When Sebi comes she lets go: nothing of it is left.) */
export function telling(state: Snapshot) {
  const p = state.phase === 'playing' ? state.stairs?.puzzle : undefined;
  if (p?.kind !== 'adverts') return undefined;
  const g = p.granny, last = g.out?.find((o) => o.aside === false), on = (it?: { since: number }) => !!it && state.tick - it.since < STORY_TICKS;
  if (p.tv === 'off' && (last ? on(last) : g.act === 'sit' || g.act === 'lurk' || g.act === 'hold' && !!g.each)) return { p, g, thrown: last, one: false };
  if (g.each) return undefined;
  if (g.act === 'hold' && g.grip) return { p, g, thrown: undefined, one: true };
  // (After the next one already: the cameras are back until she has them.)
  const thrown = g.act === 'throw' || g.act === 'slam' || g.act === 'back' ? g.out?.findLast((o) => !o.dark && o.aside === undefined) : undefined;
  return on(thrown) ? { p, g, thrown, one: true } : undefined;
}
/** M-194: who is not in that picture: everybody but the one she has (as in every chase, M-184). */
export function untold(state: Snapshot): Character[] {
  const on = telling(state), who = on?.one ? on.thrown?.who ?? on.g.grip?.who : undefined;
  return who ? state.players.filter((p) => p.character !== who).map((p) => p.character) : [];
}

export function createStory() {
  let since: string | undefined, near: Point = DOORWAY, key = 'throat';
  return (state: Snapshot): Shot | undefined => {
    const on = telling(state);
    if (!on) { since = undefined; return undefined; }
    const { p, g, thrown } = on, s = state.tick / HZ, sway = state.calm ? 0 : 1;
    const hand = (n: number) => sway * (.012 * Math.sin(s * 1.3 + n) + .007 * Math.sin(s * 2.9 + n * 2.3));
    if (g.act !== 'hold' && !thrown) {
      // Slowly in, while nothing happens.
      const k = Math.min(1, (state.tick - p.since) / (EVENING.moveTicks + EVENING.lurk[1])) * .35;
      return { ...WIDE, x: WIDE.x + k + hand(0), y: WIDE.y + hand(1), z: WIDE.z - k * .6, fov: 58, feed: 'living', key: 'dark' };
    }
    const them = g.grip && state.players.find((q) => q.character === g.grip!.who), into = (state.tick - g.since) / HZ;
    // (Not to the door before they are past the camera there.)
    if (them && (into < FIRST || Math.max(them.x, g.x) > DOORWAY.x - .95)) {
      const now = g.since + them.character;
      if (since !== now) { since = now; near = beside(g, them); key = 'throat'; }
      // Their way round her chair comes too near: from across the room instead.
      if (key === 'throat' && Math.min(Math.hypot(them.x - near.x, them.z - near.z), Math.hypot(g.x - near.x, g.z - near.z)) < 1) { near = WIDE; key = 'across'; }
      const push = ss(0, FIRST, into) * .16, mx = (g.x + them.x) / 2, mz = (g.z + them.z) / 2;
      return { x: near.x + (mx - near.x) * push + hand(0), y: 1.42 + hand(1), z: near.z + (mz - near.z) * push + hand(2), tx: mx, ty: 1.36, tz: mz, fov: key === 'across' ? 34 : 46, feed: 'living', key };
    }
    // The two of them, then the way they fly, then her at the door.
    const door = GRANNY.door.throw, out = thrown ? (state.tick - thrown.since) / HZ : 0, k = ss(0, FILM.slam - FILM.out, out);
    const mx = them ? (g.x + them.x) / 2 : door.x, mz = them ? (g.z + them.z) / 2 : door.z - .2;
    return { x: DOORWAY.x + hand(0), y: DOORWAY.y + hand(1), z: DOORWAY.z + hand(2), tx: mx, ty: 1.32 - .1 * k, tz: mz + .15 * k, fov: 50, feed: 'living', key: 'door' };
  };
}

/** How far `p` is from the straight way from `a` to `b`. */
function aside(p: Point, a: Point, b: Point) {
  const x = b.x - a.x, z = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
  return Math.hypot(a.x + x * k - p.x, a.z + z * k - p.z);
}

/** From where both of them are seen best as she takes them: from the side. */
function beside(her: Point, them: Point): Point {
  const m = { x: (her.x + them.x) / 2, z: (her.z + them.z) / 2 }, now = Math.atan2(them.x - her.x, them.z - her.z), to = Math.atan2(GRANNY.door.throw.x - them.x, GRANNY.door.throw.z - them.z);
  // She turns them round to have their back to the door: most of the way there.
  const way = now + Math.atan2(Math.sin(to - now), Math.cos(to - now)) * .7;
  let best: Point = DOORWAY, least = Infinity;
  for (let i = 0; i < 24; i++) for (const far of [1.9, 1.6, 1.3, 1.05]) {
    const a = i * Math.PI / 12, at = { x: m.x + Math.sin(way + a) * far, z: m.z + Math.cos(way + a) * far };
    if (at.x < ROOM.x0 || at.x > ROOM.x1 || at.z < ROOM.z0 || at.z > ROOM.z1) continue;
    if ([.25, .5, .75, 1].some((k) => TALL.some((b) => { const x = m.x + (at.x - m.x) * k, z = m.z + (at.z - m.z) * k; return x > b.x && x < b.x + b.w && z > b.z && z < b.z + b.d; }))) continue;
    const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), cost = Math.abs(off - 1.45) + (1.9 - far) * .8 + 6 * Math.max(0, 1 - aside(at, them, GRANNY.door.throw));
    if (cost < least - 1e-6) { least = cost; best = at; }
  }
  return best;
}
