// M-128: chases with choices, like Until Dawn: one full-screen scene on every screen, the chased player chooses and presses, the others
// watch. A chase is data: its parts, one after the other, and what each mistake costs. The rules that play it are in server/chase.ts,
// what lies over the picture in shared/chasebar.ts, the cameras in shared/moment.ts. How to add one: docs/cards/M-128-chases.md.
import { HZ, type Character } from './constants.ts';
import type { RoomId } from './level/apartment.ts';
import { ACT1_CHASES, ACT1_DANGER, type Act1Chase, type Act1Word } from './chases-act1.ts';
import { ACT2_CHASES, type Act2Chase, type Act2Word } from './act2/chases.ts';
import { ACT3_CHASES, type Act3Chase, type Act3Word } from './act3/chases.ts';
import { STAIRS_CHASE, type Act4Chase, type Act4Word } from './act4/chases.ts';
import { RAIL_CHASE, type RailChase, type RailWord } from './rail/chases.ts';
import { ANKLE_CHASE, type Act5Chase, type Act5Word } from './act5/chases.ts';
import { ROACH_CHASE, type RoachChase, type RoachWord } from './roachman/chases.ts';
import { FRIDGE_CHASE, type FridgeWord } from './act5/fridge/chase.ts';
import { PASS_CHASE, type LastChase, type LastWord } from './last/chases.ts';
import { FRIENDS_TURN, type FriendWord } from './friendplace.ts';
import { BURST_CHASE, type BurstChase } from './reddoor/scene.ts';

export type ChaseId = 'struggle' | 'hammer' | Act1Chase | Act2Chase | Act3Chase | Act4Chase | Act5Chase | RoachChase | RailChase | 'fridge' | LastChase | BurstChase;
/** The words on the screen: strings.ro.ts, `chase`. */
export type ChaseWord = 'pull' | 'kick' | 'shove' | 'take' | 'push' | 'hold' | Act1Word | Act2Word | Act3Word | Act4Word | Act5Word | RoachWord | RailWord | FridgeWord | FriendWord | LastWord;

/** How dangerous each one is, all in one place: Xer judges it after a playtest (2026-12-25). Every number may change without touching
 *  anything else. */
export interface Danger {
  /** Caught at the end of it is dead; else it only costs what a catch costs before 16 °C. */
  kills: boolean;
  /** So many steps he is behind; at none left he has them. 1: the first mistake is the last. */
  steps: number;
  /** What brings him closer, in steps: a missed press (or letting go), no answer to a choice. A worse choice says its own (`costs`). */
  miss: number; silent: number;
  /** Ticks a press may be early or late. */
  window: number;
}
export const DANGER: Record<ChaseId, Danger> = {
  // After 16 °C, once Baia 2 is used up: the second miss is death.
  struggle: { kills: true, steps: 2, miss: 1, silent: 1, window: 5 },
  ...ACT1_DANGER,
  // M-115a: under his hammer, every mistake is one blow: a degree, and at 16 °C the round.
  hammer: { kills: false, steps: 1, miss: 1, silent: 1, window: 5 },
  // M-131, act 2, before 16 °C: caught is the ear and a scolding (`kills: true` would make it death, but there is no
  // checkpoint before 16 °C to come back to: M-123's places need one first).
  race: { kills: false, steps: 3, miss: 1, silent: 1, window: 5 },
  redDoor: { kills: false, steps: 3, miss: 1, silent: 1, window: 6 },
  // M-166, after 16 °C: a first miss does not kill here; two, and he has them.
  stairs: { kills: true, steps: 2, miss: 1, silent: 1, window: 5 },
  // M-168, after 16 °C: the first miss has them down on the steps, the second is death.
  rail: { kills: true, steps: 2, miss: 1, silent: 0, window: 5 },
  // M-164, act 3, after 16 °C: they hang outside the window. A missed GRAB is the fall (`kills`); a hold let go is
  // forgiven once. No answer: out of the window, as a choice that costs nothing.
  balcony: { kills: true, steps: 2, miss: 1, silent: 0, window: 6 },
  // M-145, after 16 °C: caught is death, but the first mistake only brings him nearer.
  bookcase: { kills: true, steps: 3, miss: 1, silent: 1, window: 5 },
  // M-165, after 16 °C: the first miss is death: he drags them off. (Saying nothing at the choice costs nothing.)
  ankle: { kills: true, steps: 1, miss: 1, silent: 0, window: 5 },
  // M-167, after 16 °C: the first miss only lets him come nearer, the second is death.
  roachman: { kills: true, steps: 2, miss: 1, silent: 1, window: 5 },
  // M-169, after 16 °C: the first miss only lets it come back upright; the second one is death. (Saying nothing at the choice costs nothing.)
  // M-197: his arm through the door and QUIET under the table are death at once.
  fridge: { kills: true, steps: 2, miss: 1, silent: 0, window: 5 },
  // M-197: a miss is the thermostat on the floor or in his hands, and nobody dies.
  pass: { kills: false, steps: 99, miss: 1, silent: 0, window: 6 },
  // M-160, the turn of act 3: nothing to press, nobody dies.
  burst: { kills: false, steps: 1, miss: 0, silent: 0, window: 5 },
};

/** M-128, the struggle: torn loose, he does not take them up again for so long, nor any of the others (four bots: about five in a round). */
export const STRUGGLE = { spareTicks: 150 * HZ, othersTicks: 120 * HZ,
  /** M-199 (Xer): so often the same player may tear loose in a game; caught once more, they are dead. */
  escapes: 2,
  /** Harder each time for the same player (Xer): the first time, the second, and every one after it. `tighter`: ticks a press may be less far
   *  off; `strict`: misses fewer than DANGER forgives. */
  times: [{ tighter: 0, strict: 0 }, { tighter: 2, strict: 1 }],
} as const;
/** How deadly this one is: DANGER, `eased` after a return (M-123), harder by how often they were taken up before (`times`). */
export function dangerOf(id: ChaseId, { eased = 0, times = 0 }: { eased?: number; times?: number } = {}, danger: Danger = DANGER[id]): Danger {
  const { tighter, strict } = STRUGGLE.times[Math.min(times, STRUGGLE.times.length - 1)];
  return { ...danger, steps: danger.steps + (eased ? 1 : 0) - strict, window: danger.window + eased - tighter };
}

export interface Way { word: ChaseWord; to: string; costs?: number; /** M-197: the name of that one of the cast instead of the word. */ name?: number }
/** `next`, `to`: another part's name, or 'away': they got away and the scene is over. */
export type Part =
  /** Nothing to do. `slow`: slow motion from this tick to that, without a ring (shared/slowmo.ts). */
  | { do: 'watch'; ticks: number; /** Another length for whoever chose this part before (`Stand.chose`). */ after?: Readonly<Record<string, number>>; next: string; slow?: readonly [number, number] }
  /** Two words, left and right. No answer in time: `silent` (0 left, 1 right). */
  | { do: 'choose'; /** M-197: whose it is, by their place in `cast` (none there: the first one's). */ by?: number; ticks: number; ways: readonly [Way, Way]; silent: 0 | 1; /** M-164: slow motion until they have chosen. */ slow?: true }
  /** Presses at `marks` ticks into the part; several lists: the next time round another one, never by chance. */
  | { do: 'press'; /** M-197: whose, one for all of its presses or one each. */ by?: number | readonly number[]; /** Too late or too early is no miss. */ free?: true; ticks: number; word: ChaseWord; marks: readonly (readonly number[])[]; next: string; /** M-130: so many ticks after a missed mark until it has hit them: caught waits for that. */ lands?: number; /** The same after a press on time, where that is sooner over. */ clears?: number; /** Another way on when one was missed. */ missed?: string; /** M-164: a miss is the end at once, whatever else is forgiven. */ kills?: true;
    /** Slow motion while a ring closes (shared/slowmo.ts). */ slow?: true; /** M-130: `ticks`, `marks` and `lands` are the film's: it takes as much longer as the picture is slow. */ film?: true; /** A miss here brings him so many steps nearer, not DANGER's. */ costs?: number }
  /** Hold from `from` to the end and do not let go. `slow`: slow motion as long as they are asked to and do not. `film`: as above. */
  | { do: 'hold'; ticks: number; word: ChaseWord; from: number; /** From this tick on, letting go is no miss any more. */ till?: number; next: string; /** Not held in time: this part instead of going on with it. */ missed?: string; slow?: true; film?: true;
    /** It lasts longer by as much as its picture fell behind while they did not hold: its film is always seen to the end. */ whole?: true };
export interface ChaseScript { first: string; /** The part once he has them; then it is over. */ caught: string; /** Another one, by the part they were caught in. */ caughtIn?: Readonly<Record<string, string>>; /** M-198: by the part they would be caught in: a friend's press first, once in the scene. In time: its `next`, and he is a step behind again; not in time: caught after all. */ rescue?: Readonly<Record<string, string>>; parts: Readonly<Record<string, Part>> }

export const CHASES: Record<ChaseId, ChaseScript> = {
  // He takes them onto his shoulder and walks off (players/shouldered.ts). A few seconds only: it may come several times in a game.
  struggle: { first: 'held', caught: 'taken', parts: {
    // (Over with the last press: what comes after it is always just as long, and over before their run is at a wall.)
    held: { do: 'press', ticks: 1, word: 'kick', marks: [[52, 86, 119], [51, 85, 117], [53, 86, 118]], next: 'loose', slow: true },
    loose: { do: 'watch', ticks: 30, after: { tight: 14 }, next: 'away' },
    taken: { do: 'watch', ticks: 28, after: { tight: 12 }, next: 'away' },
    // M-199: he has had enough of them: up on his shoulder and off, with nothing to press.
    last: { do: 'watch', ticks: 56, next: 'taken' },
  } },
  ...ACT1_CHASES,
  // M-115a: he stands over the thermostat with the hammer up. A hand on it gets the hammer; a push at the right moment has him over the chair,
  // and the thermostat is theirs. The room plays it inside the moment `hammer` (server/hammer.ts).
  hammer: { first: 'choose', caught: 'hand', parts: {
    choose: { do: 'choose', ticks: 70, ways: [{ word: 'shove', to: 'shove' }, { word: 'take', to: 'hand', costs: 1 }], silent: 1 },
    // Over as soon as it is pressed: the push itself is the next part.
    shove: { do: 'press', ticks: 1, word: 'push', marks: [[24], [30], [20]], next: 'fall' },
    fall: { do: 'watch', ticks: 58, next: 'glare' },
    glare: { do: 'watch', ticks: 48, next: 'away' },
    hand: { do: 'watch', ticks: 48, next: 'away' },
  } },
  ...ACT2_CHASES,
  stairs: STAIRS_CHASE,
  rail: RAIL_CHASE,
  ...ACT3_CHASES,
  ankle: ANKLE_CHASE,
  roachman: ROACH_CHASE,
  fridge: FRIDGE_CHASE,
  pass: PASS_CHASE,
  burst: BURST_CHASE,
};

/** So many ticks before a choice under his hammer counts, or is shown: the second tap of a double TAKE chooses nothing. */
const HAMMER_SETTLES = 8;
export const settled = (it: { id: ChaseId; at: number }, tick: number) => it.id !== 'hammer' || tick - it.at >= HAMMER_SETTLES;

export const CHASE = {
  /** The ring appears so long before its press. */
  lead: 16,
  /** What a phone sends may arrive so much later than its picture showed it. (M-190: two of them are the picture's own delay, interpolation.ts.) */
  late: 10,
  /** The same where the ticks are the film's: a miss known any later, and the next ring is on the picture already and cannot move with it. */
  lateFilm: 8,
  /** M-190: a phone that has sent nothing for longer than this is not there. Shorter than it takes a missed press to count. */
  silent: 10,
  /** A choice made: the picture parts ways so long after, when every page knows. */
  cut: 8,
  /** Let go for so long costs a miss, and again. */
  slack: 8,
  /** Their phone is gone: the scene waits so long, then goes on by itself, the safer way. */
  waits: 10 * HZ,
  /** Back again in a hold: so much longer before an open hand counts. */
  back: 1.2 * HZ,
  /** M-123, after a return: a press may be so many ticks further off at most, one for each. */
  eased: 3,
} as const;

/** Where it is played: on the floor of `room`, `side` 1 or -1 the one the camera stands on (`far` metres), for a chase that has no place of its own. */
export interface Stand { x: number; z: number; yaw: number; room: RoomId; side: 1 | -1; far: number; /** Less floor than it would take: the way off is cut short. */ short?: true; /** No room for the camera to go with them: it only turns after them. */ /** Radians the camera stands behind their side: where the room is narrow. */ behind?: number; still?: true; /** M-199: little floor: he stands with them where he lifted them (level/shoulder.ts, `pacing`), and the picture ends sooner (`chose`). */ tight?: true;
  /** M-130: its own camera, `side` and `far` do not count. */ eye?: Eye; /** The part they chose. */ chose?: string }
export interface Frame { x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number }
/** One shot, from tick `since` on. Another `key` is a cut. `to`: it creeps there in `ticks`. `room`: it stands in another one than the scene. */
export interface Eye { key: string; since: number; from: Frame; to?: Frame; ticks?: number; room?: RoomId }
export interface ChaseView {
  kind: 'chase';
  id: ChaseId;
  /** The one who is chased. They choose and press, unless a part is somebody else's (`turnOf`). */
  who: Character;
  since: number;
  /** M-160: everybody who has a part in it, in the order of their places; `who` first. */
  cast?: readonly Character[];
  /** M-198: who came to help, from their button on (shared/friend.ts). */
  friend?: Character;
  part: string;
  /** The tick this part began. */
  at: number;
  /** How many steps closer he has come. */
  closer: number;
  stand?: Stand;
  /** The choice made: 0 left, 1 right. */
  picked?: 0 | 1;
  /** What was chosen in a part before this one: a page that came in the middle knows it too. */
  chose?: 0 | 1;
  /** The presses of this part: at which tick, how it went, and since which tick that is known. */
  marks?: { at: number; hit?: boolean; said?: number; /** Its ring slows the picture down. */ slow?: true; /** On the picture's time only (shared/slowmo.ts): when its ring begins to close. */ from?: number }[];
  /** M-123, after a return: a press may be so many ticks further off than DANGER says. */
  eased?: number;
  /** The struggle: how often he had them on his shoulder before (`STRUGGLE.times`). */
  times?: number;
  held?: true;
  /** A slow part to hold in: from when to when they did not hold (no `to`: they still do not). */
  asks?: { from: number; to?: number }[];
  /** Their phone is gone, it waits. */
  waits?: true;
  end?: { tick: number; won: boolean };
  /** Ticks the picture had fallen behind when this part began: slow motion before it (shared/slowmo.ts). */
  lost?: number;
  /** The presses of the part before this one: where they had got to when it began. */
  before?: ChaseView['marks'];
  /** With `before`: the tick that part began. */
  began?: number;
}
/** From the chased player's page. `at`: the tick their picture showed. */
export interface ChaseAct { part: string; at: number; pick?: 0 | 1; hold?: boolean }

/** M-197: whose turn it is: the one whose button is next. Somebody who is not in it: whoever is chased does it. */
export function turnOf(it: Pick<ChaseView, 'id' | 'who' | 'part' | 'friend' | 'cast' | 'marks'>, part: Part = partOf(it)): Character {
  // (M-198: a friend's own button.)
  if (it.friend && FRIENDS_TURN.has(it.part)) return it.friend;
  if (part.do !== 'choose' && part.do !== 'press' || part.by === undefined) return it.who;
  const { by } = part, open = it.marks?.findIndex((mark) => mark.hit === undefined) ?? -1;
  return it.cast?.[typeof by === 'number' ? by : by[open < 0 ? by.length - 1 : open]] ?? it.who;
}
export const partOf = (it: Pick<ChaseView, 'id' | 'part'>) => CHASES[it.id].parts[it.part];
