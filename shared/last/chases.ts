// M-197: the finale with the thermostat in hand, as data. `pass`: one throw of it in the hall; the room (server/room.ts) strings them together until
// everybody has had it, and says by `bends` which part it begins with. The kitchen after it is the `fridge` chase (act5/fridge/chase.ts).
// Places in `cast`: 0 has it, 1 and 2 are whom it may be thrown to; from the second throw on 1 is whoever it came from.
import type { ChaseScript, Part } from '../chases.ts';

export type LastChase = 'pass';
export type LastWord = 'friend' | 'catch' | 'dodge' | 'place' | 'holdDoor' | 'hide' | 'quiet' | 'getOut';

/** Ticks of the film: it is in the air, it is there; and what is seen after it. */
const CATCH = 19, AFTER = 15;
const caught = (by: number): Part => ({ do: 'press', by, word: 'catch', ticks: CATCH + AFTER, marks: [[CATCH]], next: 'away', slow: true, film: true });
const thinks = { do: 'choose', ticks: 50, slow: true } as const;
const SLIP: Part = { do: 'press', word: 'dodge', ticks: 46, marks: [[27]], next: 'away', slow: true, film: true }, BACK: Part = { do: 'watch', ticks: 30, next: 'away' };
export const PASS_CHASE: ChaseScript = { first: 'run', caught: 'back', parts: {
  // He is right behind them, two friends ahead: to whom?
  run: { do: 'watch', ticks: 23, next: 'runs' },
  runs: { ...thinks, ways: [{ word: 'friend', name: 1, to: 'left' }, { word: 'friend', name: 2, to: 'right' }], silent: 0 },
  // Two of them: the friend, or past him by themselves.
  duo: { do: 'watch', ticks: 23, next: 'duos' },
  duos: { ...thinks, ways: [{ word: 'dodge', to: 'slip' }, { word: 'friend', name: 1, to: 'right1' }], silent: 1 },
  // Caught at one end of the hall (`2`: at the other one): on to whoever has not had it, or back to whom it came from: he stands between them.
  mid: { do: 'watch', ticks: 11, next: 'mids' }, mids: { ...thinks, ways: [{ word: 'friend', name: 2, to: 'across' }, { word: 'friend', name: 1, to: 'back' }], silent: 0 },
  mid2: { do: 'watch', ticks: 11, next: 'mids2' }, mids2: { ...thinks, ways: [{ word: 'friend', name: 2, to: 'across2' }, { word: 'friend', name: 1, to: 'back2' }], silent: 0 },
  // Caught in the middle: back, or to the one at the kitchen's door.
  end: { do: 'watch', ticks: 11, next: 'ends' }, ends: { ...thinks, ways: [{ word: 'friend', name: 1, to: 'backe' }, { word: 'friend', name: 2, to: 'last' }], silent: 1 },
  end2: { do: 'watch', ticks: 11, next: 'ends2' }, ends2: { ...thinks, ways: [{ word: 'friend', name: 1, to: 'backe2' }, { word: 'friend', name: 2, to: 'last2' }], silent: 1 },
  pair: { do: 'watch', ticks: 11, next: 'pairs' },
  pairs: { ...thinks, ways: [{ word: 'dodge', to: 'slip2' }, { word: 'friend', name: 1, to: 'back1' }], silent: 0 },
  left: caught(1), right: caught(2), right1: caught(1), across: caught(2), across2: caught(2), last: caught(2), last2: caught(2),
  // Under his arm. Too late, and he has them by the shoulders.
  slip: SLIP, slip2: SLIP,
  back: BACK, back1: BACK, back2: BACK, backe: BACK, backe2: BACK,
} };
/** How it ended: whose it is now (a place in the cast), nobody's (it lies there), or his. */
export function passEnds(it: { part: string; marks?: { hit?: boolean }[] }): number | 'floor' | 'sebi' {
  const hit = it.marks?.[0]?.hit !== false;
  if (it.part.startsWith('slip')) return hit ? 0 : 'sebi';
  if (it.part === 'left' || it.part === 'right1') return hit ? 1 : 'floor';
  if (/^(right|across2?|last2?)$/.test(it.part)) return hit ? 2 : 'floor';
  return 'sebi';
}
