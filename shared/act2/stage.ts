// M-131: where the chased player and Sebi are in every part of act 2's chases, where the coffee table goes, and the cameras. The server
// walks them along these ways (server/act2.ts), so every screen draws the same with the movements they always have; the clips of the
// filmed version come on top. Metres on the plan. The cameras follow the rules of number 6 (docs/cards/M-131-act2.md).
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import { doors, furniture, RED, type Point, type RoomId } from '../level/apartment.ts';
import { fromNook, nookOf } from '../level/hiding.ts';
import type { Act2Chase } from './chases.ts';

/** Be at `x`, `z` this many seconds into the part. */
export type Leg = readonly [seconds: number, x: number, z: number];
export interface Way {
  legs?: readonly Leg[];
  /** What they turn to once they are there (`from`, seconds: not before). */
  look?: Point & { from?: number };
  /** Sebi: the mistakes bring him nearer here. */
  nearer?: true;
}
/** `far`: before the first part. `hides`: the hiding place they slip into, at so many seconds. */
export interface Scene { room: RoomId; you: Point & { yaw: number }; him: Point & { yaw: number }; parts: Readonly<Record<string, { you?: Way; him?: Way; hides?: { spot: string; at: number } }>> }

const redDoor = (() => { const { box } = doors.find((d) => d.id === RED.door)!; return { x: box.x + box.w / 2, z: box.z + box.d / 2 }; })();
/** In front of the living room's radiator. */
const VALVE = { x: 11.45, z: 2.6 }, GLASS = { x: 11.82, z: 2.4 };
/** Between the sofa and the coffee table. */
const BEHIND = { x: 9.95, z: 1.33 };
/** Flat against the wall beside the living room's switch, and what they look at from there. */
const WALL = { x: 8.68, z: 4.42 };
/** Where he stands in front of the bed, and in front of the curtain. */
const BED = { x: 2.95, z: 2.95 }, NIGH = { x: 2.95, z: 3.25 }, CURTAIN = { x: 1.95, z: 2.68 };
/** His way out again, from his room into the hall. */
const OUT = [4.35, 4.3] as const, HALL = [5.45, 4.35] as const;

export const SCENES: Record<Act2Chase, Scene> = {
  race: { room: 'living', you: { x: 5.65, z: 7.9, yaw: Math.PI }, him: { x: 5.9, z: 9.4, yaw: 0 }, parts: {
    seen: { you: { legs: [[.45, 5.65, 7.9], [1, 5.72, 7.2]] }, him: { legs: [[.4, 5.92, 8.75], [1, 6.3, 8.3]] } },
    run: { you: { legs: [[.75, 6.2, 5.9], [1, 6.55, 5.55], [2, 7.75, 5.42], [2.6, 7.92, 4.95]] }, him: { legs: [[1.15, 6.2, 6.4], [1.6, 6.5, 5.7], [2.6, 7.3, 5.55]], nearer: true } },
    // Slowly: the picture holds its breath with them.
    door: { you: { legs: [[.8, 7.95, 4.4], [2.2, 8.45, 3.7]], look: { x: 7.8, z: 4.7 } }, him: { legs: [[1, 7.64, 5.55], [3, 7.72, 5.42]], nearer: true } },
    // Round behind the table, and with both hands at him with it: the camera sees them from the side.
    table: { you: { legs: [[.5, 9.15, 2.75], [.85, 9.2, 1.75], [1, 9.4, BEHIND.z], [1.25, BEHIND.x, BEHIND.z]], look: { x: BEHIND.x, z: 3 } }, him: { legs: [[.3, 7.9, 5.15], [.6, 7.95, 4.7], [1, 8.2, 4.2], [2.5, 9.5, 3.45]], nearer: true } },
    falls: { you: { legs: [[1.8, BEHIND.x, BEHIND.z], [2.4, 11, 1.4]], look: { x: 9.6, z: 3 } }, him: {} },
    valve: { you: { legs: [[.5, VALVE.x, VALVE.z]], look: GLASS }, him: {} },
    dark: { you: { legs: [[.35, 8.4, 4.3], [.6, WALL.x, WALL.z]], look: { x: WALL.x, z: 3 } }, him: { legs: [[.5, 7.9, 5.15], [1, 7.95, 4.7], [2.7, 8.4, 3.9], [4, 9.6, 3.15]] } },
    past: { him: { legs: [[.9, 10.9, 2.75], [1.3, VALVE.x, VALVE.z]], look: { x: 7.9, z: 4.7, from: 2 } } },
    taken: {},
  } },
  redDoor: { room: 'sebi', you: { x: 2.7, z: 3.35, yaw: -Math.PI / 2 }, him: { x: 5.9, z: 5.3, yaw: 0 }, parts: {
    steps: { you: { look: { x: 4.8, z: 4.3 } }, him: { legs: [[.9, 5.85, 4.5], [2, 5.6, 4.35]] } },
    where: { you: { look: { x: 4.8, z: 4.3 } }, him: { legs: [[3, 5.02, 4.33]], nearer: true } },
    under: { you: { legs: [[.35, 2.9, 2.85]] }, hides: { spot: 'sebiBed', at: .55 }, him: { legs: [[.7, 5.02, 4.33], [1.4, OUT[0], OUT[1]], [2.7, 3.3, 3.35], [3, NIGH.x, NIGH.z], [5.2, NIGH.x, NIGH.z], [6, BED.x, BED.z]], look: { ...redDoor, from: 3.2 } } },
    // He turns round to where they are.
    underHush: { him: { look: { x: 2.9, z: 1.5 } } },
    underLeaves: { him: { legs: [[.9, BED.x, BED.z], [2, ...OUT], [2.6, ...HALL]], look: redDoor } },
    behind: { you: { legs: [[.5, 1.65, 2.9]] }, hides: { spot: 'sebiCurtain', at: .55 }, him: { legs: [[.7, 5.02, 4.33], [1.3, OUT[0], OUT[1]], [2.8, 2.3, 2.95], [3, CURTAIN.x, CURTAIN.z]], look: { ...redDoor, from: 4 } } },
    behindHush: { him: { look: { x: 1.1, z: 2.65 } } },
    behindLeaves: { him: { legs: [[.8, CURTAIN.x, CURTAIN.z], [2.2, ...OUT], [2.9, ...HALL]], look: redDoor } },
    found: {},
  } },
};

/** So much nearer he is for every step he has come closer (metres), and never nearer than this before he has them. */
export const NEARER = .3, APART = .8, REACH = .75;

export const act2 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act2Chase } => it.id in SCENES;

/** The coffee table's piece of furniture; the model keeps it apart from the rest of the room under this name. */
export const COFFEE_TABLE = 'coffeeTable';
/** Lying on it (looked up each time: the layout may move the piece). */
export function onCoffeeTable(p: Point & { y: number }) {
  const { x, z, w, d } = furniture.find((f) => f.id === COFFEE_TABLE)!.box;
  return p.y > .3 && p.x > x && p.x < x + w && p.z > z && p.z < z + d;
}
/** The coffee table: how far it is shoved into his way (metres), at a tick of the scene. */
export function tableAt(it: ChaseView, tick: number): Point {
  const none = { x: 0, z: 0 }, mark = it.part === 'table' ? it.marks?.[0] : undefined;
  if (it.id !== 'race' || it.part !== 'falls' && !mark) return none;
  // Missed, it moves too, only late: at his feet.
  const k = mark ? Math.max(0, Math.min(1, (tick - Math.max(mark.at, mark.said ?? Infinity)) / (.3 * HZ))) : 1, by = k * (2 - k);
  return { x: -.35 * by, z: .72 * by };
}

/** He runs past them, or stands before them, and does not see them: his head follows nobody. */
export const unseeing = (it: ChaseView) => it.id === 'race' && (it.part === 'dark' || it.part === 'past') || it.id === 'redDoor' && it.part !== 'found';

/** The picture is what he sees: he himself is not in it. */
export const hisEyes = (it: ChaseView) => it.id === 'redDoor' && it.part === 'where';

/** A camera, and where it is after `over` seconds of the part. */
type Spot = readonly [x: number, y: number, z: number];
interface Eye { feed: RoomId; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
const under = () => { const nook = nookOf('sebiBed')!, at = fromNook(nook, 0, nook.out + .25); return { at: [at.x, .13, at.z] as const, to: [at.x, .16, at.z + 1.5] as const }; };
/** Through the gap of the curtain: before the cloth, or it would be all there is to see. */
const behind = () => { const nook = nookOf('sebiCurtain')!, at = fromNook(nook, nook.side, nook.out + .32), out = fromNook(nook, nook.side, nook.out + 1.3); return { at: [at.x, 1.52, at.z] as const, to: [out.x, 1.58, out.z] as const }; };
const CORRIDOR: Eye = { feed: 'hall', at: [5.45, 1.5, 4.95], to: [5.95, 1.1, 8.5], fov: 50 };
/** From the far corner: the switch on the left, the coffee table on the right, the two of them in the door between. One shot to the end. */
const CORNER = { feed: 'living' as const, at: [11.65, 1, 1.35] as const };
const EYES: Record<Act2Chase, Record<string, () => Eye>> = {
  race: {
    // It turns after them as they come round the corner.
    seen: () => CORRIDOR, run: () => ({ ...CORRIDOR, end: { after: 1, over: 1.1, to: [7.9, 1.15, 5.2], fov: 58 } }), door: () => ({ ...CORNER, to: [8.9, .8, 3.3], fov: 50, end: { over: 3, to: [9, .8, 3.15], fov: 46 } }),
    table: () => ({ ...CORNER, to: [9, .8, 3.15], fov: 46, end: { over: 1.2, to: [9.4, .9, 2.4], fov: 62 } }),
    falls: () => ({ ...CORNER, to: [9.4, .9, 2.4], fov: 62 }),
    // Their hand on the radiator, and him on the floor behind.
    valve: () => ({ feed: 'living', at: [11.6, 1.3, 4.1], to: [10.7, .95, 2.75], fov: 62 }),
    dark: () => ({ feed: 'living', at: [10.1, 1.4, 3.95], to: [8.3, 1.2, 4.3], fov: 55 }),
    past: () => ({ feed: 'living', at: [8.95, 1.5, 3.95], to: [11.4, 1.2, 2.6], fov: 45 }),
    // Wherever in the room, or in its door, he has them.
    taken: () => ({ feed: 'living', at: [11.5, 1.45, 1.5], to: [8.9, 1.05, 3.9], fov: 58 }),
  },
  redDoor: {
    steps: () => ({ feed: 'sebi', at: [1.7, 1.6, 3.75], to: [4.6, 1.15, 4.1], fov: 50 }),
    // What he sees as he comes to the door: them, the curtain on the left and the bed on the right.
    where: () => ({ feed: 'hall', at: [5.62, 1.68, 4.45], to: [2.4, .95, 2.9], fov: 52, end: { over: 3, at: [5.02, 1.68, 4.33] } }),
    under: () => ({ feed: 'sebi', ...under(), fov: 62 }), underHush: () => ({ feed: 'sebi', ...under(), fov: 58 }), underLeaves: () => ({ feed: 'sebi', ...under(), fov: 62 }),
    behind: () => ({ feed: 'sebi', ...behind(), fov: 55 }), behindHush: () => ({ feed: 'sebi', ...behind(), fov: 50 }), behindLeaves: () => ({ feed: 'sebi', ...behind(), fov: 55 }),
    // His face, whichever of the two places he looks into.
    found: () => ({ feed: 'sebi', at: [1.7, 1.5, 3.75], to: [2.55, 1.35, 2.8], fov: 65 }),
  },
};
/** The camera of this part. The same `key`: no cut. */
export function act2Eye(it: ChaseView & { id: Act2Chase }, tick = it.at) {
  // Before the picture parts, whoever is caught is seen where they are.
  const part = it.part, eye = EYES[it.id][part](), { end } = eye;
  const u = end ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = eye.at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = eye.to.map((v, i) => mix(v, end?.to?.[i]));
  return { feed: eye.feed, key: [it.id, ...eye.at].join(), x, y, z, tx, ty, tz, fov: mix(eye.fov, end?.fov) };
}
