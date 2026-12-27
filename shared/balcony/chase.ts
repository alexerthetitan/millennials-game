// M-164: number 7 of the plan, the balcony, act 3: he has them on Sebi's balcony, and there is no other way than behind the boxes or out of
// the window. Out there they hang by their hands under the sill while he looks out over them. The first mistake is the last (DANGER).
// A SKETCH, for Alex, on the TV: nothing in the game begins it yet (server/act2.ts), and BOXES is only a stub.
import type { ChaseScript } from '../chases.ts';

export type BalconyWord = 'boxes' | 'window' | 'grab';

export const BALCONY_CHASE: ChaseScript = { first: 'runs', caught: 'drops', parts: {
  // From the hall through his room and out onto the balcony, as fast as they run.
  runs: { do: 'watch', ticks: 26, next: 'where' },
  where: { do: 'choose', ticks: 60, ways: [{ word: 'boxes', to: 'boxes' }, { word: 'window', to: 'climb' }], silent: 1, slow: true },
  boxes: { do: 'watch', ticks: 20, next: 'away' },
  climb: { do: 'watch', ticks: 42, next: 'over' },
  // Outside, down over the edge until they hang.
  over: { do: 'watch', ticks: 23, next: 'hang' },
  hang: { do: 'hold', ticks: 62, word: 'hold', from: 26, next: 'slip', slow: true },
  slip: { do: 'press', ticks: 40, word: 'grab', marks: [[26], [28]], next: 'leaves', slow: true },
  leaves: { do: 'watch', ticks: 60, next: 'away' },
  drops: { do: 'watch', ticks: 50, next: 'away' },
} };
