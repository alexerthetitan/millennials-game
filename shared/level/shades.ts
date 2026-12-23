// M-033 B: where the black silhouette may stand, placed by hand on Xer's layout: in the background, against a wall or in a doorway,
// never before an item, a radiator or a hiding place (tests/m033-shades.test.ts measures that). Andrei's room has none: in act 3 its
// door is the red one. Who sees it and when: server/shades.ts; how it looks and goes: client/shades.ts, host/shades.ts.
import { BALCONY, windows, type Point, type RoomId } from './apartment.ts';
import { facing, MIRRORS } from './mirrors.ts';
import { clearLine } from './plush.ts';

export interface ShadeSpot extends Point {
  id: string;
  room: RoomId;
  /** It does not stand: it slides from here to there, out of sight at both ends. */
  to?: Point;
  /** Behind this frosted door, while it is shut. */
  door?: string;
  /** In this door's opening: only while it is open. */
  within?: string;
  /** Outside the room's window. */
  window?: true;
  /** Behind you, in the room's mirror: where exactly depends on where you stand. */
  mirror?: true;
  /** The room's camera has it well in its picture, before something lighter than itself: most of the dark rooms are black there. */
  tv?: true;
}
const glass = (room: RoomId): ShadeSpot => { const { x, z } = MIRRORS.find((m) => m.room === room)!; return { id: room + '-mirror', room, x, z, mirror: true }; };
export const SHADE_SPOTS: readonly ShadeSpot[] = [
  { id: 'hall-west', room: 'hall', x: 6.3, z: 8.2 },
  { id: 'hall-east', room: 'hall', x: 8.15, z: 9.9 },
  { id: 'hall-nook', room: 'hall', x: 5.75, z: 4.1 },
  { id: 'hall-cross', room: 'hall', x: 7.0, z: 5.5, to: { x: 5.05, z: 4.35 } },
  glass('hall'),
  { id: 'living-door', room: 'living', x: 7.95, z: 4.25 },
  { id: 'living-desk', room: 'living', x: 7.65, z: 1.15, tv: true },
  { id: 'living-window', room: 'living', x: 11.95, z: 1.88, window: true },
  { id: 'kitchen-back', room: 'kitchen', x: 11.4, z: 6.4 },
  // Out of the hall, in at its door.
  { id: 'kitchen-slip', room: 'kitchen', x: 7.0, z: 5.75, to: { x: 9.3, z: 6.15 } },
  { id: 'sebi-balcony', room: 'sebi', x: .93, z: 1.9, within: BALCONY, tv: true },
  { id: 'sebi-plant', room: 'sebi', x: 1.75, z: 3.7 },
  { id: 'gaming-middle', room: 'gaming', x: 3, z: 10.25, tv: true },
  { id: 'gaming-corner', room: 'gaming', x: 2.65, z: 10.45, tv: true },
  { id: 'bath-tub', room: 'bath', x: 5.72, z: 2.05 },
  { id: 'bath-glass', room: 'bath', x: 5.9, z: 3.35, door: 'bath' },
  glass('bath'),
  { id: 'bath2-back', room: 'bath2', x: 5.95, z: 11.05 },
  glass('bath2'),
];
export const shadeSpot = (id: string) => SHADE_SPOTS.find((spot) => spot.id === id);

/** Its place: the middle of its way, if it has one. */
export const shadeAt = (spot: ShadeSpot): Point => spot.to ? { x: (spot.x + spot.to.x) / 2, z: (spot.z + spot.to.z) / 2 } : spot;
/** Nobody makes out something black through the haze between the two halls (world.ts `murk`): where that is, west to east. */
const HAZE = [6.7, 7.2] as const;
/** Its door is as it needs it. */
export const standsFree = (spot: ShadeSpot, closed: readonly string[]) => !(spot.door && !closed.includes(spot.door)) && !(spot.within && closed.includes(spot.within));
/** What of it an eye at `eye` has to see: itself, the middle of its way, or the place in the window it is seen through. Undefined: it
 *  cannot be seen from there at all. */
export function shadeAim(spot: ShadeSpot, eye: Point, closed: readonly string[]): Point | undefined {
  if (spot.mirror || !standsFree(spot, closed)) return;
  const west = Math.min(eye.x, shadeAt(spot).x), east = Math.max(eye.x, shadeAt(spot).x);
  if (west < HAZE[0] && east > HAZE[1]) return;
  if (!spot.window) return shadeAt(spot);
  const { box } = windows.find((w) => w.room === spot.room)!, inside = eye.x > box.x ? box.x + box.w + .05 : box.x - .05;
  const k = (inside - eye.x) / (spot.x - eye.x), z = eye.z + (spot.z - eye.z) * k;
  return k > 0 && k <= 1.2 && z > box.z + .25 && z < box.z + box.d - .25 ? { x: inside, z } : undefined;
}
/** Is it before this player's eyes, whichever way they look (in a mirror: only while they look into it)? Furniture does not count. */
export function shadeSeen(spot: ShadeSpot, eye: Point & { yaw: number }, closed: readonly string[], reach: number, cone: number) {
  if (spot.mirror) return facing(eye, MIRRORS.find((m) => m.room === spot.room)!, reach, cone);
  const aim = shadeAim(spot, eye, closed);
  return !!aim && clearLine(eye, aim, closed);
}
/** The angle between the middle of their picture and `at`. */
export function offMiddle(eye: Point & { yaw: number }, at: Point) {
  const dx = at.x - eye.x, dz = at.z - eye.z;
  return Math.acos(Math.max(-1, Math.min(1, (-Math.sin(eye.yaw) * dx - Math.cos(eye.yaw) * dz) / Math.max(1e-6, Math.hypot(dx, dz)))));
}
