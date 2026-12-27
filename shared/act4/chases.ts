// M-168: chase 10, "the hand through the banister", as data: on the way down from 23, on the last flight before home, his hand comes out between the
// bars and has them by the left leg. How deadly: DANGER in shared/chases.ts. Where it is and the cameras: stage.ts; the bodies: rail.ts. A sketch:
// nothing in a game begins it yet (server/room.ts, `rail`).
import type { ChaseScript } from '../chases.ts';

export type Act4Chase = 'rail';
export type Act4Word = 'jump';

export const RAIL_CHASE: ChaseScript = { first: 'run', caught: 'taken', parts: {
  // They run down two flights. Slow once the hand has closed: nothing says before that it is there, the slow motion neither.
  run: { do: 'watch', ticks: 94, next: 'held', slow: [52, 84] },
  // Over the last steps, or the foot out of his hand. No answer costs nothing: they pull.
  held: { do: 'choose', ticks: 60, ways: [{ word: 'jump', to: 'jump' }, { word: 'pull', to: 'pull' }], silent: 1 },
  jump: { do: 'press', ticks: 1, word: 'jump', marks: [[26], [30], [24]], next: 'leap', missed: 'down', slow: true },
  pull: { do: 'press', ticks: 1, word: 'pull', marks: [[26], [30], [24]], next: 'leap', missed: 'down', slow: true },
  leap: { do: 'watch', ticks: 26, next: 'away' },
  // The first miss does not kill: down on the steps, and one more try.
  down: { do: 'press', ticks: 1, word: 'pull', marks: [[44], [48], [42]], next: 'leap', slow: true },
  taken: { do: 'watch', ticks: 54, next: 'away' },
} };
