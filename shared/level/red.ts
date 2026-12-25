// The red door (gameplay v2 §7). At 16 °C Sebi takes the thermostat behind Andrei's door, which turns red. Behind it
// is not Andrei's room but a copy of Sebi's room, with the thermostat frozen in a block of ice and five things that
// differ from the real room (M-043: another five every round). USE on three of them cracks the ice; USE on anything else
// makes a noise he hears.
//
// The copy is the same geometry as Sebi's room, RED.dx metres east of the flat (apartment.ts: toRed / fromRed), so
// walls, furniture, hiding and sight all reuse the real room's data. Points in this file are in red-room coordinates.
import { furniture, toRed, type Point } from './apartment.ts';
import { onLayout } from './layout.ts';

export interface Clue extends Point {
  id: string;
  /** Height of the object's middle, for the outline and the ping. */
  y: number;
  /** How close a player must stand to use it (the scrolls hang over the bed). */
  reach: number;
}

/** M-043: the ten objects that can be wrong. Each round draws RED_DRAW.wrong of them (`drawn` in RedState); the others
 *  look exactly like the real room's and only make noise. The comment says what is wrong with each. */
export const clues: readonly Clue[] = [
  // The three Japanese scrolls show Sebi's face.
  { id: 'scrolls', x: 2.9, z: .55, y: 1.65, reach: 2.7 },
  // The bonsai on the shelf is dead.
  { id: 'bonsai', x: 1.18, z: .71, y: 1.93, reach: 1.3 },
  // The TV shows the camera feed of this room.
  { id: 'tv', x: 2.73, z: 4.62, y: 1.2, reach: 1.4 },
  // LIVE LAUGH LOVE reads LIVE LAUGH LEAVE.
  { id: 'sign', x: 4.74, z: 2.65, y: 1.95, reach: 1.4 },
  // The clock on the nightstand shows 23:00.
  { id: 'clock', x: 3.87, z: .65, y: .56, reach: 1.3 },
  // The pagoda on the upper wall shelf stands on its tip.
  { id: 'pagoda', x: 4.71, z: 1.17, y: 1.73, reach: 1.1 },
  // The picture frame on the lower wall shelf holds a photo with the faces scratched out.
  { id: 'frame', x: 4.76, z: 1.98, y: 1.53, reach: 1.1 },
  // The big plant is black and dead.
  { id: 'plant', x: 1.25, z: 3.97, y: .6, reach: 1.1 },
  // Somebody lies under the blanket. Used from the foot of the bed, on its door side: everywhere else around the bed
  // the button stays HIDE.
  { id: 'blanket', x: 3.3, z: 2.25, y: .66, reach: 1 },
  // Hand prints on the inside of the balcony window, seen through the balcony doorway.
  { id: 'window', x: .1, z: 1.9, y: 1.55, reach: 1.5 },
].map((clue) => toRed(clue));

/** How many of the ten are wrong in a round, and how many of those may be the same as in the round before. */
export const RED_DRAW = { wrong: 5, repeats: 3 } as const;

/** A round's wrong objects, in the pool's order. `last`: the draw of the round before. */
export function drawClues(last: readonly string[] = [], random: () => number = Math.random): string[] {
  const pool = clues.map((clue) => clue.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [pool[i], pool[k]] = [pool[k], pool[i]];
  }
  let repeats = 0;
  const picked = new Set<string>();
  for (const id of pool) {
    if (picked.size === RED_DRAW.wrong) break;
    if (last.includes(id) && ++repeats > RED_DRAW.repeats) continue;
    picked.add(id);
  }
  return clues.filter((clue) => picked.has(clue.id)).map((clue) => clue.id);
}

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

/** Where the thermostat is from the flip on. `hidden`: Sebi took it up the stairs (M-051); nobody is told where.
 *  `table`, `air` (M-115a): under his hammer in the kitchen; thrown. */
export type ThermostatPlace = 'wall' | 'sebi' | 'ice' | 'carried' | 'floor' | 'hung' | 'hidden' | 'table' | 'air';
