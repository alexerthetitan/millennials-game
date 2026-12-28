// M-131: the two chases of act 2 (plan: numbers 4 and 5), as data. How deadly they are: DANGER in shared/chases.ts, with all the others.
// Where everybody is during them and the cameras: stage.ts. When they begin and what they lead to: server/act2.ts.
import { HZ } from '../constants.ts';
import type { ChaseScript } from '../chases.ts';
import { BALCONY_CHASE, type BalconyWord } from '../balcony/chase.ts';

/** `race`: both run for the living room's radiator. `redDoor`: he comes into his room and only looks towards the red door. */
/** `balcony`: M-164, act 3: played by the same rules on the same kind of stage (shared/balcony). */
export type Act2Chase = 'race' | 'redDoor' | 'balcony';
export type Act2Word = 'turn' | 'kick' | 'run' | 'light' | 'bed' | 'curtain' | 'hold' | 'hush' | BalconyWord;

/** When each may begin: from this many degrees on (before 16), once in a game. */
export const ACT2 = {
  /** Which of them the game plays: one that waits for the animation checker or for Xer is left out here (now: none). */
  plays: ['race', 'redDoor', 'balcony'] as readonly Act2Chase[],
  from: { race: 11, redDoor: 13, balcony: 16 } satisfies Record<Act2Chase, number>,
  /** Who had the last one leaves the next to somebody else, for so long. */
  yieldTicks: 60 * HZ,
  /** Got away: he takes nobody's ear for so long. */
  spareTicks: 15 * HZ,
} as const;

/** Ticks from the press until they set off. */
export const KICKED = 13;

export const ACT2_CHASES: Record<Act2Chase, ChaseScript> = {
  balcony: BALCONY_CHASE,
  race: { first: 'seen', caught: 'taken', caughtIn: { kick: 'grabbed' }, parts: {
    // He sees them in the inner hall, and both know where to; they have the start of him.
    seen: { do: 'watch', ticks: 14, next: 'run' },
    run: { do: 'watch', ticks: 22, next: 'into' },
    into: { do: 'watch', ticks: 20, next: 'turn' },
    // The radiator on, while he comes in at the door. Missed: the hand slips, it takes longer, and he is nearer.
    turn: { do: 'press', ticks: 1, word: 'turn', marks: [[18]], next: 'turned', missed: 'slips', slow: true },
    turned: { do: 'watch', ticks: 12, next: 'round' },
    slips: { do: 'watch', ticks: 14, next: 'round' },
    // Round behind the coffee table; he stops on the other side of it. Neither stands still: he comes at them on one side, they give way.
    round: { do: 'watch', ticks: 22, next: 'across' },
    across: { do: 'watch', ticks: 22, next: 'kick' },
    // He leans over it with both hands out for them. Missed, he has them.
    kick: { do: 'press', ticks: 1, word: 'kick', marks: [[18]], next: 'kicked', costs: 3, slow: true },
    // The table into his legs, he goes over it; they round the other end of it and out. He gets up when they are gone.
    kicked: { do: 'watch', ticks: KICKED, next: 'out' },
    out: { do: 'watch', ticks: 39, next: 'away' },
    grabbed: { do: 'watch', ticks: 26, next: 'away' },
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
