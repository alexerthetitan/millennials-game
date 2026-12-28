// M-128: chases with choices, like Until Dawn: one full-screen scene on every screen, the chased player chooses and presses, the others
// watch. A chase is data: its parts, one after the other, and what each mistake costs. The rules that play it are in server/chase.ts,
// what lies over the picture in shared/chasebar.ts, the cameras in shared/moment.ts. How to add one: docs/cards/M-128-chases.md.
import { HZ, type Character } from './constants.ts';
import type { RoomId } from './level/apartment.ts';
import { ACT1_CHASES, ACT1_DANGER, type Act1Chase, type Act1Word } from './chases-act1.ts';
import { ACT2_CHASES, type Act2Chase, type Act2Word } from './act2/chases.ts';

export type ChaseId = 'struggle' | 'hammer' | Act1Chase | Act2Chase;
/** The words on the screen: strings.ro.ts, `chase`. */
export type ChaseWord = 'pull' | 'shove' | 'take' | 'push' | 'hold' | Act1Word | Act2Word;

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
};

/** M-128, the struggle: torn loose, he takes nobody of them for so long. */
export const STRUGGLE = { spareTicks: 20 * HZ } as const;

export interface Way { word: ChaseWord; to: string; costs?: number }
/** `next`, `to`: another part's name, or 'away': they got away and the scene is over. */
export type Part =
  /** Nothing to do. `slow`: slow motion from this tick to that, without a ring (shared/slowmo.ts). */
  | { do: 'watch'; ticks: number; /** Another length for whoever chose this part before (`Stand.chose`). */ after?: Readonly<Record<string, number>>; next: string; slow?: readonly [number, number] }
  /** Two words, left and right. No answer in time: `silent` (0 left, 1 right). */
  | { do: 'choose'; ticks: number; ways: readonly [Way, Way]; silent: 0 | 1 }
  /** Presses at `marks` ticks into the part; several lists: the next time round another one, never by chance. */
  | { do: 'press'; ticks: number; word: ChaseWord; marks: readonly (readonly number[])[]; next: string; /** M-130: so many ticks after a missed mark until it has hit them: caught waits for that. */ lands?: number; /** The same after a press on time, where that is sooner over. */ clears?: number; /** Another way on when one was missed. */ missed?: string;
    /** Slow motion while a ring closes (shared/slowmo.ts). */ slow?: true; /** M-130: `ticks`, `marks` and `lands` are the film's: it takes as much longer as the picture is slow. */ film?: true }
  /** Hold from `from` to the end and do not let go. `slow`: slow motion as long as they are asked to and do not. `film`: as above. */
  | { do: 'hold'; ticks: number; word: ChaseWord; from: number; /** From this tick on, letting go is no miss any more. */ till?: number; next: string; slow?: true; film?: true };
export interface ChaseScript { first: string; /** The part once he has them; then it is over. */ caught: string; /** Another one, by the part they were caught in. */ caughtIn?: Readonly<Record<string, string>>; parts: Readonly<Record<string, Part>> }

export const CHASES: Record<ChaseId, ChaseScript> = {
  // He has them by the arm. A few seconds only: it may come several times in a game.
  struggle: { first: 'held', caught: 'taken', parts: {
    held: { do: 'press', ticks: 82, word: 'pull', marks: [[26, 50, 74], [26, 48, 76], [30, 54, 76]], next: 'loose', slow: true },
    loose: { do: 'watch', ticks: 26, next: 'away' },
    taken: { do: 'watch', ticks: 34, next: 'away' },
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
};

export const CHASE = {
  /** The ring appears so long before its press. */
  lead: 16,
  /** What a phone sends may arrive so much later than its picture showed it. */
  late: 8,
  /** A choice made: the picture parts ways so long after, when every page knows. */
  cut: 8,
  /** Let go for so long costs a miss, and again. */
  slack: 8,
  /** Their phone is gone: the scene waits so long, then goes on by itself, the safer way. */
  waits: 10 * HZ,
  /** M-123, after a return: a press may be so many ticks further off at most, one for each. */
  eased: 3,
} as const;

/** Where it is played: on the floor of `room`, `side` 1 or -1 the one the camera stands on (`far` metres), for a chase that has no place of its own. */
export interface Stand { x: number; z: number; yaw: number; room: RoomId; side: 1 | -1; far: number; /** Less floor than it would take: the way off is cut short. */ short?: true; /** No room for the camera to go with them: it only turns after them. */ still?: true;
  /** M-130: its own camera, `side` and `far` do not count. */ eye?: Eye; /** The part they chose. */ chose?: string }
export interface Frame { x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number }
/** One shot, from tick `since` on. Another `key` is a cut. `to`: it creeps there in `ticks`. `room`: it stands in another one than the scene. */
export interface Eye { key: string; since: number; from: Frame; to?: Frame; ticks?: number; room?: RoomId }
export interface ChaseView {
  kind: 'chase';
  id: ChaseId;
  /** The one who is chased: only they choose and press. */
  who: Character;
  since: number;
  part: string;
  /** The tick this part began. */
  at: number;
  /** How many steps closer he has come. */
  closer: number;
  stand?: Stand;
  /** The choice made: 0 left, 1 right. */
  picked?: 0 | 1;
  /** The presses of this part: at which tick, how it went, and since which tick that is known. */
  marks?: { at: number; hit?: boolean; said?: number; /** Its ring slows the picture down. */ slow?: true }[];
  /** M-123, after a return: a press may be so many ticks further off than DANGER says. */
  eased?: number;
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
}
/** From the chased player's page. `at`: the tick their picture showed. */
export interface ChaseAct { part: string; at: number; pick?: 0 | 1; hold?: boolean }

export const partOf = (it: Pick<ChaseView, 'id' | 'part'>) => CHASES[it.id].parts[it.part];
