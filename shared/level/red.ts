// The red door (gameplay v2 §7). At 16 °C Sebi takes the thermostat behind Andrei's door, which turns red. Behind it
// is not Andrei's room but a copy of Sebi's room, with the thermostat frozen in a block of ice and five things that
// differ from the real room. USE on three of them cracks the ice; USE on anything else makes a noise he hears.
//
// The copy is the same geometry as Sebi's room, RED.dx metres east of the flat (apartment.ts: toRed / fromRed), so
// walls, furniture, hiding and sight all reuse the real room's data. Points in this file are in red-room coordinates.
import { furniture, toRed, type Point } from './apartment.ts';
import { onLayout } from './layout.ts';

export interface Clue extends Point {
  id: string;
  /** One of the five differences (true) or an ordinary object that only makes noise (false). */
  real: boolean;
  /** Height of the object's middle, for the outline and the ping. */
  y: number;
  /** How close a player must stand to use it (the scrolls hang over the bed). */
  reach: number;
}

export const clues: readonly Clue[] = [
  // The three Japanese scrolls show Sebi's face.
  { id: 'scrolls', real: true, x: 2.9, z: .55, y: 1.65, reach: 2.7 },
  // The bonsai on the shelf is dead.
  { id: 'bonsai', real: true, x: 1.18, z: .71, y: 1.93, reach: 1.3 },
  // The TV shows the camera feed of this room.
  { id: 'tv', real: true, x: 2.73, z: 4.62, y: 1.2, reach: 1.4 },
  // LIVE LAUGH LOVE hangs here, and reads LIVE LAUGH LEAVE.
  { id: 'sign', real: true, x: 4.74, z: 2.65, y: 1.95, reach: 1.4 },
  // The clock on the nightstand shows 23:00.
  { id: 'clock', real: true, x: 3.87, z: .65, y: .56, reach: 1.3 },
  { id: 'pagoda', real: false, x: 4.71, z: 1.17, y: 1.73, reach: 1.1 },
  { id: 'frame', real: false, x: 4.76, z: 1.98, y: 1.53, reach: 1.1 },
  { id: 'plant', real: false, x: 1.25, z: 3.97, y: .6, reach: 1.1 },
].map((clue) => toRed(clue));

const bed = furniture.find((piece) => piece.id === 'sebiBed')!;
/** The two hiding spots: under the copy of the bed, and behind the purple curtains by the balcony door. */
export const redSpots = [
  { ...bed, id: 'redBed', box: toRed(bed.box) },
  { id: 'redCurtain', kind: 'wardrobe' as const, box: toRed({ x: .95, z: 2.3, w: .3, d: .65 }), height: 2.3, solid: false,
    hidden: false },
];
// The copy of the bed stands where the real one does (F2 layout editor).
onLayout(() => { Object.assign(redSpots[0].box, toRed(bed.box)); });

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

/** Where the thermostat is from the flip on. */
export type ThermostatPlace = 'wall' | 'sebi' | 'ice' | 'carried' | 'floor' | 'hung';
