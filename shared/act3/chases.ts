// M-145: act 3's chase (plan: number 6), as data: the bookcase in the gaming room falls on him. How deadly it is: DANGER in
// shared/chases.ts, with all the others. Where the two are and the cameras: stage.ts; the pictures: bookcase.ts, tools/moves/bookcase.
import { HZ } from '../constants.ts';
import type { ChaseScript } from '../chases.ts';

export type Act3Chase = 'bookcase';
/** On top of the words act 2 has. */
export type Act3Word = 'shelf' | 'door';

export const ACT3 = {
  /** He has been in the flat for so long: his way in is over. */
  inTicks: 4 * HZ + 1,
  /** Quiet since the last scare: he is here on a visit, which does not wait for the usual minute. */
  apartTicks: 10 * HZ,
  /** Got away: he takes nobody of them for so long. */
  spareTicks: 15 * HZ,
} as const;

const heave = (n: 1 | 2 | 3, ticks: number, next: string, marks: readonly (readonly number[])[]) => ({
  [`pull${n}`]: { do: 'press', ticks, word: 'pull', marks, next, missed: `slip${n}`, slow: true },
  // Their hand slips off, the case rocks back; he is a step nearer, and they take hold again.
  [`slip${n}`]: { do: 'watch', ticks: 16, next: `pull${n}` },
} as const);

export const ACT3_CHASES: Record<Act3Chase, ChaseScript> = {
  bookcase: { first: 'hall', caught: 'dragged', caughtIn: { gripped: 'hauled', shut: 'torn', door: 'torn', flee: 'grabbed' }, parts: {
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
    door: { do: 'choose', ticks: 52, ways: [{ word: 'run', to: 'flee', costs: 1 }, { word: 'door', to: 'shut' }], silent: 1 },
    shut: { do: 'hold', ticks: 57, word: 'hold', from: 20, next: 'closed' },
    closed: { do: 'watch', ticks: 12, next: 'away' },
    // The bed: he has them out from under it again. Torn loose, there is still the case.
    // (Cut before they are down: their film goes through the edge of the bed.)
    dive: { do: 'watch', ticks: 11, next: 'under' },
    under: { do: 'watch', ticks: 68, next: 'gripped' },
    // (Cut soon after the second press: torn loose there, they have nowhere to go but the case.)
    gripped: { do: 'press', ticks: 58, word: 'pull', marks: [[24, 50], [22, 46]], next: 'loose' },
    loose: { do: 'watch', ticks: 12, next: 'pull1' },
    // On down the hall: he is up again, behind them. (Slow at the rings, at their full pace before, between and after them.)
    flee: { do: 'press', ticks: 48, word: 'run', marks: [[18, 38], [19, 38]], next: 'gone', slow: true },
    gone: { do: 'watch', ticks: 26, next: 'away' },
    // He has them: at the case, in the hall, through the door they could not hold, and by the arm already.
    // (His fingers have shut: cut to the pull itself, with the arm level.)
    dragged: { do: 'watch', ticks: 24, next: 'hauls' },
    hauls: { do: 'watch', ticks: 34, next: 'away' },
    grabbed: { do: 'watch', ticks: 34, next: 'away' },
    torn: { do: 'watch', ticks: 34, next: 'away' },
    hauled: { do: 'watch', ticks: 26, next: 'away' },
  } },
};
