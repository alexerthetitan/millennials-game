// M-167: chase 9, the tall man made of cockroaches, as data: floor 3, on the way out. How deadly: DANGER in shared/chases.ts. Where it is and
// the cameras: stage.ts; him: man.ts; the player: bodies.ts. Who begins it: `roachBegins` in server/room.ts.
import type { ChaseScript } from '../chases.ts';

export type RoachChase = 'roachman';
export type RoachWord = 'tap';

/** Ticks into `brush` at which the door gives, and into `out` at which it falls shut behind them. */
export const DOOR = { gives: 70, shuts: 11 } as const;
/** What is heard on the server's ticks of a part: their feet as they come down (tools/moves/roachman), the rustle once he has been seen, never before; one low brush as he comes apart. */
export const HEARD: Readonly<Record<string, Readonly<Partial<Record<'footstep' | 'bugRustle' | 'brushOff' | 'dropThud', readonly number[]>>>>> = {
  run: { footstep: [3, 9, 13, 18, 25, 34, 44], bugRustle: [22, 42, 62] }, stands: { bugRustle: [4, 24, 44] },
  light: { footstep: [14, 16, 19, 26, 32, 41], brushOff: [6], bugRustle: [5, 24] }, through: { footstep: [8, 11, 18, 27], brushOff: [12], bugRustle: [11, 28] },
  brush: { bugRustle: [6, 26, 46, 66, 86] }, out: { footstep: [5, 10, 16, 21], dropThud: [27], bugRustle: [28] }, taken: { bugRustle: [4, 18, 32, 46], dropThud: [18] },
};
export const ROACH_CHASE: ChaseScript = { first: 'run', caught: 'taken', parts: {
  // To the front door; they come out of the cracks and pile up before it. Slow once he stands there and lifts his head.
  run: { do: 'watch', ticks: 78, next: 'stands', slow: [52, 75] },
  // No answer is one step of his: they run.
  stands: { do: 'choose', ticks: 60, ways: [{ word: 'light', to: 'light' }, { word: 'run', to: 'through' }], silent: 1 },
  light: { do: 'watch', ticks: 43, next: 'brush' },
  through: { do: 'watch', ticks: 43, next: 'brush' },
  // At the door, some still on them, and he stands up again behind.
  brush: { do: 'press', ticks: 88, word: 'tap', marks: [[26, 50, 74], [26, 48, 76], [30, 54, 76]], next: 'out', slow: true },
  out: { do: 'watch', ticks: 54, next: 'away' },
  taken: { do: 'watch', ticks: 56, next: 'away' },
} };
