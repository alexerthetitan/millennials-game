// M-169, M-197: the kitchen and the fridge, as data. One of them alone in there: it goes into the fridge, he bangs on the door, and they hold it
// (his arm comes through) or hide under the table (a friend's hand, out between his legs). Then the friend is there, he throws himself against the
// open fridge door, and both push until the whole fridge goes over. Alone they press both times. How deadly: DANGER in shared/chases.ts. The
// fridge's own way: fall.ts; cameras: stage.ts and shared/last/scene.ts; bodies: bodies.ts, shared/last/bodies.ts. Begun by server/room.ts.
import type { ChaseScript } from '../../chases.ts';

export type FridgeWord = 'fridge' | 'door';

export const FRIDGE_CHASE: ChaseScript = { first: 'place', caught: 'under', caughtIn: { arm: 'choked', table: 'found' }, parts: {
  // Nothing can go wrong with this one.
  place: { do: 'press', word: 'place', free: true, ticks: 40, marks: [[24]], next: 'bangs', film: true },
  bangs: { do: 'watch', ticks: 80, next: 'backs' },
  // Their back against it: it gives.
  backs: { do: 'watch', ticks: 26, next: 'what' },
  what: { do: 'choose', ticks: 66, slow: true, ways: [{ word: 'holdDoor', to: 'arm' }, { word: 'hide', to: 'dives' }], silent: 0 },
  // Twice, or he has them by the neck for good.
  arm: { do: 'press', word: 'tap', ticks: 112, marks: [[56, 86], [58, 90], [54, 88]], next: 'bursts', slow: true, film: true, kills: true },
  bursts: { do: 'watch', ticks: 58, next: 'push' },
  dives: { do: 'watch', ticks: 72, next: 'table' },
  table: { do: 'choose', ticks: 70, slow: true, ways: [{ word: 'quiet', to: 'found', costs: 9 }, { word: 'getOut', to: 'pull' }], silent: 0 },
  pull: { do: 'watch', ticks: 74, next: 'push' },
  // It rocks; it goes. One each. Over as soon as the second one is known.
  push: { do: 'press', by: [0, 1], ticks: 1, word: 'push', marks: [[50, 82], [52, 86], [48, 78]], next: 'over', slow: true },
  over: { do: 'watch', ticks: 38, next: 'out' },
  out: { do: 'watch', ticks: 13, next: 'away' },
  // It stands again, their arms give; he comes round the door and has them by the shirt. Black while he holds them.
  under: { do: 'watch', ticks: 70, next: 'away' },
  choked: { do: 'watch', ticks: 60, next: 'away' },
  found: { do: 'watch', ticks: 54, next: 'away' },
} };
