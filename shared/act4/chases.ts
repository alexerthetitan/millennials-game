// M-166: chase 8, the stairs, as data: he comes up from below, faster than they are, between floors 1 and 2. How deadly: DANGER in
// shared/chases.ts. Where it is and the cameras: stage.ts; the bodies: stairs.ts. A sketch: nothing in a game begins it yet (server/room.ts, `flight`).
import type { ChaseScript } from '../chases.ts';

export type Act4Chase = 'stairs';
export type Act4Word = 'up';

export const STAIRS_CHASE: ChaseScript = { first: 'run', caught: 'taken', caughtIn: { still: 'found' }, parts: {
  run: { do: 'watch', ticks: 8, next: 'choose' },
  choose: { do: 'choose', ticks: 50, ways: [{ word: 'light', to: 'dark' }, { word: 'run', to: 'flight', costs: 1 }], silent: 1, slow: true },
  // The lamp's button on the half-landing, and into the corner beside it: he feels his way up, his hand stops before their face, and he goes on past.
  dark: { do: 'watch', ticks: 34, next: 'still' },
  still: { do: 'hold', ticks: 72, word: 'hold', from: 24, next: 'past' },
  past: { do: 'watch', ticks: 34, next: 'away' },
  found: { do: 'watch', ticks: 38, next: 'away' },
  flight: { do: 'watch', ticks: 23, next: 'trip' },
  // The toe against the landing. Over as soon as it is pressed: what their hands do is the next part.
  trip: { do: 'press', ticks: 1, word: 'up', marks: [[22], [24], [20]], next: 'over', missed: 'down', slow: true },
  over: { do: 'watch', ticks: 36, next: 'away' },
  down: { do: 'press', ticks: 1, word: 'up', marks: [[24], [22], [27]], next: 'flee', slow: true },
  flee: { do: 'watch', ticks: 24, next: 'away' },
  taken: { do: 'watch', ticks: 38, next: 'away' },
} };
/** Ticks into a part until the picture is black: he has them, or he is gone and they are still there in the dark. */
export const BLACK: Readonly<Record<string, number>> = { taken: 12, found: 18, past: 30, flee: 16 };
