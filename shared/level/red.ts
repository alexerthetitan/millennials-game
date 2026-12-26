// The red door (gameplay v2 §7, M-117). At 16 °C Sebi takes the thermostat behind Andrei's door, which turns red. Behind it
// is not Andrei's room but a copy of Sebi's room, with the thermostat frozen in a block of ice. A hammer lies hidden in
// there; its blows break the ice, and wake what is in the bed (shared/possessed.ts).
//
// The copy is the same geometry as Sebi's room, RED.dx metres east of the flat (apartment.ts: toRed / fromRed), so
// walls, furniture and sight all reuse the real room's data. Points in this file are in red-room coordinates.
import { toRed, type Point } from './apartment.ts';

/** Where the hammer can be. */
export type NookId = 'nightstand' | 'dresser' | 'plant' | 'curtain' | 'bed';
export interface Nook extends Point {
  id: NookId;
  /** Height of the place, for its outline and the glint. */
  y: number;
  /** How close a player must stand to search it. */
  reach: number;
}
export const nooks: readonly Nook[] = ([
  { id: 'nightstand', x: 3.985, z: .97, y: .38, reach: 1 },
  // The dresser's far end: the ice is on the near one.
  { id: 'dresser', x: 1.95, z: 4.45, y: .6, reach: 1 },
  { id: 'plant', x: 1.25, z: 3.97, y: .5, reach: 1 },
  { id: 'curtain', x: 1.1, z: 2.62, y: 1.1, reach: 1 },
  // Under it, from its foot.
  { id: 'bed', x: 2.9, z: 2.5, y: .2, reach: .9 },
] as const).map((nook) => toRed(nook));

/** Where it is this time: never where it was the last time. */
export function hideHammer(last?: NookId, random: () => number = Math.random): NookId {
  const free = nooks.filter((nook) => nook.id !== last);
  return free[Math.floor(random() * free.length)].id;
}

export const redPoints = {
  /** In the hall, in front of the red door. */
  hall: { x: 5.8, z: 6.19 } as Point,
  /** Just inside the red room's door (the copy of Sebi's door). */
  entry: toRed({ x: 4.3, z: 4.33 }),
  /** The thermostat in its ice, on the copy of Sebi's dresser, and where one stands to reach it. */
  ice: toRed({ x: 3.6, z: 4.62 }),
  stand: toRed({ x: 3.6, z: 3.95 }),
  /** The copy of Sebi's door, seen from inside: the way out. */
  exit: toRed({ x: 4.8, z: 4.33 }),
};

/** Where the thermostat is from the flip on. `hidden`: Sebi took it up the stairs (M-051); nobody is told where.
 *  `table`, `air` (M-115a): under his hammer in the kitchen; thrown. */
export type ThermostatPlace = 'wall' | 'sebi' | 'ice' | 'carried' | 'floor' | 'hung' | 'hidden' | 'table' | 'air';
