// M-165: chase 12, "held by the ankle", as data: he throws himself after them in the entrance hall and has them by the right ankle. How deadly:
// DANGER in shared/chases.ts. Where it is and the cameras: stage.ts; the bodies: ankle.ts. A sketch: nothing in a game begins it yet (server/room.ts, `ankle`).
import type { ChaseScript } from '../chases.ts';

export type Act5Chase = 'ankle';
export type Act5Word = 'throw' | 'keep' | 'kick';

export const ANKLE_CHASE: ChaseScript = { first: 'run', caught: 'drag', parts: {
  // They run for the front door, he goes down after them; slow as his hand comes to the ankle, and again as they look up at the choice.
  run: { do: 'watch', ticks: 76, next: 'held', slow: [15, 43] },
  // The thermostat in their hand: to the door with it, or keep it. No answer is no mistake: they keep it.
  held: { do: 'choose', ticks: 60, ways: [{ word: 'throw', to: 'throw' }, { word: 'keep', to: 'keep' }], silent: 1 },
  throw: { do: 'watch', ticks: 23, next: 'kick' },
  keep: { do: 'watch', ticks: 23, next: 'kick' },
  // Over as soon as it is pressed: what the heel does is the next part.
  kick: { do: 'press', ticks: 1, word: 'kick', marks: [[26], [30], [24]], next: 'free', slow: true },
  free: { do: 'watch', ticks: 35, next: 'away' },
  drag: { do: 'watch', ticks: 74, next: 'away' },
} };
