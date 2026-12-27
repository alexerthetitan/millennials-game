// M-169: chase 11, the kitchen and the fridge, as data: he throws himself against the open fridge door they stand behind, they push back until
// the whole fridge goes over. How deadly: DANGER in shared/chases.ts. The fridge's own way: fall.ts; cameras: stage.ts; bodies: bodies.ts.
// A sketch: nothing in a game begins it yet (server/room.ts, `toFridge`).
import type { ChaseScript } from '../../chases.ts';

export type FridgeWord = 'fridge' | 'door';

export const FRIDGE_CHASE: ChaseScript = { first: 'meets', caught: 'under', parts: {
  // They look into the fridge; the door comes at them and they have both hands on it. Slow as they hold it.
  meets: { do: 'watch', ticks: 42, next: 'what', slow: [32, 42] },
  // Push the fridge over, or let go and run for the door: that one opens inwards, so he is a step nearer. (The sketch plays only the first of them.)
  what: { do: 'choose', ticks: 60, ways: [{ word: 'fridge', to: 'push' }, { word: 'door', to: 'push', costs: 1 }], silent: 0 },
  // It rocks; it goes. Over as soon as the second one is known.
  push: { do: 'press', ticks: 1, word: 'push', marks: [[26, 56], [28, 60], [24, 52]], next: 'over', slow: true },
  over: { do: 'watch', ticks: 34, next: 'out' },
  out: { do: 'watch', ticks: 15, next: 'away' },
  // It stands again, their arms give; he comes round the door and has them by the shirt. Black while he holds them.
  under: { do: 'watch', ticks: 70, next: 'away' },
} };
