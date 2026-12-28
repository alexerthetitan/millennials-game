// M-164: number 7 of the plan, the balcony, act 3: he has them on Sebi's balcony, and there is no other way than behind the boxes or out of
// the window. Out there they hang by their hands under the sill while he looks out over them. The first mistake is the last (DANGER).
// Behind the boxes they crouch while he looks over them: there a first sound only brings him nearer, the second is the end; a missed GRAB is
// death at once (`kills`).
import { HZ } from '../constants.ts';
import type { ChaseScript } from '../chases.ts';

export type BalconyWord = 'boxes' | 'window' | 'grab';

/** When it may begin: from his second visit after 16 °C on (chase 6 has the first), so long after he came in and after the last scare. */
export const ACT3 = { inTicks: 4 * HZ + 1, apartTicks: 10 * HZ, visits: 2 } as const;

export const BALCONY_CHASE: ChaseScript = { first: 'runs', caught: 'drops', caughtIn: { low: 'found' }, parts: {
  // From the hall through his room and out onto the balcony, as fast as they run.
  runs: { do: 'watch', ticks: 26, next: 'where' },
  where: { do: 'choose', ticks: 60, ways: [{ word: 'boxes', to: 'boxes' }, { word: 'window', to: 'climb' }], silent: 1, slow: true },
  // Up onto the low ones; down behind them; and only then he is in the door. He looks at the window first, then over the boxes.
  boxes: { do: 'watch', ticks: 24, next: 'down' },
  down: { do: 'watch', ticks: 20, next: 'low' },
  low: { do: 'hold', ticks: 112, word: 'hold', from: 40, next: 'lowLeaves', slow: true },
  lowLeaves: { do: 'watch', ticks: 44, next: 'away' },
  // He bends over them, right above their head.
  found: { do: 'watch', ticks: 34, next: 'away' },
  climb: { do: 'watch', ticks: 42, next: 'over' },
  // Outside, down over the edge until they hang.
  over: { do: 'watch', ticks: 20, next: 'hang' },
  hang: { do: 'hold', ticks: 62, word: 'hold', from: 26, next: 'slip', slow: true },
  slip: { do: 'press', ticks: 40, word: 'grab', marks: [[26], [28]], next: 'leaves', slow: true, kills: true },
  leaves: { do: 'watch', ticks: 60, next: 'away' },
  drops: { do: 'watch', ticks: 50, next: 'away' },
} };
