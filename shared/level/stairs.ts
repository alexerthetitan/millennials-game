// M-032 "Scara blocului": the floors of the climb and the top floor's anomalies. Pure data, shared by server and pages.
// Every floor is the same flat (same coordinates, colliders and containers); only what is in it and its look change.
import type { ItemKind } from './items.ts';
import type { Character } from '../constants.ts';
import type { AditaView } from '../protocol.ts';
import type { LiftView } from '../adita/story.ts';
import { downstairs } from '../santas/story.ts';
import { FRONT_OPEN, LANDING, LANE, onStairs, WELL, type Point, type RoomId } from './apartment.ts';

/** `finds`: M-054, what lies in the floor's other cupboards. */
export interface Floor { id: 'unicorn' | 'bunica' | 'gore'; finds: readonly ItemKind[] }
/** Floors 1–3. */
export const FLOORS: readonly Floor[] = [
  { id: 'unicorn', finds: ['sclipici'] },
  { id: 'bunica', finds: ['facalet'] },
  { id: 'gore', finds: ['spray', 'lant'] },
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
  set: { id: 'bunica:tv', ...SET, yaw: Math.atan2(.5, .86), y: .5, box: { x: 8.82, z: 1.82, w: .76, d: .66 } },
  /** M-119: where the string leaves her lap, over the left arm of the chair, and where USE finds it; the lock it runs to. */
  aerial: 'set', string: { id: 'key', lap: { x: 10.42, y: .66, z: 2.98 }, arm: { x: 10.2, y: .63, z: 3.24 }, lock: { x: 10.06, y: .36, z: 4.27 } },
  /** In front of the living room's door, facing it. */
  post: { x: 8, z: 3.98, yaw: 0 },
  /** M-106: where she has whoever she throws; where she stands while the leaf swings (into the room); then at its glass: neither her
   *  palm nor her head goes through the shut door. */
  door: { throw: { x: 7.97, z: 4.05 }, push: { x: 7.99, z: 4.12 }, clear: { x: 8.12, z: 3.62 }, glass: { x: 7.93, z: 3.89 }, land: { x: 7.95, z: 6.35 } },
} as const;
/** M-050: the plush sofa on the landing of floor 23, against its south wall, facing north. M-052's Adiță sleeps on it. */
export const SOFA = { id: 'landing:sofa', x: 8.378, z: 12.838, box: { x: 7.273, z: 12.42, w: 2.21, d: .84 } } as const;
/** Furniture that is only there on one floor of the climb: solid while its id is in the round's `closed` list. */
/** M-103: Adiță's legs, once he sits on it asleep (tools/adita/sofa.mjs): solid from the dark on, when the way is cleared for him. */
export const SLEEPER = { id: 'landing:adita', box: { x: 8.08, z: 12.14, w: .54, d: .28 } } as const;
export const VISITORS = [GRANNY, GRANNY.set, SOFA, SLEEPER] as const;
/** M-042, floor 3: the cupboard with the padlock (a container id), and the rooms whose wall may hold a digit of its code:
 *  not the hall, where the cupboard is, nor Andrei's, behind the red door, nor the two farthest ones (the climb must not
 *  get longer). */
export const PADLOCK = 'shoeCabinet2';
export const DIGIT_ROOMS = ['living', 'kitchen', 'bath', 'sebi'] as const satisfies readonly RoomId[];
/** M-051, floor 2: the cabinet by Bunica's TV. M-119: its key is in her lap. */
export const SEARCHED = 'livingTvUnit';
/** M-046: where each floor's puzzle is: a ghost's camera opens there. */
export const PUZZLE_ROOM = { lamp: 'hall', adverts: 'living', lock: 'hall' } as const satisfies Record<string, RoomId>;
/** M-102: the walk between two floors. `way`: up, or down from floor 23. `turned`: the first of them is past the half-landing: `floor` is the
 *  one they walk to. `under`: who is still on the near side of it. `fetched`: who stayed behind, and the tick at which their screen goes dark. */
export interface WalkView { way: 'up' | 'down'; since: number; turned?: true; under: Character[]; fetched?: Partial<Record<Character, number>>;
  /** Adiță, and the lift of floor 23, as those still `under` have them. */
  adita?: AditaView; lift?: LiftView }
/** Adiță on the last steps up from the building's door, his hands on the landing: whoever goes down passes him by the railing. */
export const DRUNKARD = { id: 'adita:below', box: { x: 9.76, z: 12.65, w: 2.4, d: .46 } } as const;
/** The wall across the top of the cellar's steps, beside the building's door: solid for whoever is down there. (Until M-192 a grating shut off that
 *  whole half of the floor.) */
export const CELLAR = { id: 'cellar:shut', box: { x: WELL.x + WELL.run - .08, z: LANDING.z, w: .08, d: LANDING.d / 2 } } as const;
/** `unseen`: he lies there, but this screen has no picture of him (adita/show.ts). */
type Climbing = { floor: number; gate: boolean; walk?: WalkView; santas?: unknown; adita?: Pick<AditaView, 'place'>; unseen?: { now?: AditaView; before?: AditaView } };
/** The lane of a walk they set off on. */
const firstLane = (way: WalkView['way']) => way === 'up' ? 'north' as const : 'south' as const;
/** The doors as `who` meets them: the round's `closed`, and the lane of the stairs that is free for them. */
export function lanes(closed: string[], stairs: Climbing | undefined, who: Character | null): string[] {
  // M-127: down to the building's door, and no further.
  if (downstairs(stairs)) closed = [...closed, LANE.south, CELLAR.id, ...(stairs!.adita ?? stairs!.unseen?.now)?.place === 'floor' ? [DRUNKARD.id] : []];
  if (!stairs || !stairs.gate && !stairs.walk) return closed;
  const { walk } = stairs, way = walk?.way ?? (stairs.floor === TOP ? 'down' : 'up'), near = !walk || !who || walk.under.includes(who);
  const first = firstLane(way);
  return [...closed.filter((id) => !walk || id !== FRONT_OPEN), LANE[near ? first : first === 'north' ? 'south' : 'north']];
}
/** On the half-landing the near side is the lane they came up. Undefined: not on it. */
export function nearSide(way: WalkView['way'], at: Point) {
  return onStairs(at) && at.x >= WELL.x + WELL.run ? at.z < WELL.middle === (way === 'up') : undefined;
}
/** M-193: where he lies after the KICK, on the half-landing below floor 2: his hips, how far he reaches from there, and how high whoever goes up
 *  after them steps over him. */
export const FELLED = { x: 13.46, z: 12.6, yaw: Math.PI / 2, wide: { x: .55, z: .8 }, high: .26 } as const;
const overHim = (at: Point) => { const u = Math.max(0, 1 - Math.max(Math.abs(at.x - FELLED.x) / FELLED.wide.x, Math.abs(at.z - FELLED.z) / FELLED.wide.z)), k = Math.min(1, u * 2.5); return FELLED.high * k * k * (3 - 2 * k); };
/** Metres above the floor of the landing that is drawn at 0 (the one of `stairs.floor`), for somebody at `at`. */
export function heightOn(at: Point, stairs: { walk?: WalkView; fell?: number } | undefined, who?: Character) {
  if (!stairs || !onStairs(at)) return 0;
  return stepsOn(at, stairs, who) + (stairs.fell === undefined ? 0 : overHim(at));
}
function stepsOn(at: Point, stairs: { walk?: WalkView }, who?: Character) {
  const past = Math.max(0, at.x - WELL.x), h = Math.min(WELL.rise, past * WELL.rise / WELL.run), north = at.z < WELL.middle, { walk } = stairs;
  // Beside the building's door: with nobody walking up the only way there is from below.
  if (!walk) return north && at.x < WELL.x + WELL.run ? h : -h;
  const near = past > 0 ? north === (walk.way === 'up') : !who || walk.under.includes(who);
  return (walk.way === 'up' ? 1 : -1) * ((near ? h : WELL.storey - h) - (walk.turned ? WELL.storey : 0));
}
/** Floor 0 is our flat with its door open; `TOP` is floor 23, which looks like home; `HOME` is the real one, downstairs. */
export const TOP = FLOORS.length + 1, HOME = TOP + 1;
/** M-054: the flat's items work here: at home, and in our own flat while its front door already stands open (`floor` 0). */
export const atHome = (floor: number | undefined, at: Point) => floor === undefined || floor >= HOME || floor === 0 && !onStairs(at);
export const floorOf = (floor: number): Floor | undefined => FLOORS[floor - 1];

/** The seven wrong things of floor 23, one in each open room (M-051). `y`, `w`, `h`: the picture on its wall, or the thing's
 *  size; `normal`: the way it faces; `reach`: how close USE needs to be. */
export interface Anomaly extends Point { id: 'portrait' | 'clock' | 'door' | 'tub' | 'feet' | 'chair' | 'cake'; room: RoomId; y: number; w: number; h: number; normal: Point; reach: number }
export const ANOMALIES: readonly Anomaly[] = [
  // Over the sofa, where the TV's camera has it too.
  { id: 'portrait', room: 'living', x: 10.07, z: .12, y: 1.62, w: .5, h: .9, normal: { x: 0, z: 1 }, reach: 1.7 },
  // On the tiles over the counter: the fridge stands behind the open door, and its top is taken (M-050).
  { id: 'clock', room: 'kitchen', x: 10.4, z: 7.15, y: 1.2, w: .5, h: .24, normal: { x: 0, z: -1 }, reach: 1.4 },
  // Between Andrei's door and Marică's, down the corridor the TV's camera looks along.
  { id: 'door', room: 'hall', x: 5.34, z: 8.1, y: .95, w: .62, h: 1.9, normal: { x: 1, z: 0 }, reach: 1.4 },
  // The tub, full to the rim with something black.
  { id: 'tub', room: 'bath', x: 5.81, z: 1.72, y: .5, w: 1.5, h: .12, normal: { x: 0, z: 1 }, reach: 1.4 },
  // Two feet under the curtain by the balcony door, which stands out as if somebody were behind it (curtains.ts).
  { id: 'feet', room: 'sebi', x: 1.28, z: 2.62, y: .1, w: .42, h: .2, normal: { x: 1, z: 0 }, reach: 1.5 },
  // The room's own gaming chair, from the ceiling (M-105).
  { id: 'chair', room: 'gaming', x: 3.6, z: 9.72, y: 2.05, w: .6, h: 1.05, normal: { x: 1, z: 0 }, reach: 1.6 },
  // A cake with lit candles in the sink: the open door hides the shower from the TV's camera.
  { id: 'cake', room: 'bath2', x: 5.55, z: 11.73, y: 1.0, w: .34, h: .34, normal: { x: 0, z: -1 }, reach: 1.5 },
];
