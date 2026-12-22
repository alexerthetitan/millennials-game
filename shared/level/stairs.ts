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
/** M-042, floor 2: Bunica on her chair in the living room, facing her TV on the coffee table, her back to the door. `id`:
 *  in the round's `closed` list while she sits there (nobody walks through her). `turn`: how far she turns to face the
 *  door during the adverts (radians). */
export const GRANNY = { id: 'bunica:chair', x: 10.08, z: 2.85, box: { x: 9.83, z: 2.6, w: .5, d: .5 }, tv: { x: 10.31, z: 1.97, y: .45 }, turn: 2.36 } as const;
/** M-042, floor 3: the cupboard with the padlock (a container id), and the rooms whose wall may hold a digit of its code:
 *  not the hall, where the cupboard is, nor Andrei's, behind the red door, nor the two farthest ones (the climb must not
 *  get longer). */
export const PADLOCK = 'shoeCabinet2';
export const DIGIT_ROOMS = ['living', 'kitchen', 'bath', 'sebi'] as const satisfies readonly RoomId[];
/** M-046: where each floor's puzzle is: a ghost's camera opens there. */
export const PUZZLE_ROOM = { toys: 'hall', adverts: 'living', lock: 'hall' } as const satisfies Record<string, RoomId>;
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
