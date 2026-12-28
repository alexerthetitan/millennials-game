// M-168: chase 10, "the trip on the stairs" (Xer's own idea), as data: on the way down from 23, on the last flight before home, Sebi comes up the flight
// below, his face to the camera, and puts his right arm through the bars in front of their shins. How deadly: DANGER in shared/chases.ts. Where it is and
// the cameras: stage.ts; the bodies: bodies.ts. What begins it: server/room.ts, `railBegins`.
import type { ChaseScript } from '../chases.ts';

export type RailChase = 'rail';
export type RailWord = 'kick';

export const RAIL_CHASE: ChaseScript = { first: 'run', caught: 'taken', parts: {
  // They run down two flights: nothing says that he is there.
  run: { do: 'watch', ticks: 60, next: 'trip' },
  // The shin is on his arm, and it slows down as they stumble. One press; the way over the railing is what they get for it.
  trip: { do: 'press', ticks: 1, word: 'kick', marks: [[28], [30], [27]], next: 'kick', missed: 'fall', slow: true },
  kick: { do: 'watch', ticks: 19, next: 'vault' },
  // (The last half second of these two is black: they run on down past home, and the landing is where they are next.)
  vault: { do: 'watch', ticks: 50, next: 'away' },
  // The first miss does not kill; the second does, after a return too (the film has no third press): down on the steps, his head still at the bars, and one more try.
  fall: { do: 'press', ticks: 1, word: 'kick', marks: [[42], [45], [40]], next: 'stomp', slow: true, kills: true },
  stomp: { do: 'watch', ticks: 24, next: 'up' },
  // From the landing they are past the railing's end already: up, round it, and over his feet.
  up: { do: 'watch', ticks: 84, next: 'away' },
  taken: { do: 'watch', ticks: 68, next: 'away' },
} };
