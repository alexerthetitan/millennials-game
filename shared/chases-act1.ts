// M-130: the chases of act 1, the comedy: he is angry like a flatmate, and nobody dies. Data only: scripts and danger; where they stand
// and walk is in server/act1.ts, when each one begins too.
import { SITS_ON } from './act1/bill.ts';
import { ARIA, HEEDS, HUSH, LEAVES, SHUTS, STORM } from './act1/bath.ts';
import { GIVES, GRASP, LANDS, PICKS, REACH } from './act1/slipper.ts';
import type { ChaseScript, Danger } from './chases.ts';
import { HZ } from './constants.ts';

export type Act1Chase = 'bill' | 'slipper' | 'bath';
export type Act1Word = 'blanket' | 'sit' | 'left' | 'right' | 'sing' | 'lights' | /** On the button of a press. */ 'cover' | 'back' | 'run' | 'duck' | 'voice';

/** All three alike. `kills` false: caught is a scolding (his ear walk and the lecture, or the sweater), as any catch before 16 °C. Xer has
 *  not decided that yet (2026-12-25): true makes it a death, but act 1 needs a checkpoint of
 *  its own first (server/deaths.ts, `place` in room.chase), or nobody can come back from it. */
const COMIC: Danger = { kills: false, steps: 3, miss: 1, silent: 1, window: 6 };
export const ACT1_DANGER: Record<Act1Chase, Danger> = { bill: { ...COMIC }, slipper: { ...COMIC }, bath: { ...COMIC } };

/** When: the bill not in the first seconds of a round, the other two from this temperature on, until 16 °C. Which step sets off which: shared/rhythm.ts (M-180). */
export const ACT1 = { bill: 45 * HZ, slipper: 4, bath: 7, /** The first knock (M-118) lets the slipper go first until then, °C. */ knock: 12, /** Metres from the door of the kitchen or a bathroom, in the hall. */ near: 2, /** After an ordinary catch. */ breath: 20 * HZ } as const;

/** Until it lies on the floor. */
const LANDED_ON = REACH + LANDS + 1;

export const ACT1_CHASES: Record<Act1Chase, ChaseScript> = {
  // He comes in with the gas bill; the radiator behind them is hot.
  bill: { first: 'comes', caught: 'caught', parts: {
    comes: { do: 'watch', ticks: 40, next: 'pick' },
    pick: { do: 'choose', ticks: 60, ways: [{ word: 'blanket', to: 'cover' }, { word: 'sit', to: 'sit' }], silent: 1 },
    // Up from the floor with it, over the radiator, then pat it straight (when they have it: shared/act1/bill.ts).
    cover: { do: 'press', ticks: 114, word: 'cover', marks: [[48, 86], [52, 90], [46, 82]], next: 'sniffs', lands: 14, slow: true, film: true },
    // Hot: let go and they jump up.
    sit: { do: 'hold', ticks: 90, word: 'hold', from: 10, next: 'sniffs', slow: true, film: true },
    // (On the hot radiator they hold it in until he is out of the room, and only then cry out.)
    sniffs: { do: 'watch', ticks: 67, after: { sit: SITS_ON }, next: 'away' },
    // (Over as he reaches them.)
    caught: { do: 'watch', ticks: 17, next: 'away' },
  } },
  // He picks a slipper up by the door. (Nobody gets round the table in this kitchen: right is a feint, left the plain run for the door.) When
  // his arm comes down and when it flies: shared/act1/slipper.ts; a throw is over before its part is.
  slipper: { first: 'aims', caught: 'caught', parts: {
    aims: { do: 'watch', ticks: PICKS, next: 'pick' },
    pick: { do: 'choose', ticks: 60, ways: [{ word: 'left', to: 'cut', costs: 1 }, { word: 'right', to: 'round' }], silent: 0 },
    // (Long enough to see it hit them, and what they make of it.)
    cut: { do: 'press', ticks: 67, word: 'back', marks: [[24], [27]], next: 'low', slow: true, film: true },
    low: { do: 'press', ticks: 48, word: 'duck', marks: [[20]], next: 'over', lands: LANDED_ON, slow: true, film: true },
    over: { do: 'watch', ticks: 46, next: 'away' },
    round: { do: 'press', ticks: 58, word: 'run', marks: [[18, 40], [21, 42]], next: 'door', /* (The slipper on their head, before the picture cuts.) */ lands: GRASP + GIVES, clears: GRASP + 3, slow: true, film: true },
    door: { do: 'press', ticks: 46, word: 'duck', marks: [[20]], next: 'thud', lands: LANDED_ON, slow: true, film: true },
    thud: { do: 'watch', ticks: 36, next: 'away' },
    // (Over an arm's length before he reaches them: nearer, his face would be in theirs.)
    caught: { do: 'watch', ticks: 8, next: 'away' },
  } },
  // Hot water runs; he comes to the door and wants to know who uses it up.
  bath: { first: 'handle', caught: 'caught', caughtIn: { dark: 'found' }, rescue: { song: 'knocks', dark: 'called' }, parts: {
    handle: { do: 'watch', ticks: 64, next: 'pick' },
    pick: { do: 'choose', ticks: 60, ways: [{ word: 'sing', to: 'song' }, { word: 'lights', to: 'dark' }], silent: 1 },
    // (Not slow: their song is heard, and their mouth is in the picture.) Pretend to be in the shower: on the notes of the recording (ARIA in shared/act1/bath.ts); he joins in.
    song: { do: 'press', ticks: ARIA.ticks, word: 'voice', marks: [ARIA.marks], next: 'goes' },
    // Pretend nobody is there: the water off, the light out (LIGHT), and not a sound.
    // Behind the door, and he comes in (ENTERS). Once he has turned to go (LEAVES) nothing gives them away.
    dark: { do: 'hold', ticks: 184, word: 'hold', from: HUSH, till: LEAVES, next: 'goes', slow: true, film: true },
    found: { do: 'watch', ticks: 44, next: 'away' },
    goes: { do: 'watch', ticks: 56, next: 'away' },
    // M-198: a friend knocks on the front door, from inside: he goes to see who it is.
    knocks: { do: 'press', ticks: 1, word: 'knock', marks: [[24], [28], [22]], next: 'lured', slow: true },
    lured: { do: 'watch', ticks: 74, next: 'away' },
    // The same while he stands in there in the dark: out he goes again, and it ends as if they had held.
    called: { do: 'press', ticks: 1, word: 'knock', marks: [[24], [28], [22]], next: 'fooled', slow: true },
    fooled: { do: 'watch', ticks: HEEDS + SHUTS - LEAVES + 14, next: 'goes' },
    // The door flies open (OPENS in shared/act1/bath.ts).
    caught: { do: 'watch', ticks: STORM + 5, next: 'away' },
  } },
};
