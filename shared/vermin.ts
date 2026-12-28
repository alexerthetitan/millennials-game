// M-129: three small animals before 16 °C, each once in a story: cockroaches out of the kitchen drawer climb on whoever opens it (they tap
// them off), a rat jumps out of the washing machine at whoever opens it (a short film on the TV, their own eyes on their page), a rat runs through the hall. Nobody dies, nothing is
// lost. When they come: server/vermin.ts.
import { HZ, TICK_MS, type Character } from './constants.ts';
import type { Snapshot } from './protocol.ts';
import type { Point } from './level/apartment.ts';
import type { MomentView, Shot } from './moment.ts';

export const VERMIN = {
  /** What brings them: these two pieces, opened, and this many degrees with somebody in the hall who looks along its way;
   *  from `runAnyway` on it no longer waits for a look. */
  /** Which of them the game plays: one that waits for Xer's yes is left out here (all three have it since 2026-12-27). */
  plays: ['roaches', 'film', 'run'] as readonly ('roaches' | 'film' | 'run')[],
  drawer: 'kitchenCounter', washer: 'washingMachine', runFrom: 13, runAnyway: 14.5,
  /** The washing machine: the TV's film, and as long they are at it. */
  filmTicks: Math.round(11.45 * HZ),
  /** Where it leaves whoever opened the machine. */
  after: { x: 5.2, z: 4.12, yaw: -2.3 },
  /** After the drawer: they climb up, the player steps back, and from here on taps count. */
  climbTicks: 2 * HZ,
  /** That step back, as filmed: metres, and from when to when (seconds). */
  back: .49, backFrom: 1.3, backTo: 2.5,
  /** Whoever has further to go than this (times `back`) steps twice: at `againTo` the clip goes back to `againFrom`, faded over `againFade`. */
  twice: 1.6, againFrom: 1.55, againTo: 2.4, againFade: .25,
  /** Their body turns along with it, and back again after the end (seconds): see `faces` and server/vermin.ts. */
  turnFrom: .6, turnTo: 1.6, returnFrom: 1, returnTo: 2.2,
  /** Sebi leaves whoever brushes alone this much longer. */
  spareTicks: 5 * HZ,
  /** No player says anything from the film's beginning to this long after its end (Xer: "it kills the mood"). */
  silentTicks: 4 * HZ,
  /** How long the running rat is on its way at most. */
  runTicks: 4 * HZ,
} as const;
/** The taps against the cockroaches (server/moment.ts): nobody pulls back, and what is never tapped falls off at the end by itself. */
export const BRUSH = { start: 0, tap: .055, ticks: 12 * HZ, afterTicks: 2.2 * HZ } as const;

/** The three, as every screen gets them. */
export interface VerminView {
  /** On whom, since when, and how far they are off (`bar`). */
  brush?: MomentView & { who: Character; /** How their body stands meanwhile, wherever they look. */ faces: number; /** They step back twice (LATE). */ twice?: true };
  film?: { who: Character; since: number };
  run?: { since: number };
}

/** A clock that runs on between two of the server's ticks, `by` ticks further than before: the pictures come oftener than the ticks, and a body
 *  posed by the whole tick stands still in every third one. It never leaves the tick it is in. */
export const flowing = (was: number, by: number, tick: number) => Math.max(tick, Math.min(tick + 1, was + Math.max(0, by)));
let flow = 0, seen: number | undefined;
/** That clock for this page, asked for as often as needed: everything of one picture (the body, the porthole, the rat, the camera) goes by it.
 *  `now`: the round's clock, in milliseconds. */
export function flowTick(tick: number, now: number) {
  flow = flowing(flow, seen === undefined ? 0 : (now - seen) / TICK_MS, tick);
  seen = now;
  return flow;
}

/** How much later (seconds) everything after the step back comes for whoever steps twice. */
export const LATE = VERMIN.againTo - VERMIN.againFrom;
/** How far back they have stepped `t` seconds after the drawer. */
export const backAt = (t: number, twice = false): number => twice ? (backAt(t) + backAt(t - LATE)) / 2 : VERMIN.back * smooth((t - VERMIN.backFrom) / (VERMIN.backTo - VERMIN.backFrom));
/** Where whoever opened the washing machine squats in the film, facing it. */
export const SQUAT = { x: 5.62, z: 4.2, yaw: -Math.PI / 2 } as const;

/** From behind the wardrobe at the far end of the hall to behind the washing machine: never out of a wall, and by no door that may be shut. */
export const RUN: readonly Point[] = [{ x: 6.44, z: 10.13 }, { x: 6.02, z: 10.06 }, { x: 5.92, z: 9.4 }, { x: 6.15, z: 7.9 }, { x: 5.85, z: 6.3 }, { x: 5.95, z: 5.2 }, { x: 6.05, z: 4.62 }, { x: 6.4, z: 4.56 }];
const RUN_SPEED = 2.1, HALT = { at: 2.5, seconds: .7 }, AROUND = .42;
const legs = RUN.slice(1).map((b, i) => Math.hypot(b.x - RUN[i].x, b.z - RUN[i].z));
export const RUN_LENGTH = legs.reduce((a, b) => a + b);

/** Where it is `t` seconds after it set off; undefined before and after. It stops once for a moment, and goes round whoever stands there. */
export function runAt(t: number, players: readonly Point[] = []): (Point & { yaw: number; gone: number; moving: boolean }) | undefined {
  const halt = HALT.at / RUN_SPEED, moving = t < halt || t > halt + HALT.seconds;
  const gone = (t < halt ? t : Math.max(halt, t - HALT.seconds)) * RUN_SPEED;
  if (t < 0 || gone >= RUN_LENGTH) return undefined;
  const on = (far: number): Point => {
    let left = Math.max(0, Math.min(RUN_LENGTH - 1e-6, far)), i = 0;
    while (left > legs[i]) left -= legs[i++];
    const a = RUN[i], b = RUN[i + 1], k = left / legs[i];
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  };
  const place = (far: number): Point => {
    // The corners are rounded off, and nobody is run through.
    const parts = [-.24, -.08, .08, .24].map((d) => on(far + d)), p = { x: 0, z: 0 };
    for (const part of parts) { p.x += part.x / 4; p.z += part.z / 4; }
    for (const who of players) {
      const dx = p.x - who.x, dz = p.z - who.z, d = Math.hypot(dx, dz);
      if (d >= AROUND) continue;
      // To the side of its way that it is on already.
      const next = on(far + .1), before = on(far - .1), l = Math.hypot(next.x - before.x, next.z - before.z) || 1, sx = -(next.z - before.z) / l, sz = (next.x - before.x) / l;
      const side = dx * sx + dz * sz >= 0 ? 1 : -1, along = Math.sqrt(Math.max(0, d * d - (dx * sx + dz * sz) ** 2));
      const push = side * Math.sqrt(AROUND ** 2 - along ** 2) - (dx * sx + dz * sz);
      p.x += sx * push; p.z += sz * push;
    }
    return p;
  };
  const p = place(gone), q = place(gone + .05);
  return { ...p, yaw: Math.atan2(q.x - p.x, q.z - p.z), gone, moving };
}

/** Whether whoever stands in the hall like this has it before their eyes for a good while: not right at their feet, below the picture. */
export function seesRun(who: Point & { yaw: number }): boolean {
  let seen = 0;
  for (let t = 0; t < RUN_LENGTH / RUN_SPEED; t += .1) {
    const at = runAt(t);
    if (!at) break;
    const dx = at.x - who.x, dz = at.z - who.z, d = Math.hypot(dx, dz);
    if (d > 2.4 && d < 7 && (-Math.sin(who.yaw) * dx - Math.cos(who.yaw) * dz) / d > Math.cos(.45)) seen += .1;
  }
  return seen >= .8;
}

/** The washing machine's film: seconds at which one picture cuts to the next: the player opens it, a look into the drum, a hand among the laundry
 *  (an ordinary moment: nothing announces the rat, no sound, no light, no camera), the leap, the hall. */
export const CUTS = { drum: 3.6, search: 5, leap: 8.5, hall: 9 } as const;
/** M-174: the hall begins with the face of whoever it jumped at, for these seconds, acted (M-163: all four, players/*-rat.json). Low, where he looks: from the height of his eyes the brows would hide them; and high enough that the wall
 *  lamp stays clear of his hair. */
export const CLOSE = { seconds: 31 / 30, lens: { alex: [5.43, 1.138, 5.12, 5.42, 1.49, 4.394, 30], marica: [5.433, 1.277, 5.131, 5.423, 1.629, 4.405, 30],
  rada: [5.438, 1, 5.152, 5.428, 1.538, 4.426, 30], klax: [5.417, 1.037, 5.103, 5.407, 1.389, 4.377, 30] } } as const satisfies { seconds: number; lens: Record<Character, Lens> };
/** Whether that face is the picture now. */
export const closeAt = (t: number, who?: Character) => !!who && t >= CUTS.hall && t < CUTS.hall + CLOSE.seconds;
/** Seconds after the leap: it is in the lens, or in their face, and fills it until CUTS.hall. */
export const LANDS = .24;
/** Whether whoever opened it is in the picture: inside the drum they would squat where the camera is. */
export const filmBody = (t: number) => t < CUTS.drum || t >= CUTS.search && t < CUTS.leap || t >= CUTS.hall;
const smooth = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
/** Low before the open porthole, where the rat comes out of. */
const LEAP: Lens = [5.76, .5, 4.115, 6.4, .43, 4.1, 48];
type Lens = readonly [x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number];
/** Its camera at `t` seconds. It stands still or glides: one jolt as the rat lands on it, none for `calm` (Xer: it trembled all the time). `who` opened the machine. */
export function filmShot(t: number, calm = false, who?: Character): Shot {
  const shot = (key: string, from: Lens, to: Lens, k: number, jolt = 0): Shot => {
    const [x, y, z, tx, ty, tz, fov] = from.map((v, i) => v + (to[i] - v) * k), push = calm ? 0 : jolt;
    return { feed: 'hall', key: 'washer:' + key, x: x - push, y: y + push * .4, z, tx, ty: ty + push * 1.6, tz, fov };
  };
  if (t < CUTS.drum) return shot('opens', [6.02, .95, 3.2, 5.82, .71, 4.2, 63], [6.05, .86, 3.3, 5.88, .76, 4.15, 63], smooth((t - .2) / 3.2));
  const still = (key: string, lens: Lens, jolt = 0) => shot(key, lens, lens, 0, jolt);
  if (t < CUTS.search) return still('drum', [5.62, .62, 4.12, 6.4, .42, 4.1, 46]);
  if (t < CUTS.leap) return still('search', [5.98, .9, 3.24, 5.98, .62, 4.2, 58]);
  if (t < CUTS.hall) { const u = (t - CUTS.leap - LANDS) / .22; return still('leap', LEAP, u > 0 && u < 1 ? .035 * Math.sin(Math.PI * u) * (1 - u) : 0); }
  if (who && closeAt(t, who)) return still('face', CLOSE.lens[who]);
  const s = t - CUTS.hall;
  return shot('hall', [6.3, .36, 6.5, 5.68, .86, 4.4, 54], [6.28, .3, 6.55, 5.72, .68, 4.5, 52], smooth((s - .3) / 3.2));
}
/** The TV while somebody brushes: from the window's end of the kitchen, between the table and the counter, on whoever has them on, from
 *  head to knee; nearer to it, still at the drawer, from the head down as far as it goes. It turns with them as they step back. */
export function brushShot(who: Point): Shot {
  const x = 11.5, z = 6.36, near = Math.max(0, Math.min(1, (1.8 - Math.hypot(who.x - x, who.z - z)) / .8));
  return { feed: 'kitchen', key: 'brush', x, y: 1.5, z, tx: who.x, ty: 1.04 + .24 * near, tz: who.z, fov: 52 + 8 * near };
}
/** Whether somebody there stands between a camera and what it looks at, or right beside it. */
export function inWay(at: Point, { x, z, tx, tz }: Pick<Shot, 'x' | 'z' | 'tx' | 'tz'>, room = .45) {
  const dx = tx - x, dz = tz - z, k = Math.max(0, Math.min(1, ((at.x - x) * dx + (at.z - z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(at.x - x - dx * k, at.z - z - dz * k) < room;
}
/** The first picture and the search are taken from this room's doorway: its door stands open for the film. */
export const FILM_DOOR = 'bath';
/** The film's picture has these lamps on, whatever the switches say: in a dark hall there would be nothing to see. Only the picture: the round's stay as they are. */
export const filmLit = <S extends Pick<Snapshot, 'vermin' | 'dark'>>(state: S): S =>
  state.vermin?.film && (state.dark.includes('hall') || state.dark.includes(FILM_DOOR)) ? { ...state, dark: state.dark.filter((room) => room !== 'hall' && room !== FILM_DOOR) } : state;
/** How far the porthole is open (radians): the hand pulls, lets go at 2.1 s, and it swings on by itself. In the film it is wide open once the
 *  picture has cut, and the rat knocks it further round: standing out from the machine it would look like a shut one from the hall. For whoever
 *  is there there are no cuts (`rest`: how far it stands open otherwise): it stays as it swung, the rat knocks it open. */
export const portholeAt = (t: number, rest?: number) => {
  const pulled = 74 * smooth((t - 1.75) / 1.3) * Math.PI / 180;
  if (rest !== undefined) return pulled + (rest - pulled) * smooth((t - CUTS.leap) / .16);
  return t < CUTS.drum || t >= CUTS.search && t < CUTS.leap ? pulled : (95 + 60 * smooth((t - CUTS.leap - .1) / .45)) * Math.PI / 180;
};

/** The eyes of whoever is at the washing machine: they bend down to the drum, stay there, and straighten up again after the rat. */
export const BENT = { x: 5.74, y: 1, z: 4.13, from: .35, to: 2, up: .75, upTo: 1.95, /** How far they may look aside meanwhile (radians). */ turn: .45, nod: .3 } as const;
/** What they look at: a little inside its mouth. */
const DRUM = { x: 6.3, y: .42, z: 4.1 } as const;
export const DRUM_LOOK = { yaw: Math.atan2(BENT.x - DRUM.x, BENT.z - DRUM.z), pitch: Math.atan2(DRUM.y - BENT.y, Math.hypot(DRUM.x - BENT.x, DRUM.z - BENT.z)) } as const;
/** How far they are bent, 0 to 1, `t` seconds after they opened it; `down`: they have not straightened up yet. */
export const bentAt = (t: number) => ({ down: smooth((t - BENT.from) / (BENT.to - BENT.from)), up: smooth((t - CUTS.leap - BENT.up) / (BENT.upTo - BENT.up)) });
/** How much closer they come as they look for something in there (metres, on and down): in two goes. */
export const leanAt = (t: number) => .08 * smooth((t - CUTS.search) / 1.1) + .07 * smooth((t - 6.9) / 1.2);
/** Their head goes back as it lands in their face: once, radians. */
export const flinchAt = (t: number) => { const u = (t - CUTS.leap - LANDS) / .3; return u > 0 && u < 1 ? .09 * Math.sin(Math.PI * u) * (1 - u) : 0; };
/** Where the server has them meanwhile: at the machine, and after the rat where they stepped back to. */
export const washerStand = (t: number): Point & { yaw?: number } => t < CUTS.leap + BENT.up ? SQUAT : VERMIN.after;
