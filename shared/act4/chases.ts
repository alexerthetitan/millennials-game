// M-166: chase 8, the stairs, as data: he comes up from below, faster than they are, between floors 1 and 2. How deadly: DANGER in
// shared/chases.ts. Where it is and the cameras: stage.ts; the bodies: stairs.ts. A sketch: nothing in a game begins it yet (server/room.ts, `flight`).
import type { ChaseScript } from '../chases.ts';

export type Act4Chase = 'stairs';
export type Act4Word = 'up';

export const STAIRS_CHASE: ChaseScript = { first: 'run', caught: 'taken', parts: {
  run: { do: 'watch', ticks: 16, next: 'choose' },
  choose: { do: 'choose', ticks: 50, ways: [{ word: 'light', to: 'dark' }, { word: 'run', to: 'flight', costs: 1 }], silent: 1, slow: true },
  // Only a place for it so far: the lamp out, and he goes past.
  dark: { do: 'watch', ticks: 30, next: 'away' },
  flight: { do: 'watch', ticks: 23, next: 'trip' },
  // The toe against the landing. Over as soon as it is pressed: what their hands do is the next part.
  trip: { do: 'press', ticks: 1, word: 'up', marks: [[22], [24], [20]], next: 'over', missed: 'down', slow: true },
  over: { do: 'watch', ticks: 36, next: 'away' },
  down: { do: 'press', ticks: 1, word: 'up', marks: [[24], [22], [27]], next: 'flee', slow: true },
  flee: { do: 'watch', ticks: 34, next: 'away' },
  taken: { do: 'watch', ticks: 26, next: 'away' },
} };
/** Ticks after he has them until the picture is black. */
export const BLACK = 11;
