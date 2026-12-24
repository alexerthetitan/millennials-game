// M-085: who hears whom speak. In the same room clearly, next door muffled, further away not at all.
import { DOOR_ROOMS, inRed, onStairs, roomAt, rooms, type Point, type RoomId } from './apartment.ts';

/** A room, or one of the two places that borrow one's name (roomAt() calls both Andrei's room). */
export type Place = RoomId | 'red' | 'landing';
export const placeAt = (at: Point): Place => inRed(at) ? 'red' : onStairs(at) ? 'landing' : roomAt(at);

/** Two rooms with a wall between them: closer than this, along more than half a metre. */
const WALL = .5;
const beside = new Set<string>();
const both = (a: string, b: string) => { beside.add(a + '|' + b).add(b + '|' + a); };
for (const a of rooms) for (const b of rooms) if (a !== b) for (const p of a.areas) for (const q of b.areas) {
  const x = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), z = Math.min(p.z + p.d, q.z + q.d) - Math.max(p.z, q.z);
  if (x > .5 && z > -WALL || z > .5 && x > -WALL) both(a.id, b.id);
}
for (const [a, b] of DOOR_ROOMS.values()) both(a, b);
// The red door and the front door both open onto the hall.
both('red', 'hall');
both('landing', 'hall');

export type Heard = 'clear' | 'muffled' | undefined;
export const earshot = (a: Point, b: Point): Heard => {
  const from = placeAt(a), to = placeAt(b);
  // Behind the red door is another flat: his room there, not Andrei's.
  return from === to ? 'clear' : beside.has(from + '|' + to) ? 'muffled' : undefined;
};
export const nextTo = (a: Place, b: Place) => a === b || beside.has(a + '|' + b);
