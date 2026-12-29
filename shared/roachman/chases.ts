// M-167: chase 9, the tall man made of cockroaches, as data: floor 3, on the way out. How deadly: DANGER in shared/chases.ts. Where it is and
// the cameras: stage.ts; him: man.ts; the player: bodies.ts. Who begins it: `roachBegins` in server/room.ts.
import type { ChaseScript } from '../chases.ts';

export type RoachChase = 'roachman';
export type RoachWord = 'tap';

/** Ticks into `brush` at which the door gives, and into `out` at which it falls shut behind them. */
export const DOOR = { gives: 70, shuts: 17 } as const;
/** What is heard on the server's ticks of a part: their feet as they come down (tools/moves/roachman), the rustle once he has been seen, never before; one low brush as he comes apart. */
export const HEARD: Readonly<Record<string, Readonly<Partial<Record<'footstep' | 'bugRustle' | 'brushOff' | 'dropThud', readonly number[]>>>>> = {
  run: { footstep: [3, 9, 13, 18, 25, 34, 44], bugRustle: [22, 42, 62] }, stands: { bugRustle: [4, 24, 44] },
  light: { footstep: [9, 14, 22, 26, 32, 40, 50], brushOff: [6], bugRustle: [5, 24] }, through: { footstep: [2, 9, 12, 16, 22, 30, 40], brushOff: [17], bugRustle: [16, 33] },
  brush: { bugRustle: [6, 26, 46, 66, 86] }, shone: { brushOff: [6], bugRustle: [5, 20] }, beam: { bugRustle: [4, 24] }, out: { footstep: [5, 13, 19], dropThud: [27], bugRustle: [28] }, taken: { bugRustle: [2, 14, 28, 42, 56], dropThud: [31] },
};
export const ROACH_CHASE: ChaseScript = { first: 'run', caught: 'taken', rescue: { brush: 'beam' }, parts: {
  // To the front door; they come out of the cracks and pile up before it. Slow once he stands there and lifts his head.
  run: { do: 'watch', ticks: 78, next: 'stands', slow: [52, 75] },
  // No answer is one step of his: they run.
  stands: { do: 'choose', ticks: 60, ways: [{ word: 'light', to: 'light' }, { word: 'run', to: 'through' }], silent: 1 },
  light: { do: 'watch', ticks: 52, next: 'brush' },
  through: { do: 'watch', ticks: 44, next: 'brush' },
  // At the door, some still on them, and he stands up again behind.
  brush: { do: 'press', ticks: 88, word: 'tap', marks: [[26, 50, 74], [26, 48, 76], [30, 54, 76]], next: 'out', slow: true },
  out: { do: 'watch', ticks: 54, next: 'away' },
  // M-198: a friend's torch, from behind him: he falls apart once more, and stays so.
  beam: { do: 'press', ticks: 1, word: 'light', marks: [[22], [25], [20]], next: 'shone', slow: true },
  shone: { do: 'watch', ticks: 26, next: 'out' },
  taken: { do: 'watch', ticks: 69, next: 'away' },
} };
