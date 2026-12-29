// M-166: chase 8, the stairs, as data: he comes up from below, faster than they are, between floors 1 and 2. How deadly: DANGER in
// shared/chases.ts. Where it is and the cameras: stage.ts; the bodies: stairs.ts. What begins it: server/room.ts, `flight`.
// (Xer, 2026-12-28: the run alone, without a choice.)
import type { ChaseScript } from '../chases.ts';

export type Act4Chase = 'stairs';
export type Act4Word = 'up' | 'kick';

export const STAIRS_CHASE: ChaseScript = { first: 'run', caught: 'taken', rescue: { down: 'throw' }, parts: {
  run: { do: 'watch', ticks: 32, next: 'flight' },
  flight: { do: 'watch', ticks: 23, next: 'trip' },
  // The toe against the landing. Over as soon as it is pressed: what their hands do is the next part.
  trip: { do: 'press', ticks: 1, word: 'kick', marks: [[22], [24], [20]], next: 'kick', missed: 'down', slow: true },
  // M-193: the sole into his belly; then down the ten steps, and he lies on the half-landing.
  kick: { do: 'watch', ticks: 19, next: 'falls' },
  falls: { do: 'watch', ticks: 36, next: 'away' },
  // Missed is death, after a return too (there one miss more is forgiven): the film has no third press.
  down: { do: 'press', ticks: 1, word: 'up', marks: [[24], [22], [27]], next: 'flee', slow: true, kills: true },
  flee: { do: 'watch', ticks: 24, next: 'away' },
  // M-198: a friend up on the landing throws the slipper at his head, and down the steps he goes.
  throw: { do: 'press', ticks: 1, word: 'throw', marks: [[22], [24], [20]], next: 'thrown', slow: true },
  thrown: { do: 'watch', ticks: 13, next: 'tumbles' },
  tumbles: { do: 'watch', ticks: 36, next: 'away' },
  taken: { do: 'watch', ticks: 38, next: 'away' },
} };
/** Ticks into a part until the picture is black: he has them, or they are away. */
export const BLACK: Readonly<Record<string, number>> = { taken: 12, flee: 13 };
