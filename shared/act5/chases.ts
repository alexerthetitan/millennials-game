// M-165: chase 12, "held by the ankle", as data: he throws himself after them in the hall and has them by the right ankle. How deadly:
// DANGER in shared/chases.ts. Where it is and the cameras: stage.ts; the bodies: ankle.ts. Begun in the ending: server/room.ts, `ankleBegins`.
import type { ChaseScript } from '../chases.ts';

export type Act5Chase = 'ankle';
export type Act5Word = 'throw' | 'keep' | 'kick';

export const ANKLE_CHASE: ChaseScript = { first: 'run', caught: 'drag', parts: {
  // They run out of the bathroom, he goes down after them; slow as his hand comes to the ankle, and again as they look up at the choice.
  run: { do: 'watch', ticks: 69, next: 'held', slow: [8, 36] },
  // The thermostat in their hand: away along the floor with it, or keep it. No answer is no mistake: they keep it.
  held: { do: 'choose', ticks: 60, ways: [{ word: 'throw', to: 'throw' }, { word: 'keep', to: 'keep' }], silent: 1 },
  throw: { do: 'watch', ticks: 23, next: 'kick' },
  keep: { do: 'watch', ticks: 23, next: 'kick' },
  // Over as soon as it is pressed: what the heel does is the next part.
  kick: { do: 'press', ticks: 1, word: 'kick', marks: [[26], [30], [24]], next: 'free', slow: true },
  free: { do: 'watch', ticks: 38, next: 'away' },
  // Short: he is up with the foot in his hand and has begun to pull, and that is enough (a moment later the filmed left hand turns over).
  drag: { do: 'watch', ticks: 31, next: 'away' },
} };
