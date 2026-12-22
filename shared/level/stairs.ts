// M-032 "Scara blocului": the floors of the climb and the top floor's anomalies. Pure data, shared by server and pages.
// Every floor is the same flat (same coordinates, colliders and containers); only what is in it and its look change.
import type { ItemKind } from './items.ts';
import type { Point, RoomId } from './apartment.ts';

export interface Floor { id: 'unicorn' | 'bunica' | 'gore'; item: ItemKind; spawns: readonly string[] }
/** Floors 1–3. `spawns`: the one place its item is in (M-042: the objective names it, the floor's puzzle guards it). */
export const FLOORS: readonly Floor[] = [
  { id: 'unicorn', item: 'papuci', spawns: ['bathToilet'] },
  { id: 'bunica', item: 'bunica', spawns: ['coffeeTable'] },
  { id: 'gore', item: 'boiler', spawns: ['shoeCabinet2'] },
];
/** M-049, floor 2: Bunica's armchair in the living room, her old TV on its stand, the place she slams the door from. She
 *  faces +z in her own file, so `yaw` = atan2(dx, dz) of the way she looks. The door is 63 degrees to her left: whoever
 *  stands in it sees her face from the side.
 *  `id` and `set.id` are in the round's `closed` list while the thing is solid (the chair is not while she is up).
 *  `stand`: her feet once she has stood up, `reach` in front of the chair's middle. */
const CHAIR = { x: 10.65, z: 3.05 }, SET = { x: 9.2, z: 2.15 }, REACH = .25;
const look = { x: SET.x - CHAIR.x, z: SET.z - CHAIR.z }, far = Math.hypot(look.x, look.z);
export const GRANNY = {
  id: 'bunica:chair', ...CHAIR, yaw: Math.atan2(look.x, look.z), reach: REACH, box: { x: 10.23, z: 2.63, w: .84, d: .84 },
  stand: { x: CHAIR.x + look.x / far * REACH, z: CHAIR.z + look.z / far * REACH },
  /** Turned between her and the door: the picture is seen on the way in too. `y`: the top of its stand. */
  set: { id: 'bunica:tv', ...SET, yaw: Math.atan2(.5, .86), y: .5, box: { x: 8.93, z: 1.88, w: .54, d: .54 } },
  /** In front of the living room's door, facing it: her left hand reaches the leaf by its handle. */
  post: { x: 8, z: 3.98, yaw: 0 },
} as const;
/** M-050: the plush sofa on the landing of floor 23, against its south wall, facing north. M-052's Adiță sleeps on it. */
export const SOFA = { id: 'landing:sofa', x: 8.378, z: 12.838, box: { x: 7.273, z: 12.42, w: 2.21, d: .84 } } as const;
/** Furniture that is only there on one floor of the climb: solid while its id is in the round's `closed` list. */
export const VISITORS = [GRANNY, GRANNY.set, SOFA] as const;
/** M-042, floor 3: the cupboard with the padlock (a container id), and the rooms whose wall may hold a digit of its code:
 *  not the hall, where the cupboard is, nor Andrei's, behind the red door, nor the two farthest ones (the climb must not
 *  get longer). */
export const PADLOCK = 'shoeCabinet2';
export const DIGIT_ROOMS = ['living', 'kitchen', 'bath', 'sebi'] as const satisfies readonly RoomId[];
/** M-046: where each floor's puzzle is: a ghost's camera opens there. */
export const PUZZLE_ROOM = { rainbow: 'hall', adverts: 'living', lock: 'hall' } as const satisfies Record<string, RoomId>;
/** Floor 0 is our flat with its door open; `TOP` looks like home but is not; `HOME` is the real one. */
export const TOP = FLOORS.length + 1, HOME = TOP + 1;
export const floorOf = (floor: number): Floor | undefined => FLOORS[floor - 1];

/** The one thing wrong on the top floor. `y`, `w`, `h`: the picture on its wall; `normal`: the way it faces. */
export interface Anomaly extends Point { id: 'portrait' | 'clock' | 'door'; room: RoomId; y: number; w: number; h: number; normal: Point; reach: number }
export const ANOMALIES: readonly Anomaly[] = [
  { id: 'portrait', room: 'living', x: 10.12, z: 4.66, y: 1.78, w: .5, h: .9, normal: { x: 0, z: -1 }, reach: 1.7 },
  { id: 'clock', room: 'kitchen', x: 8.84, z: 5.58, y: 1.35, w: .5, h: .24, normal: { x: 0, z: 1 }, reach: 1.4 },
  { id: 'door', room: 'hall', x: 8.35, z: 7.5, y: .95, w: .62, h: 1.9, normal: { x: -1, z: 0 }, reach: 1.4 },
];
