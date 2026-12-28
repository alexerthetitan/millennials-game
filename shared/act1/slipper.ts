// M-130: the slipper's chase, tick by tick: when he has it up from the floor, when his arm comes down, when it flies and where it lies. For the
// bodies (shared/players/slippers.ts), the slipper itself (props.ts), the sound, and who walks where (server/act1.ts).
import type { Mood } from '../characters/face.ts';
import type { ChaseView } from '../chases.ts';
import { doors, furniture, type Point } from '../level/apartment.ts';

type At = Pick<ChaseView, 'part' | 'marks' | 'at'>;
/** Ticks into `aims`: he bends for it; his hand is at it; he is up again. */
export const BENDS = 9, GRABS = 34, UP = 58;
/** Ticks from the floor into his hand: it comes up with it. */
export const LIFTS = 4;
/** Ticks into `aims` at which they may choose (`pick` begins). */
export const PICKS = 36;
/** Ticks after a mark at which his arm comes down where they stood, and at which the slipper is at their head: a press at its last moment, from
 *  a slow phone, still has them away in time. (No press at all is a miss some five ticks of the film after the mark, and it hits them after that.) */
export const SWAT = 11, REACH = 12;
/** The same as they run past him: his arm comes down where they were. */
export const GRASP = 15;
/** Ticks the picture stays on them after that blow: the head gives, and is seen to. */
export const GIVES = 8;
/** Ticks it is in the air to their head, and from there to the floor. */
export const FLIES = 3, LANDS = 7;
/** A body's place and front, with a filmed way laid on it (tools/moves/slipper.mjs): the clip's own 0. */
export type Spot = Point & { yaw: number };
/** So far to the right and ahead of it. */
export const off = ({ x, z, yaw }: Spot, right: number, ahead: number): Point => ({ x: x + Math.cos(yaw) * right - Math.sin(yaw) * ahead, z: z - Math.sin(yaw) * right - Math.cos(yaw) * ahead });
/** The spot from which a clip that gets to (right, ahead) of its own 0 has that at `to`, when it looks along (dx, dz). */
const before = (to: Point, dx: number, dz: number, right: number, ahead: number): Spot => { const yaw = Math.atan2(-dx, -dz), d = off({ x: 0, z: 0, yaw }, right, ahead); return { x: to.x - d.x, z: to.z - d.z, yaw }; };
/** Where the filmed ways begin: between the table and the worktop, from the bay beside the table, and in the hall. */
export function spots() {
  const { x, z, w, d } = furniture.find((f) => f.id === 'kitchenTable')!.box, south = z + d, door = doors.find((one) => one.id === 'kitchen')!.box, sill = door.z + door.d * .42;
  // LEFT: they meet here, and that far do they jump back.
  const meets = { x: x - .13, z: south + .26 }, corner = { x: x + w - .22, z: south + .27 };
  return {
    meets, corner,
    /** His blow comes down on `meets`, slantwise from the free floor by the fridge. */
    swat: before(meets, .766, .643, 0, 1.5),
    /** `Leap`: back along the worktop. */
    leap: before({ x: meets.x, z: meets.z - .08 }, -.95, .31, 0, 0),
    hurl: { x: x - 1.42, z: south - .34, yaw: Math.atan2(-(corner.x - x + 1.2), -(corner.z - south + .1)) } as Spot,
    crouch: { ...corner, yaw: Math.PI / 2 + .3 } as Spot,
    // RIGHT: the feint at the table's far end, and off along the worktop; he comes down where they have just run.
    fake: { x: x + w - .42, z: south + .3, yaw: Math.PI / 2 - .3 } as Spot,
    dash: { x: x + w - .42, z: south + .3, yaw: Math.PI / 2 + .09 } as Spot,
    late: before({ x: x - .84, z: south + .34 }, .16, .987, 0, 1.55),
    // From the door after them, along the hall.
    hall: { x: door.x - .52, z: sill - .02, yaw: Math.atan2(-.05, -1) } as Spot,
  };
}
/** Where he stands to pick it up, inside the kitchen's door, and where the pair lies: before him, to his right. */
export function pair(): { stands: Point; lies: Point } {
  const { x, z, w, d } = doors.find((door) => door.id === 'kitchen')!.box;
  return { stands: { x: x + w + .24, z: z + d * .42 }, lies: { x: x + w + .66, z: z + d * .42 + .36 } };
}
/** The parts he throws in. */
export const throws = (part: string) => part === 'low' || part === 'door';
/** Ticks into the part at which it is at their head. */
export const reaches = (it: At) => throws(it.part) && it.marks?.[0] ? it.marks[0].at - it.at + REACH : undefined;
/** Ticks into the part at which something is heard: it hits them (from his hand, too), or the floor. */
export function heard(it: At): number | undefined {
  if (it.part === 'cut' && it.marks?.[0]?.hit === false) return it.marks[0].at - it.at + SWAT;
  if (it.part === 'round') return it.marks?.[1]?.hit === false ? it.marks[1].at - it.at + GRASP : undefined;
  const at = reaches(it);
  return at === undefined ? undefined : it.marks![0].hit ? at + LANDS : at;
}

/** Their face, so many ticks into a part. */
export function faceIn(it: At, tick: number): { mood: Mood; strength?: number } | undefined {
  const t = tick - it.at;
  switch (it.part) {
    case 'aims': return t < 16 ? undefined : { mood: 'surprised' };
    // (The eyes shut as it hits them.)
    case 'round': if (it.marks?.[1]?.hit === false && tick >= it.marks[1].at + GRASP - 2) return { mood: 'winces' }; // falls through
    case 'pick': return { mood: 'worried', strength: 1.2 };
    // (Out of the kitchen, just hit or just away: no bared teeth so near the camera.)
    case 'door': if (t < 10) return { mood: 'worried' }; // falls through
    case 'cut': { const mark = it.marks?.[0]; if (mark?.hit === false && tick >= mark.at + SWAT - 2) return tick < mark.at + SWAT + GIVES ? { mood: 'winces' } : { mood: 'worried', strength: 1.2 }; } // falls through
    case 'low': return (it.marks ?? []).some((mark) => mark.hit) ? { mood: 'worried' } : { mood: 'scared' };
    case 'over': case 'thud': return t < 16 ? { mood: 'worried' } : { mood: 'amused' };
    case 'caught': return { mood: 'scared' };
  }
}
