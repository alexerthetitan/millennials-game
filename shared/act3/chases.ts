// M-145: act 3's chase (plan: number 6), as data: the bookcase in the gaming room falls on him. How deadly it is: DANGER in
// shared/chases.ts, with all the others. Where the two are and the cameras: stage.ts; the pictures: bookcase.ts, tools/moves/bookcase.
import { HZ } from '../constants.ts';
import type { ChaseScript } from '../chases.ts';

export type Act3Chase = 'bookcase';
/** On top of the words act 2 has. */
export type Act3Word = 'shelf' | 'door';

export const ACT3 = {
  /** Got away: he takes nobody of them for so long. */
  spareTicks: 15 * HZ,
} as const;

/** Ticks until the leaf is shut behind them and he is at it: the film of the door goes on over both parts. */
export const SLAM = 16;
/** The picture cuts to the lift so many ticks after he has bent down to them: only there is it plainly a lift. */
export const LATE = 15;
/** The door torn open: seconds that takes, where the film goes on then (ajar), and where it is when the hold is over; and the ticks from the tear to that. */
export const TEAR = .2, AJAR = 1.62, HELD = 2.85, AGAIN = Math.round((TEAR + HELD - AJAR) * 20);

const heave = (n: 1 | 2 | 3, ticks: number, next: string, marks: readonly (readonly number[])[]) => ({
  [`pull${n}`]: { do: 'press', ticks, word: 'pull', marks, next, missed: `slip${n}`, slow: true },
  // Their hand slips off, the case rocks back; he is a step nearer, and they take hold again.
  [`slip${n}`]: { do: 'watch', ticks: 16, next: `pull${n}` },
} as const);

export const ACT3_CHASES: Record<Act3Chase, ChaseScript> = {
  bookcase: { first: 'opens', caught: 'lifted', caughtIn: { held: 'carried', shut: 'burst', again: 'burst', door: 'borne', stands: 'borne', flee: 'borne' }, parts: {
    // M-182, floor 1: the handle is on, the bathroom's door opens, and he stands behind it.
    opens: { do: 'watch', ticks: 28, next: 'hall' },
    // He is there already. They look round and run, and he runs after them.
    hall: { do: 'watch', ticks: 48, next: 'in' },
    // One door, and he is in it.
    in: { do: 'watch', ticks: 23, next: 'where' },
    where: { do: 'choose', ticks: 60, // Left and right as they are in the picture.
      ways: [{ word: 'shelf', to: 'pull1' }, { word: 'bed', to: 'dive', costs: 1 }], silent: 0 },
    // Three heaves at the case; a missed one is done again. While the ring closes the film is slow (slowmo.ts): the ring is where its own pull is.
    ...heave(1, 32, 'pull2', [[24], [25]]), ...heave(2, 28, 'pull3', [[21], [20]]), ...heave(3, 37, 'falls', [[22], [21]]),
    falls: { do: 'watch', ticks: 40, next: 'out' },
    out: { do: 'watch', ticks: 17, next: 'door' },
    door: { do: 'choose', ticks: 52, ways: [{ word: 'run', to: 'flee', costs: 1 }, { word: 'door', to: 'slam' }], silent: 1 },
    // (Slow while they are asked to hold and do not.)
    // The leaf falls shut at their own speed; from then on he pulls at it, and slowly as long as they do not hold.
    slam: { do: 'watch', ticks: SLAM, next: 'shut' },
    shut: { do: 'hold', ticks: 57 - SLAM, word: 'hold', from: 14, next: 'closed', missed: 'again', slow: true, whole: true },
    // Not held: he tears it open, and they pull it shut once more. The film goes on from there (AJAR, bookcase.ts).
    again: { do: 'hold', ticks: AGAIN, word: 'hold', from: 14, next: 'closed', missed: 'again', slow: true, whole: true },
    closed: { do: 'watch', ticks: 12, next: 'away' },
    // The bed: he has them out from under it again. Torn loose, they are off to the door at once: the case stays where it is.
    // (Cut before they are down: their film goes through the edge of the bed.)
    dive: { do: 'watch', ticks: 11, next: 'under' },
    under: { do: 'watch', ticks: 68, next: 'held' },
    // M-128's struggle: he takes them onto his shoulder and walks for the door with them. (Two kicks do here what takes three elsewhere: the room is
    // short.)
    held: { do: 'press', ticks: 1, word: 'kick', marks: [[52, 86], [51, 85]], next: 'loose', slow: true },
    loose: { do: 'watch', ticks: 26, next: 'free' },
    // `out` and `door` again, with him on his feet in the room and nothing fallen.
    free: { do: 'watch', ticks: 17, next: 'stands' },
    stands: { do: 'choose', ticks: 52, ways: [{ word: 'run', to: 'flee', costs: 1 }, { word: 'door', to: 'slam' }], silent: 1 },
    carried: { do: 'watch', ticks: 18, next: 'away' },
    // On down the hall: he is up again, behind them. (Slow at the rings, at their full pace before, between and after them.)
    flee: { do: 'press', ticks: 48, word: 'run', marks: [[18, 38], [19, 38]], next: 'gone', slow: true },
    gone: { do: 'watch', ticks: 26, next: 'away' },
    // He has them: onto his shoulder and off, in the room and in the hall. (Cut before he is at the door: nobody on a shoulder fits through it.)
    lifted: { do: 'watch', ticks: 64 - LATE, next: 'away' },
    // The door is lost: he tears it wide open, and them with it.
    burst: { do: 'watch', ticks: 12, next: 'borne' },
    borne: { do: 'watch', ticks: 72 - LATE, next: 'away' },
  } },
};
