// M-039: Adiță, the drunk on the stairs: where he is on each landing, what he says there, how he crawls. M-052: the
// timetable of his scene in the lift before floor 23. Pure (the server, the pages and the tests share it): everything
// follows from ticks, so all screens show the same thing.
import { HZ } from '../constants.ts';
import { WELL } from '../level/apartment.ts';
import { HOME, TOP } from '../level/stairs.ts';
import { ADITA_SOUNDS, type AditaSound } from './lines.ts';

/** `floor`: up from the building's door, on the last steps below the ground floor's landing, crawling; `steps`: the same on floors 1 to 3: he crawls after them, always the
 *  flight below theirs (Xer, 2026-12-28); `far`: only heard, far up; `inside`: in the lift of the last landing, humming behind its shut doors (M-052).
 *  `lift` (arguing with it) and `above` (only heard, a flight up) are where he was on floors 2 and 3 before: kept, no floor has them now. */
export type AditaPlace = 'floor' | 'steps' | 'lift' | 'above' | 'far' | 'inside';
export function placeOn(floor: number): AditaPlace | undefined {
  return floor === HOME ? undefined : floor === TOP ? 'far' : floor ? 'steps' : 'floor';
}

/** The lines he says by himself (or at USE) in each place. A01, A07 and A11 have their own moments: see server/adita.ts. */
export const POOLS: Record<AditaPlace, readonly AditaSound[]> = {
  // A03 is kept for the lift (M-116): new there, right before his face.
  floor: ['A02', 'A04'], steps: ['A05', 'A06', 'A07', 'A08', 'A09', 'A10', 'A11'], lift: ['A08', 'A09', 'A10'], above: [], far: [], inside: [],
};

/** M-192: the Santas lie dead before him, and he takes their blood for jam (Xer, 2026-12-29): said in this order, then any of them. */
export const JAM = ['A18', 'A19', 'A20'] as const satisfies readonly AditaSound[];

/** The foot of the flight below the landing, facing up it (-x): its first step rises there. Along the outer wall. */
export const BELOW = { x: 12.778, y: -1.7, z: 12.876 } as const;
export const STEP = { run: .28, rise: .17 } as const;
/** Behind the lift's doors (their middle is at x 9.35): the thuds, the humming. */
const LIFT_AT = { x: 9.35, y: 1.1, z: 10 } as const;
/** In front of the broken lift, facing it. */
export const LIFT_SPOT = { x: 9.35, z: 10.98 } as const;

/** Where USE finds him, and where his voice comes from. */
export function talkPoint(place: AditaPlace) {
  // From the landing they talk down to him over the first steps.
  return place === 'floor' || place === 'steps' ? { x: 10.5, z: 12.5 } : place === 'lift' ? LIFT_SPOT : undefined;
}
export function voicePoint(place: AditaPlace) {
  if (place === 'lift') return { x: LIFT_SPOT.x, y: 1.5, z: LIFT_SPOT.z };
  if (place === 'inside') return LIFT_AT;
  if (place === 'above' || place === 'far') return { x: 10.6, y: 4.6, z: 12.2 };
  return { x: BELOW.x - 2.2, y: BELOW.y + 1.7, z: BELOW.z };
}

// ── The crawl ───────────────────────────────────────────────────────────────────────────────────────────────────
/** The clip climbs four steps and slides back two; its last pose is almost the one it has at `from`. He is on the last steps from the first look
 *  (Xer, 2026-12-28): he climbs the end of the flight, rests with his hands on the landing, slides back two steps, and again. */
export const CRAWL = { clip: 347 / 30, blend: .4, from: 5.2, top: 9.1, rest: 5, slideTo: 10.4 } as const;
/** Steps his model stands up the flight. */
const UP_THERE = 4;
const resting = CRAWL.top - CRAWL.from, slipping = resting + CRAWL.rest, blending = slipping + CRAWL.clip - CRAWL.top;
export const CRAWL_CYCLE = blending + CRAWL.blend;
const smooth = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

/** `t` seconds since they came to this landing: the clip's time, how much of its pose at `CRAWL.from` is mixed in (`next`), and how many steps up
 *  his model stands. */
export function crawl(t: number): { time: number; next: number; up: number } {
  const p = Math.max(0, t) % CRAWL_CYCLE, up = UP_THERE;
  if (p < resting) return { time: CRAWL.from + p, next: 0, up };
  if (p < slipping) return { time: CRAWL.top, next: 0, up };
  if (p < blending) return { time: CRAWL.top + p - slipping, next: 0, up };
  return { time: CRAWL.clip, next: smooth((p - blending) / CRAWL.blend), up };
}
/** How far a hand at `x` on the flight below comes down, metres: the clip goes on climbing where the landing is already flat. */
export const handDown = (x: number) => STEP.rise * Math.max(0, Math.min(1, (WELL.x - .14 - x) / .19));
/** Is he sliding back down `t` seconds after they came? (A07 is said then.) */
export function sliding(t: number) {
  const p = t % CRAWL_CYCLE;
  return p >= slipping - .15 && p < slipping + CRAWL.slideTo - CRAWL.top;
}

// ── At the lift ─────────────────────────────────────────────────────────────────────────────────────────────────
const ARGUE = 17.33, TALK = 3.26, FADE = .35;
/** Which of his two gestures, and when in it: he argues, then talks for a while, round and round. `weight`: of `clip`,
 *  the rest is the other one's. */
export function liftPose(t: number) {
  const p = Math.max(0, t) % (ARGUE + 2 * TALK), talking = p >= ARGUE;
  const since = talking ? p - ARGUE : p;
  return { clip: talking ? 'MxTalk2' as const : 'MxArgue1' as const, time: talking ? since % TALK : since,
    other: talking ? ARGUE : since + TALK, weight: Math.min(1, .5 + since / FADE / 2, .5 + ((talking ? 2 * TALK : ARGUE) - since) / FADE / 2) };
}

/** How far his mouth opens `t` seconds into a line: 0 to .45; model.ts makes a mouth's shape of it. */
export function mouthAt(id: string, t: number) {
  const mouth = ADITA_SOUNDS[id as AditaSound]?.mouth ?? '';
  const i = Math.floor(t * 30), at = (n: number) => Number(mouth[n] ?? 0);
  if (t < 0 || i >= mouth.length) return 0;
  return .05 * (at(i) + (at(i + 1) - at(i)) * (t * 30 - i));
}
export const lineTicks = (id: AditaSound) => Math.ceil(ADITA_SOUNDS[id].seconds * HZ);

// ── The scare ───────────────────────────────────────────────────────────────────────────────────────────────────
/** Seconds. `hit`: his face; `black`: after it; `quietAfter`: until the sound is back. */
export const SCARE = { hit: .93, black: .55, quietAfter: .5 } as const;

// ── M-052: in the lift before floor 23 ──────────────────────────────────────────────────────────────────────────
/** Seconds since the button was pressed (the README of his folder). `says`: he looks up and talks, and the hit cuts him off; from `hit` to
 *  `light` nobody walks; `aside`: in the black, whoever stands in his way is put beside it; `eyes`: shut from here on; `open`: the door of 23.
 *  M-116: nothing before `hit` may tell that it comes: no light, no silence, no breath, nobody held still. */
export const LIFT = { doorsFrom: .4, doorsTo: 1.6, says: 4.34, hit: 7.2, aside: 8.25, light: 8.68, sorry: 8.95,
  walk: 11.9, sleep: 16.6, eyes: 17.9, open: 20,
  /** Before the press, seconds since they came: the first thud, then one every `gap`; from `often` every `rush`; at `alone`
   *  the lift opens by itself. */
  first: 2, gap: [4, 7], often: 25, rush: [1.1, 1.9], alone: 40,
  /** Metres from the doors' middle at which USE opens them. */
  reach: 1.75 } as const;
/** `from`: the tick of the press. `open`: the scene is over, the door of 23 stands open (he sleeps on the sofa). */
export interface LiftView { from?: number; open?: true }
/** Where his model stands for the whole scene (the clip carries him), and the lift's middle on the landing's north wall. */
export const LIFT_SCENE = { x: 9.35, z: 10.33 } as const;
/** His face comes this many seconds after the press; never in a room with the scares switched off. */
export const hitAt = (state: { noScares?: boolean }) => state.noScares ? undefined : LIFT.hit;

/** The hit cuts everything else off. `t` seconds after the press: the seconds from then to that silence's beginning and end, or undefined
 *  when it is over. It never begins before the hit. */
export function liftSilence(t: number): readonly [from: number, to: number] | undefined {
  const back = LIFT.hit + SCARE.hit + SCARE.quietAfter;
  return t < back ? [Math.max(0, LIFT.hit - t), back - t] : undefined;
}

/** Nobody walks: from the hit until the light is back. */
export function standStill(lift: LiftView | undefined, tick: number) {
  const t = lift?.from === undefined ? -1 : (tick - lift.from) / HZ;
  return t >= LIFT.hit && t < LIFT.light;
}
/** How far the doors are open, 0 to 1. */
export const liftDoors = (t: number | undefined) => t === undefined ? 0 : smooth((t - LIFT.doorsFrom) / (LIFT.doorsTo - LIFT.doorsFrom));
/** The landing's light, 0 to 1; undefined: the timer's as ever. `calm`: slowly. It goes out with the hit, never before it. */
export function liftLight(t: number, calm: boolean) {
  if (t >= LIFT.light + 1) return undefined;
  if (t < LIFT.hit) return 1;
  return t < LIFT.light ? Math.max(0, 1 - (t - LIFT.hit) / (calm ? .6 : .08)) : Math.min(1, (t - LIFT.light) / (calm ? .6 : .08));
}
/** M-116: how far he has looked up at them, 0 to 1, from the clip's bent back to the pose it has at `UP.to`. */
export const UP = { from: 4.5, up: 5.8, smile: 5.6, to: 9.05 } as const;
export const lookUp = (t: number) => t >= UP.to ? 0 : smooth((t - UP.from) / (UP.up - UP.from));
/** What he says `t` seconds after the press, and where. */
export function liftLine(t: number): { id: 'A03' | 'A16' | 'A17'; since: number; at: { x: number; y: number; z: number } } | undefined {
  for (const [id, from, at] of [['A03', LIFT.says, { x: 9.35, y: 1.5, z: 9.9 }], ['A16', LIFT.sorry, { x: 9.32, y: 1.4, z: 10.85 }], ['A17', LIFT.sleep, { x: 8.35, y: 1.1, z: 12.6 }]] as const) {
    if (t >= from && t < from + ADITA_SOUNDS[id].seconds) return { id, since: t - from, at };
  }
  return undefined;
}

/** `at`: seconds since they came to the landing; `loud`: 0 to 1, louder each time; `kind`: which of the two recordings. */
export interface Thud { at: number; loud: number; kind: 0 | 1 }
const planned = new Map<number, readonly Thud[]>();
/** The thuds of a landing they came to at tick `since`: worked out from it, so no screen has to be told. */
export function thuds(since: number): readonly Thud[] {
  let list = planned.get(since);
  if (!list) {
    // A small generator of its own (mulberry32).
    let seed = Math.imul(since + 1, 0x9e3779b1);
    const random = () => {
      seed = seed + 0x6d2b79f5 | 0;
      let r = Math.imul(seed ^ seed >>> 15, seed | 1);
      r = r + Math.imul(r ^ r >>> 7, r | 61) ^ r;
      return ((r ^ r >>> 14) >>> 0) / 2 ** 32;
    };
    const made: Thud[] = [];
    for (let at: number = LIFT.first; at < LIFT.alone;) {
      made.push({ at, loud: Math.min(1, .4 + .1 * made.length), kind: random() < .5 ? 0 : 1 });
      const [from, to] = at >= LIFT.often ? LIFT.rush : LIFT.gap, next = at + from + random() * (to - from);
      at = at < LIFT.often ? Math.min(next, Math.max(at + LIFT.gap[0], LIFT.often)) : next;
    }
    planned.clear();
    planned.set(since, list = made);
  }
  return list;
}
/** Those after `from` and up to `to`. */
export const thudsBetween = (since: number, from: number, to: number) => thuds(since).filter(({ at }) => at > from && at <= to);
/** How far the doors' leaves are knocked aside, metres. */
export function liftShake(since: number, t: number) {
  const [last] = thudsBetween(since, t - .5, t).slice(-1);
  return last ? .006 * last.loud * Math.exp(-(t - last.at) * 9) * Math.sin((t - last.at) * 75) : 0;
}

/** His way on the floor, from the lift to the sofa (printed by tools/adita/sofa.mjs): nobody is left standing in it. */
export const LIFT_WAY = [{ x: 9.35, z: 10.4 }, { x: 9.34, z: 10.77 }, { x: 9.23, z: 11.23 }, { x: 9.05, z: 11.66 }, { x: 8.75, z: 12.02 }, { x: 8.35, z: 12.26 }] as const;
/** Closer to it than this is in his way. */
export const LIFT_CLEAR = .55;
/** Metres from `at` to his way. */
export function offWay(at: { x: number; z: number }) {
  return Math.min(...LIFT_WAY.slice(1).map((b, i) => {
    const a = LIFT_WAY[i], dx = b.x - a.x, dz = b.z - a.z;
    const u = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(at.x - a.x - u * dx, at.z - a.z - u * dz);
  }));
}

/** The TV's picture of the landing while it plays: full screen from the press until the door of 23 has swung open. */
export function liftShot(stairs: { lift?: LiftView } | undefined, tick: number) {
  const from = stairs?.lift?.from, t = from === undefined ? undefined : (tick - from) / HZ;
  if (t === undefined || t < 0 || t >= LIFT.open + 1.2) return undefined;
  return t >= LIFT.walk && t < LIFT.open - .7 ? SHOT.sofa : SHOT.lift;
}
const SHOT = {
  lift: { x: 9.1, y: 1.5, z: 12.33, tx: 9.35, ty: .95, tz: 10.03, fov: 62 },
  sofa: { x: 10.15, y: 2.25, z: 10.58, tx: 8.6, ty: .45, tz: 12.23, fov: 72 },
} as const;
