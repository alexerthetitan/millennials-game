// M-131: the two chases of act 2 (plan: numbers 4 and 5), as data. How deadly they are: DANGER in shared/chases.ts, with all the others.
// Where everybody is during them and the cameras: stage.ts. When they begin and what they lead to: server/act2.ts.
import { HZ } from '../constants.ts';
import type { ChaseScript } from '../chases.ts';
import { BALCONY_CHASE, type BalconyWord } from '../balcony/chase.ts';

/** `race`: both run for the living room's radiator. `redDoor`: he comes into his room and only looks towards the red door. */
/** `balcony`: M-164, act 3: played by the same rules on the same kind of stage (shared/balcony). */
export type Act2Chase = 'race' | 'redDoor' | 'balcony';
export type Act2Word = 'run' | 'table' | 'light' | 'push' | 'bed' | 'curtain' | 'hold' | 'hush' | BalconyWord;

/** When each may begin: from this many degrees on (before 16), once in a game. */
export const ACT2 = {
  /** Which of them the game plays: one that waits for the animation checker or for Xer is left out here (now: the race). */
  plays: ['redDoor', 'balcony'] as readonly Act2Chase[],
  from: { race: 11, redDoor: 13, balcony: 16 } satisfies Record<Act2Chase, number>,
  /** Who had the last one leaves the next to somebody else, for so long. */
  yieldTicks: 60 * HZ,
  /** Got away: he takes nobody's ear for so long. */
  spareTicks: 15 * HZ,
} as const;

/** Ticks into the part `dark` at which the light goes off. */
export const LIGHT_OFF = 13;
/** Ticks into `valve` and `past` at which the radiator is on, and off. */
export const TURNED = { on: 24, off: 52 } as const;

export const ACT2_CHASES: Record<Act2Chase, ChaseScript> = {
  balcony: BALCONY_CHASE,
  race: { first: 'seen', caught: 'taken', parts: {
    // He is behind them in the inner hall, and both know where to.
    seen: { do: 'watch', ticks: 20, next: 'run' },
    run: { do: 'press', ticks: 46, word: 'run', marks: [[16, 37], [18, 38]], next: 'door' },
    door: { do: 'choose', ticks: 60, // Left and right as they are in the picture.
      ways: [{ word: 'light', to: 'dark' }, { word: 'table', to: 'table' }], silent: 0 },
    // The coffee table into his way: he goes over it, and the radiator is theirs. He gets up and says nothing.
    table: { do: 'press', ticks: 49, word: 'push', marks: [[28], [30]], next: 'falls' },
    falls: { do: 'watch', ticks: 28, next: 'valve' },
    valve: { do: 'watch', ticks: 39, next: 'away' },
    // Beside the switch, flat against the wall: he runs past within reach, and shuts the radiator.
    dark: { do: 'hold', ticks: 80, word: 'hold', from: 20, next: 'past' },
    past: { do: 'watch', ticks: 60, next: 'away' },
    taken: { do: 'watch', ticks: 36, next: 'away' },
  } },
  redDoor: { first: 'steps', caught: 'foundUnder', caughtIn: { underHush: 'foundLow', behind: 'foundBehind', behindHush: 'foundBehind' }, parts: {
    // They are in his room, and he is in the hall outside the door.
    steps: { do: 'watch', ticks: 40, next: 'where' },
    where: { do: 'choose', ticks: 60, ways: [{ word: 'curtain', to: 'slip' }, { word: 'bed', to: 'dive' }], silent: 1 },
    // His shoes, or his face, and nothing happens for five seconds.
    dive: { do: 'watch', ticks: 11, next: 'under' },
    slip: { do: 'watch', ticks: 18, next: 'behind' },
    under: { do: 'hold', ticks: 124, word: 'hold', from: 40, next: 'underHush' },
    underHush: { do: 'press', ticks: 46, word: 'hush', marks: [[22], [26]], next: 'underLeaves', missed: 'underStare' },
    // Missed: he goes on looking, right into their face.
    underStare: { do: 'watch', ticks: 34, next: 'underLeaves' },
    underLeaves: { do: 'watch', ticks: 66, next: 'away' },
    behind: { do: 'hold', ticks: 124, word: 'hold', from: 40, next: 'behindHush' },
    behindHush: { do: 'press', ticks: 46, word: 'hush', marks: [[22], [26]], next: 'behindLeaves', missed: 'behindStare' },
    behindStare: { do: 'watch', ticks: 40, next: 'behindLeaves' },
    behindLeaves: { do: 'watch', ticks: 48, next: 'away' },
    // He comes, looks, and his hand reaches in, or tears the curtain aside.
    foundUnder: { do: 'watch', ticks: 40, next: 'away' },
    // He was down there already: the same shot goes on.
    foundLow: { do: 'watch', ticks: 40, next: 'away' },
    foundBehind: { do: 'watch', ticks: 25, next: 'away' },
  } },
};
