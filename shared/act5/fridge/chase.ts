// M-169, M-197: the kitchen and the fridge, as data. One of them alone in there: it goes into the fridge, he bangs on the door, and they hold it
// (his arm comes through) or hide under the table (a friend in the doorway: come; out between his legs). Then the friend is there, he throws himself against the
// open fridge door, and both push until the whole fridge goes over. Alone they press both times. How deadly: DANGER in shared/chases.ts. The
// fridge's own way: fall.ts; cameras: stage.ts and shared/last/scene.ts; bodies: bodies.ts, shared/last/bodies.ts. Begun by server/room.ts.
import type { ChaseScript } from '../../chases.ts';

export type FridgeWord = 'fridge' | 'door';

export const FRIDGE_CHASE: ChaseScript = { first: 'place', caught: 'under', caughtIn: { arm: 'choked', table: 'found' }, parts: {
  // Nothing can go wrong with this one.
  place: { do: 'press', word: 'place', free: true, ticks: 37, marks: [[28]], next: 'bangs', film: true },
  bangs: { do: 'watch', ticks: 54, next: 'backs' },
  // Their back against it: it gives.
  backs: { do: 'watch', ticks: 18, next: 'what' },
  what: { do: 'choose', ticks: 56, slow: true, ways: [{ word: 'holdDoor', to: 'arm' }, { word: 'hide', to: 'dives' }], silent: 0 },
  // Twice, or he has them by the neck for good.
  arm: { do: 'press', word: 'tap', ticks: 76, marks: [[38, 58], [39, 60], [37, 59]], next: 'bursts', slow: true, film: true, kills: true },
  // Round the fridge's corner, flat against its side; he goes past them; out, and its door open. (Its end is the fridge film's second SHOVES_AT.)
  bursts: { do: 'watch', ticks: 92, next: 'push' },
  dives: { do: 'watch', ticks: 48, next: 'table' },
  table: { do: 'choose', ticks: 56, slow: true, ways: [{ word: 'quiet', to: 'found', costs: 9 }, { word: 'getOut', to: 'pull' }], silent: 0 },
  // Out between his legs, by themselves, and to the fridge.
  pull: { do: 'watch', ticks: 92, next: 'push' },
  // It rocks; it goes. One each. Over as soon as the second one is known.
  push: { do: 'press', by: [0, 1], ticks: 1, word: 'push', marks: [[44, 76], [46, 79], [42, 75]], next: 'over', slow: true },
  // (As long as they look at it: a moment later the clips turn away to run, and `takes` goes on from here.)
  over: { do: 'watch', ticks: 26, next: 'takes' },
  // The thermostat out of it again; then down the hall.
  takes: { do: 'watch', ticks: 58, next: 'out' },
  out: { do: 'watch', ticks: 10, next: 'away' },
  // It stands again, their arms give; he comes round the door and has them by the shirt. Black while he holds them.
  under: { do: 'watch', ticks: 70, next: 'away' },
  choked: { do: 'watch', ticks: 42, next: 'away' },
  found: { do: 'watch', ticks: 38, next: 'away' },
} };
