// How each door of the flat swings: hinge, side and angle. Pure numbers for the server (who stands in the way, where
// the open leaf stands) and for both screens (shared/doors.ts turns the leaf). Every door opens into its own room (the
// balcony's into Sebi's) and comes to rest beside a wall or a piece of furniture, never across the way.
import { doors, type Point, type Rect } from './apartment.ts';

/** `end`: the hinge is at the low (0) or high (1) end of the opening. `out`: the side it opens to, along the wall's
 *  normal. `max`: degrees when open. `tuck`: metres the leaf slips into its hinge side on the way past something its tip would
 *  scrape. `short`: metres its solid part ends before the tip, where a full leaf would lock a body in
 *  between itself and the furniture. `frame`: metres of the opening its frame takes at each end. `proud`: metres from the
 *  middle of the wall to the hinge line, where the leaf does not stand in the middle. */
interface Swing { end: 0 | 1; out: -1 | 1; max: number; tuck?: number; short?: number; frame?: number; proud?: number }
const SWINGS: Record<typeof doors[number]['id'], Swing> = {
  living: { end: 0, out: -1, max: 88 },
  kitchen: { end: 0, out: 1, max: 88 },
  // The toilet and its plunger stand 5 cm inside the tip's way.
  bath: { end: 0, out: -1, max: 88, tuck: .056 },
  sebi: { end: 1, out: -1, max: 88 },
  // The crate and the brick column stand right behind it: the handle needs the last degrees.
  andrei: { end: 0, out: -1, max: 84 },
  gaming: { end: 0, out: -1, max: 88, short: .28 },
  bath2: { end: 0, out: 1, max: 88, short: .12 },
  // Its PVC frame is in the model. Behind the open leaf is the floor before the tall shelf: .48 m stay free to the bed.
  balcon: { end: 0, out: 1, max: 88, short: .2, frame: .063, proud: .045 },
};

/** Milliseconds from shut to open (or back), and for a slam. */
export const SWING_MS = 340, SLAM_MS = 120;
const LEAF = .04;

export interface Hinge { x: number; z: number; /** From the hinge to the handle, door shut. */ along: Point; /** Into the room. */ out: Point; length: number; max: number; tuck: number }
export const hinges = new Map<string, Hinge>(doors.map(({ id, box: b }) => {
  const s: Swing = SWINGS[id], frame = s.frame ?? 0, vertical = b.w < b.d, length = (vertical ? b.d : b.w) - 2 * frame, way = s.end ? -1 : 1;
  // The hinge line is on the leaf's face towards the room; the leaf stands in the middle of the wall.
  const across = (vertical ? b.x + b.w / 2 : b.z + b.d / 2) + s.out * (s.proud ?? LEAF / 2);
  const at = (vertical ? b.z : b.x) + frame + (s.end ? length : 0);
  return [id, { ...(vertical ? { x: across, z: at } : { x: at, z: across }), length, max: s.max * Math.PI / 180, tuck: s.tuck ?? 0,
    along: vertical ? { x: 0, z: way } : { x: way, z: 0 }, out: vertical ? { x: s.out, z: 0 } : { x: 0, z: s.out } }] as const;
}));

/** The floor an open leaf stands on (as if at 90 degrees). */
export const openLeaves = new Map<string, Rect>([...hinges].map(([id, h]) => {
  const long = h.length - ((SWINGS as Record<string, Swing>)[id].short ?? 0);
  const a = { x: h.x + h.out.x * long, z: h.z + h.out.z * long }, b = { x: h.x + h.along.x * LEAF, z: h.z + h.along.z * LEAF };
  const x = Math.min(h.x, a.x, b.x), z = Math.min(h.z, a.z, b.z);
  return [id, { x, z, w: Math.max(h.x, a.x, b.x) - x, d: Math.max(h.z, a.z, b.z) - z }] as const;
}));

/** Where a body stands seen from the hinge: distance, and the angle from the shut leaf (radians, into the room). */
export function fromHinge(id: string, at: Point) {
  const h = hinges.get(id)!, dx = at.x - h.x, dz = at.z - h.z;
  return { distance: Math.hypot(dx, dz), angle: Math.atan2(dx * h.out.x + dz * h.out.z, dx * h.along.x + dz * h.along.z) };
}

/** Would the swinging leaf hit a body of radius `r` here? (The room side only.) */
export function inSweep(id: string, at: Point, r: number) {
  const h = hinges.get(id), { distance, angle } = h ? fromHinge(id, at) : { distance: Infinity, angle: 0 };
  if (!h || distance >= h.length + r || distance < 1e-6) return false;
  return angle > 0 && angle - Math.asin(Math.min(1, r / distance)) < h.max;
}
