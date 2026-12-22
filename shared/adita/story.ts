// M-039: Adiță, the drunk on the stairs: where he is on each landing, what he says there, how he crawls, and the
// timetable of the scare. Pure (the server, the pages and the tests share it): everything follows from ticks, so all
// screens show the same thing.
import { HZ, type Character } from '../constants.ts';
import { HOME, TOP } from '../level/stairs.ts';
import { ADITA_SOUNDS, type AditaSound } from './lines.ts';

/** `floor`: on the ground floor's first steps; `steps`: crawling; `lift`: arguing with it; `above`: only heard, a flight
 *  up; `far`: the same, quieter; `asleep`: on the landing, back home. */
export type AditaPlace = 'floor' | 'steps' | 'lift' | 'above' | 'far' | 'asleep';
export function placeOn(floor: number): AditaPlace | undefined {
  return floor === HOME ? undefined : floor === TOP ? 'far' : (['floor', 'steps', 'lift', 'above'] as const)[floor];
}

/** The lines he says by himself (or at USE) in each place. A01, A07 and A11 have their own moments: see server/adita.ts. */
export const POOLS: Record<AditaPlace, readonly AditaSound[]> = {
  floor: ['A02', 'A03', 'A04'], steps: ['A05', 'A06', 'A07'], lift: ['A08', 'A09', 'A10'], above: [], far: [], asleep: [],
};

/** The foot of the flight up: his model stands here for the crawl, facing up the stairs (+x). */
export const FOOT = { x: 10.258, z: 11.02 } as const;
export const STEP = { run: .28, rise: .17 } as const;
/** In front of the broken lift, facing it. */
export const LIFT_SPOT = { x: 9.35, z: 10.98 } as const;
/** Asleep on the landing: on his back beside the stairs, out of the way of the door and of where everybody arrives. */
export const BED = { x: 9.72, z: 11.55, yaw: 0 } as const;

/** Where USE finds him, and where his voice comes from. */
export function talkPoint(place: AditaPlace) {
  return place === 'floor' || place === 'steps' ? FOOT : place === 'lift' ? LIFT_SPOT : undefined;
}
export function voicePoint(place: AditaPlace) {
  if (place === 'lift') return { x: LIFT_SPOT.x, y: 1.5, z: LIFT_SPOT.z };
  if (place === 'asleep') return { x: BED.x, y: .2, z: BED.z };
  if (place === 'above' || place === 'far') return { x: 10.6, y: 4.6, z: 12.2 };
  return { x: FOOT.x + .5, y: .8, z: FOOT.z };
}

// ── The crawl ───────────────────────────────────────────────────────────────────────────────────────────────────
/** The clip climbs four steps and slides back two. Two rounds of it, a rest, then he slides all the way down. */
export const CRAWL = { clip: 347 / 30, blend: .4, rest: 6, down: 2, fold: .9, slideFrom: 9.25, slideTo: 10.4 } as const;
const second = CRAWL.clip + CRAWL.blend, resting = second + CRAWL.clip, falling = resting + CRAWL.rest,
  landing = falling + CRAWL.down;
export const CRAWL_CYCLE = landing;
const smooth = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

/** `t` seconds since they came to this landing: the clip's time, how much of its first frame is mixed in (`next`), and
 *  how many steps up his model stands (`bump`: metres on top, as he thuds down over the edges). */
export function crawl(t: number): { time: number; next: number; up: number; bump: number } {
  const p = Math.max(0, t) % CRAWL_CYCLE;
  if (p < CRAWL.clip) return { time: p, next: 0, up: 0, bump: 0 };
  if (p < second) { const k = smooth((p - CRAWL.clip) / CRAWL.blend); return { time: CRAWL.clip, next: k, up: 2 * k, bump: 0 }; }
  if (p < resting) return { time: p - second, next: 0, up: 2, bump: 0 };
  if (p < falling) return { time: CRAWL.clip, next: 0, up: 2, bump: 0 };
  // Four steps down, back to where he began. On the way he folds up into the clip's first pose (kneeling on the landing):
  // his straight legs would go through its floor. The clip's end is two steps above its start.
  const at = 4 - 4 * smooth((p - falling) / CRAWL.down), next = smooth((p - landing + CRAWL.fold) / CRAWL.fold);
  return { time: CRAWL.clip, next, up: at - 2 * (1 - next), bump: .05 * Math.abs(Math.sin(Math.PI * at)) };
}
/** Is he sliding back down `t` seconds after they came? (A07 is said then.) */
export function sliding(t: number) {
  const p = t % CRAWL_CYCLE;
  const slide = (from: number) => p >= from + CRAWL.slideFrom - .3 && p < from + CRAWL.slideTo;
  return slide(0) || slide(second) || p >= falling && p < landing;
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

/** How far his mouth opens `t` seconds into a line: 0 to .45 of the MouthOpen shape. */
export function mouthAt(id: string, t: number) {
  const mouth = ADITA_SOUNDS[id as AditaSound]?.mouth ?? '';
  const i = Math.floor(t * 30), at = (n: number) => Number(mouth[n] ?? 0);
  if (t < 0 || i >= mouth.length) return 0;
  return .05 * (at(i) + (at(i + 1) - at(i)) * (t * 30 - i));
}
export const lineTicks = (id: AditaSound) => Math.ceil(ADITA_SOUNDS[id].seconds * HZ);

// ── The scare ───────────────────────────────────────────────────────────────────────────────────────────────────
/** A face to face, B out of the lift, C on the recap after the win, D nothing at all. */
export type Ending = 'A' | 'B' | 'C' | 'D';
export const ENDINGS: readonly Ending[] = ['A', 'B', 'C', 'D'];
/** Seconds. `hit`: his face; `black`: after it; `breath`: before it. */
export const SCARE = { hit: .93, black: .55, breath: .6, quietAfter: .5, minDark: .8, maxDark: 4, nameFrom: 2, nameAt: 1,
  /** Ending B, from the light coming back: the bell, the doors, half a second of nothing. */
  bell: .35, doorsFrom: .55, doorsTo: 1.35, lift: 1.85,
  /** Ending C: when the recap has been up for this long; it goes quiet `hush` seconds before. */
  recapFrom: 4, recapTo: 8, hush: .8 } as const;
/** Sent to every screen. Seconds count from `tick` (ending C on the recap: from the message). */
export interface ScarePlan {
  tick: number;
  ending: Ending;
  /** The silence in the dark. */
  dark: number;
  hit?: number;
  end: number;
  /** Said quietly in a long silence. */
  name?: Character;
}
const ticks = (s: number) => Math.round(s * HZ) / HZ;
/** On the stairs. `dark`: seconds, SCARE.minDark to maxDark. */
export function planScare(tick: number, ending: Ending, dark: number, name?: Character): ScarePlan {
  dark = ticks(dark);
  if (ending === 'C' || ending === 'D') return { tick, ending, dark, end: dark };
  const hit = ending === 'B' ? dark + SCARE.lift : dark;
  return { tick, ending, dark, hit, end: hit + SCARE.hit + SCARE.black, ...(name && dark > SCARE.nameFrom ? { name } : {}) };
}
/** Over the recap, `after` seconds from now. */
export function planEncore(after: number): ScarePlan {
  return { tick: -1, ending: 'C', dark: 0, hit: ticks(after), end: ticks(after) + SCARE.hit + SCARE.black };
}
/** How far the lift's doors are open (0 to 1) `t` seconds into the scare. */
export function liftDoors(plan: Pick<ScarePlan, 'ending' | 'dark'>, t: number) {
  return plan.ending === 'B' ? smooth((t - plan.dark - SCARE.doorsFrom) / (SCARE.doorsTo - SCARE.doorsFrom)) : 0;
}
