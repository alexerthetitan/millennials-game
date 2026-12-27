// M-131: where the chased player and Sebi are in every part of act 2's chases, where the coffee table goes, and the cameras. The server
// walks them along these ways (server/act2.ts), so every screen draws the same with the movements they always have; the clips of the
// filmed version come on top. Metres on the plan. The cameras follow the rules of number 6 (docs/cards/M-131-act2.md).
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import { doors, furniture, RED, type Point, type RoomId } from '../level/apartment.ts';
import { fromNook, nookOf } from '../level/hiding.ts';
import { story, type Act2Chase } from './chases.ts';

/** Be at `x`, `z` this many seconds into the part. */
export type Leg = readonly [seconds: number, x: number, z: number];
export interface Way {
  legs?: readonly Leg[];
  /** What they turn to once they are there (`from`, seconds: not before). */
  look?: Point & { from?: number };
  /** Sebi: a mistake here he hears: he turns to this. */
  hears?: Point;
  /** Sebi: the mistakes bring him nearer here. */
  nearer?: true;
}
/** `far`: before the first part. `hides`: the hiding place they slip into, at so many seconds. */
export interface Scene { room: RoomId; you: Point & { yaw: number }; him: Point & { yaw: number }; parts: Readonly<Record<string, { you?: Way; him?: Way; hides?: { spot: string; at: number } }>> }

const redDoor = (() => { const { box } = doors.find((d) => d.id === RED.door)!; return { x: box.x + box.w / 2, z: box.z + box.d / 2 }; })();
/** In front of the living room's radiator, at the end with the knob (shared/heaters.ts). */
export const VALVE = { x: 11.02, z: 2.9 }, GLASS = { x: 11.82, z: 2.85 }, KNOB = [11.765, .735, 3.2] as const;
/** On either side of the coffee table: between it and the sofa, and before the television. */
export const NORTH = { x: 10.05, z: 1.33 }, SOUTH = { x: 10.05, z: 2.62 };
/** Where the filmed dive would begin, and which way it goes: over the table from the sofa's side. */
export const DIVE = { x: 10.05, z: .72, yaw: Math.PI + .12 };
/** Where he stands in front of the bed (first a little further off), in front of the curtain, and with his face at the cloth. */
const BED = { x: 2.88, z: 3.92 }, NIGH = { x: 2.95, z: 4 }, CURTAIN = { x: 2.4, z: 2.96 }, CLOTH = { x: 2.08, z: 2.94 };
/** Behind the curtain, between it and the wall. */
export const POCKET = { x: 1.1, z: 2.65 };
/** Where they lie under the bed; he bends down to it a little sideways, so that his face comes to the middle. */
const LAIR = { x: 2.9, z: 2.5 }, ASKEW = { x: 2.72, z: 2.5 };
/** Found there, he stops so far from it: his hands reach the rest. */
export const FOUND: Readonly<Record<string, Point & { far: number; look: Point }>> = { foundUnder: { ...LAIR, far: 1.27, look: ASKEW }, foundLow: { ...LAIR, far: 1.27, look: ASKEW }, foundBehind: { ...POCKET, far: 1.12, look: POCKET } };
/** His way out again, from his room into the hall. */
const OUT = [4.35, 4.3] as const, HALL = [5.45, 4.35] as const;

export const SCENES: Record<Act2Chase, Scene> = {
  race: { room: 'living', you: { x: 5.55, z: 8.6, yaw: Math.PI }, him: { x: 5.95, z: 10.15, yaw: 0 }, parts: {
    // As fast as they really run: slower, their legs walk.
    seen: { you: { legs: [[.35, 5.55, 8.6], [1, 5.58, 7.55]] }, him: { legs: [[1, 5.93, 9.5]] } },
    run: { you: { legs: [[.75, 6.15, 6.2], [1.1, 6.5, 5.6], [1.75, 7.7, 5.42], [2.05, 7.92, 4.95], [2.3, 7.95, 4.55]] }, him: { legs: [[1.25, 6.15, 6.4], [1.6, 6.5, 5.75], [2.15, 7.4, 5.66], [2.6, 7.8, 5.4]], nearer: true } },
    // Round behind the table; he stops across from them.
    into: { you: { legs: [[.4, 8.1, 4.05], [.85, 8.95, 2.9], [1.25, 9.15, 1.6], [1.4, 9.4, 1.33], [1.7, NORTH.x, NORTH.z]], look: SOUTH }, him: { legs: [[.75, 7.95, 4.6], [1.05, 8.3, 3.9], [1.75, SOUTH.x, 2.75]], look: NORTH } },
    circle: { you: { look: SOUTH }, him: { legs: [[.45, 10.65, 2.74], [.9, 10.65, 2.74], [1.25, 9.35, 2.72]], look: NORTH } },
    // Half round, each one way.
    lap: { you: { legs: [[.35, 11, 1.4], [.8, 11, 2.5], [1.15, SOUTH.x, SOUTH.z]], look: NORTH }, him: { legs: [[.3, 9.2, 2.6], [.55, 9.15, 1.6], [.7, 9.4, NORTH.z], [1, NORTH.x, NORTH.z]], look: SOUTH } },
    // Right into him; and back.
    wrong: { you: { legs: [[.3, 9.4, 1.35], [.6, 9.4, 1.35], [1.1, 11, 1.4], [1.5, 11, 2.5], [1.85, SOUTH.x, SOUTH.z]], look: NORTH }, him: { legs: [[.3, 9.1, 2.45], [.5, 9.1, 2.1], [.8, 9.1, 2.1], [1.1, 9.15, 1.5], [1.25, 9.4, NORTH.z], [1.6, NORTH.x, NORTH.z]], look: SOUTH } },
    fake: { you: { look: NORTH }, him: { look: SOUTH } },
    round: { you: { legs: [[1.1, SOUTH.x, SOUTH.z], [1.4, 9.15, 2.6], [1.8, 9.15, 1.4], [2.1, NORTH.x, NORTH.z], [2.45, 11, 1.4], [2.85, 11, 2.5], [3.15, SOUTH.x, SOUTH.z]], look: NORTH }, him: { legs: [[1, NORTH.x, NORTH.z], [1.35, 11, 1.4], [1.75, 11, 2.5], [2.1, SOUTH.x, SOUTH.z], [2.4, 9.15, 2.6], [2.8, 9.15, 1.4], [3.1, NORTH.x, NORTH.z]], look: SOUTH } },
    // Out of his way, and he comes flying.
    leap: { you: { legs: [[.24, SOUTH.x, SOUTH.z], [.52, 10.98, 2.55]], look: { x: 9.9, z: 2.6 } }, him: { look: SOUTH } },
    valve: { you: { legs: [[.2, VALVE.x, VALVE.z]], look: GLASS }, him: {} },
    flee: { you: { look: { x: 9.7, z: 3.2 } }, him: {} },
    out: { you: { legs: [[.2, 10.6, 2.62], [.7, 9.1, 2.62], [1.2, 8.2, 3.8], [1.45, 7.95, 4.6], [1.8, 7.6, 5.4]] }, him: {} },
    taken: {},
  } },
  redDoor: { room: 'sebi', you: { x: 2.9, z: 4.1, yaw: -Math.PI / 2 }, him: { x: 5.9, z: 5.6, yaw: 0 }, parts: {
    steps: { you: { look: { x: 4.8, z: 4.3 } }, him: { legs: [[1.3, 5.85, 4.55], [2, 5.6, 4.36]] } },
    where: { you: { look: { x: 4.8, z: 4.3 } }, him: { legs: [[3, 5.02, 4.33]], nearer: true } },
    dive: { you: { legs: [[.55, 2.9, 3.1]] }, him: { legs: [[.8, 5.02, 4.33]] } },
    // Hidden a tick after the cut: the picture before it still has them.
    under: { hides: { spot: 'sebiBed', at: .05 }, him: { legs: [[.7, 5.02, 4.33], [1.4, OUT[0], OUT[1]], [2.7, 3.35, 3.8], [3, NIGH.x, NIGH.z], [5.2, NIGH.x, NIGH.z], [6, BED.x, BED.z]], look: { ...redDoor, from: 3.2 }, hears: LAIR } },
    // He turns round to where they are.
    underHush: { him: { look: ASKEW } },
    underStare: { him: { look: ASKEW } },
    underLeaves: { him: { legs: [[1, BED.x, BED.z], [2.35, ...OUT], [3.1, ...HALL]], look: redDoor } },
    slip: { you: { legs: [[.9, 1.6, 2.75]] }, him: { legs: [[.9, 5.02, 4.33]] } },
    behind: { hides: { spot: 'sebiCurtain', at: .05 }, him: { legs: [[.7, 5.02, 4.33], [1.3, OUT[0], OUT[1]], [2.8, 2.65, 3.08], [3.1, CURTAIN.x, CURTAIN.z]], look: POCKET } },
    // A step nearer.
    behindHush: { him: { legs: [[.45, CLOTH.x, CLOTH.z]], look: POCKET } },
    behindStare: { him: { look: POCKET } },
    behindLeaves: { him: { legs: [[.35, CLOTH.x, CLOTH.z], [1.95, ...OUT], [2.6, ...HALL]], look: redDoor } },
    foundUnder: {}, foundLow: {}, foundBehind: {},
  } },
};

/** So much nearer he is for every step he has come closer (metres), and never nearer than this before he has them. */
export const NEARER = .3, APART = .8, REACH = .75, GRABS = .88;
/** In the race he has nobody in the living room before he is through its door, here: his arm would go through the wall beside it. */
export const INSIDE = { x: 7.98, z: 4.28 };

export const act2 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act2Chase } => it.id in SCENES;

/** The coffee table's piece of furniture; the model keeps it apart from the rest of the room under this name. */
export const COFFEE_TABLE = 'coffeeTable';
/** Lying on it (looked up each time: the layout may move the piece). */
export function onCoffeeTable(p: Point & { y: number }) {
  const { x, z, w, d } = furniture.find((f) => f.id === COFFEE_TABLE)!.box;
  return p.y > .3 && p.x > x && p.x < x + w && p.z > z && p.z < z + d;
}
/** The middle of its edge towards the television, and the top of that. */
export const tableEdge = () => { const { box } = furniture.find((f) => f.id === COFFEE_TABLE)!; return { y: .46, z: box.z + box.d - .04 }; };
/** The coffee table: how far it jumps as they feign to shove it (metres), at a tick of the scene. It stays where it is. */
export function tableAt(it: ChaseView, tick: number): Point {
  const t = it.id === 'race' && (it.part === 'leap' || it.part === 'round') ? (tick - it.at) / HZ : 0, k = t > .16 && t < .4 ? Math.sin((t - .16) / .24 * Math.PI) : 0;
  return { x: 0, z: -.045 * k };
}
/** What lies on it stays there. */
export const sweptOff = (_it: ChaseView, _tick: number) => ({ far: 0, down: 0 });

/** He runs past them, or stands before them, and does not see them: his head follows nobody. */
export const unseeing = (it: ChaseView) => it.id === 'redDoor' && !it.part.startsWith('found');

/** The picture is what he sees: he himself is not in it. */
export const hisEyes = (it: ChaseView) => it.id === 'redDoor' && it.part === 'where';
/** Whoever hides is in the picture all the same. */
/** Going in under or behind it, a tick before they are hidden: the camera is already where they are. */
export const goesIn = (it: ChaseView) => it.id === 'redDoor' && (it.part === 'under' || it.part === 'behind');
export const seenHiding = (it: ChaseView) => it.id === 'redDoor' && ['behindHush', 'behindStare', 'behindLeaves'].includes(it.part);
/** The edge of the cloth nearest to him in the shots from behind it; and how it goes aside in his hands, so many seconds after he is there. */
export const EDGE = { x: 1.42, z: 2.56 } as const;
const TEAR = { from: .5, over: .45 } as const;
export const tears = (t: number) => {
  const part = (from: number, over: number) => { const u = Math.max(0, Math.min(1, (t - from) / over)); return u * u * (3 - 2 * u); };
  // It comes to his hand a little as that shuts on it, then goes as far as the arm does: he keeps hold of it.
  return { x: 0, z: .1 * part(.34, .16) - .32 * part(TEAR.from, TEAR.over) };
};
/** Where the cloth hangs for a camera that sees somebody behind it: metres from its own place, and turned (about its middle). From behind,
 *  its edge is in the picture; from the side it stands a little open to the camera, or it would be a post. `t`: seconds he has been at it. */
export function clothAt(it: ChaseView, t = 0): { x: number; z: number; turn: number } | undefined {
  if (it.id !== 'redDoor') return undefined;
  if (it.part === 'behind' || it.part === 'foundBehind') return { x: .3, z: -.33 + (it.part === 'behind' ? 0 : tears(t).z), turn: 0 };
  return seenHiding(it) ? { x: .32, z: 0, turn: .6 } : undefined;
}

/** A camera, and where it is after `over` seconds of the part. */
type Spot = readonly [x: number, y: number, z: number];
interface Eye { feed: RoomId; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number }; /** It goes down with somebody, as somebody holding it would. */ sinks?: { after: number; over: number; by: number }; /** After that: he has hold of them, and pulls. */ pulled?: { after: number; over: number; by: Spot } }
const under = () => { const nook = nookOf('sebiBed')!, at = fromNook(nook, 0, nook.out + .25); return { at: [at.x, .13, at.z] as const, to: [at.x, .16, at.z + 1.5] as const }; };
const ALONG = (): Eye => ({ feed: 'sebi', at: [1.45, 1.54, 3.7], to: [1.52, 1.45, 2.65], fov: 54 });
const LOW = (): Eye => ({ feed: 'sebi', ...under(), fov: 62 }), HIGH = (): Spot => { const [x, , z] = under().at; return [x, .4, z + .9]; };
/** Beside the edge of the curtain (`clothAt`), against the wall. */
const behind = () => { const nook = nookOf('sebiCurtain')!, at = fromNook(nook, nook.side, nook.out - .08), out = fromNook(nook, nook.side, nook.out + 1.3); return { at: [at.x, 1.52, at.z] as const, to: [out.x, 1.58, out.z] as const }; };
const CORRIDOR: Eye = { feed: 'hall', at: [5.45, 1.5, 4.95], to: [5.95, 1.1, 8.5], fov: 50 };
/** He has them, close, from the side: against the wall (the shot of the dark goes on, nearer), behind the table, in the middle of the room. */
const HAS = {
  wall: { feed: 'living', at: [8.05, 1.4, 2.6], to: [8.35, 1.2, 4.6], fov: 55, end: { over: .8, to: [8.45, 1.3, 4.45], fov: 42 } },
  table: { feed: 'living', at: [10.4, 1.45, 2.85], to: [9.55, .9, 1.4], fov: 56, end: { over: .5, to: [9.55, 1.34, 1.4], fov: 52 } },
  // On their way round it.
  round: { feed: 'living', at: [11.2, 1.45, 3.4], to: [9.75, 1.2, 2.4], fov: 54, end: { over: 1, fov: 46 } },
  room: { feed: 'living', at: [9.75, 1.4, 4.4], to: [8.2, 1.2, 4.05], fov: 52, end: { over: 1, fov: 44 } },
} satisfies Record<string, Eye>;
const HIGHER = { at: [7.45, 2.2, 3.9] as Spot, to: [10.1, .45, 1.95] as Spot, fov: 58 };
const ROUND = (): Eye => ({ feed: 'living', ...HIGHER }), SIDE = (): Eye => ({ feed: 'living', at: [7.35, 1.2, 2.15], to: [10.05, .85, 2], fov: 50 }), KNOBS = (): Eye => ({ feed: 'living', at: [11.62, 1.7, 4.2], to: [10.4, .82, 2.95], fov: 70 });
const EYES: Record<Act2Chase, Record<string, () => Eye>> = {
  race: {
    // It turns after them as they come round the corner.
    seen: () => CORRIDOR, run: () => ({ ...CORRIDOR, end: { after: .85, over: 1, to: [7.9, 1.15, 5.2], fov: 58 } }), 
    // From the far corner: both come in and round the table.
    into: () => ({ feed: 'living', at: [11.65, 1.5, .95], to: [9, .85, 3], fov: 62, end: { after: .6, over: 1.1, to: [9.6, .8, 2.3], fov: 68 } }),
    // Over their shoulder: which way does he come?
    circle: () => ({ feed: 'living', at: [9.2, 1.72, .32], to: [9.85, .98, 2.7], fov: 62 }),
    // From above the door: the table, and the two of them round it.
    lap: ROUND, wrong: ROUND, round: () => ({ ...SIDE(), end: { after: .95, over: .01, ...HIGHER } }),
    // From the side: he on the left, they on the right, the table between.
    fake: SIDE, leap: () => ({ ...SIDE(), end: { after: .3, over: .9, to: [10.15, .85, 2.35], fov: 56 } }),
    // Their hand on the radiator, and him on the floor behind.
    valve: KNOBS, flee: KNOBS,
    out: () => ({ feed: 'living', at: [11.6, 1.45, 1.2], to: [9.5, .7, 3.1], fov: 62, end: { over: 1.3, to: [8.7, .85, 3.7] } }),
    taken: () => HAS.wall,
  },
  redDoor: {
    steps: () => ({ feed: 'sebi', at: [1.9, 1.6, 3], to: [4.6, 1.15, 4.2], fov: 50 }),
    // What he sees as he comes to the door: them, the curtain on the left and the bed on the right.
    where: () => ({ feed: 'hall', at: [5.3, 1.68, 4.42], to: [2.45, .95, 2.85], fov: 54, end: { over: 3, at: [5.02, 1.68, 4.33] } }),
    // From the other end of the bed, low: they go down towards it, and he is on his way in the door behind.
    dive: () => ({ feed: 'sebi', at: [1.3, .95, 3.3], to: [3.4, .62, 3.15], fov: 62 }),
    // It looks up as he comes down to it.
    under: () => LOW(), underHush: () => ({ ...LOW(), end: { after: .2, over: .8, to: HIGH(), fov: 68 } }), underStare: () => ({ ...LOW(), to: HIGH(), fov: 68 }), underLeaves: () => ({ ...LOW(), to: HIGH(), fov: 68, end: { after: .5, over: .9, to: LOW().to, fov: 62 } }),
    foundLow: () => ({ ...LOW(), to: HIGH(), fov: 68, pulled: { after: 1.6, over: .4, by: [.03, .06, .2] } }),
    foundUnder: () => ({ ...LOW(), end: { after: .3, over: .6, to: HIGH(), fov: 68 }, pulled: { after: 1.6, over: .4, by: [.03, .06, .2] } }),
    slip: () => ({ feed: 'sebi', at: [3.3, 1.45, 1.9], to: [1.7, 1.05, 3.1], fov: 58 }),
    behind: () => ({ feed: 'sebi', ...behind(), fov: 58 }),
    // Along the curtain: the cloth between the two faces.
    behindHush: ALONG, behindStare: ALONG, behindLeaves: ALONG,
    // Back against the wall, as his hands come in.
    foundBehind: () => { const { at, to } = behind(); return { feed: 'sebi', at, to, fov: 58, end: { after: .1, over: .5, to: [to[0], 1.4, to[2]], fov: 64 } }; },
  },
};
/** The camera of this part. The same `key`: no cut. */
export function act2Eye(it: ChaseView & { id: Act2Chase }, tick = it.at, you?: Point) {
  // Before the picture parts, whoever is caught is seen where they are.
  const part = it.part, eye: Eye = part === 'taken' && you ? HAS[you.z < 2.9 && you.z > 1.5 ? 'round' : you.z < 2.9 ? 'table' : you.z > 4.1 ? 'wall' : 'room'] : EYES[it.id][part](), { end } = eye;
  const u = end ? Math.max(0, Math.min(1, (story(it, (tick - it.at) / HZ) - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = eye.at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = eye.to.map((v, i) => mix(v, end?.to?.[i]));
  const { pulled, sinks } = eye, d = sinks ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - sinks.after) / sinks.over)) : 0, low = (sinks?.by ?? 0) * d * d * (3 - 2 * d), p = pulled ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - pulled.after) / pulled.over)) ** 2 : 0, [px, py, pz] = pulled?.by ?? [0, 0, 0];
  return { feed: eye.feed, key: [it.id, ...eye.at].join(), x: x + px * p, y: y + py * p - low, z: z + pz * p, tx: tx + px * p, ty: ty + py * p - low, tz: tz + pz * p, fov: mix(eye.fov, end?.fov) };
}
