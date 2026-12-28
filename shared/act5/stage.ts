// M-165: where chase 12 is in the flat, and its cameras. The two of them are one filmed scene (tools/moves/ankle): its middle, the held ankle, lies here.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { RoomId } from '../level/apartment.ts';
import type { Act5Chase } from './chases.ts';

/** On the floor of the hall outside the bathroom, its widest and emptiest stretch: they run out of the bathroom's door, straight on. */
export const ANKLE = { x: 5.58, z: 6.78, yaw: Math.PI } as const;
/** When a game begins it, in the ending: from so many degrees on, whoever carries the thermostat through the hall. Thrown, it goes on from `slides`; loose, they are at `runs` (the scene's metres down the hall). */
export const CLUTCH = { from: 22.5, x: .12, slides: 3, runs: 2.6 } as const;
/** Where the server has them meanwhile. */
export const PLACES = { you: { x: 5.9, z: 7.5, yaw: Math.PI }, him: { x: 6.1, z: 5.7, yaw: Math.PI } } as const;
export const act5 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act5Chase } => it.id === 'ankle';

/** From the scene's own metres (x to their left, z to the front door) to the flat's. */
export function inHall(x: number, z: number) { const a = ANKLE.yaw - Math.PI, c = Math.cos(a), s = Math.sin(a); return { x: ANKLE.x + x * c + z * s, z: ANKLE.z - x * s + z * c }; }

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** Low at the far end of the hall: they come at it out of the bathroom, go down before it, and are dragged away from it. */
const DOOR: Spot = [5.61, .62, 9.86], LOW: Spot = [5.55, .3, 9.78];
const EYES: Record<string, Eye> = {
  run: { key: 'door', at: DOOR, to: [6.16, .85, 5.34], fov: 50, end: { after: .4, over: .7, at: LOW, to: [5.92, .34, 7.73], fov: 44 } },
  // It creeps in on them as long as they think.
  held: { key: 'door', at: LOW, to: [5.92, .34, 7.73], fov: 44, end: { over: 3.4, at: [5.60, .3, 9.55], fov: 40 } },
  throw: { key: 'door', at: [5.59, .3, 9.60], to: [5.92, .3, 7.73], fov: 42 },
  keep: { key: 'door', at: [5.59, .3, 9.60], to: [5.92, .3, 7.73], fov: 42 },
  // His hand on it, from above and behind (lower, the shoe hides the fingers and one looks up into the shirt); the heel comes down across the picture.
  kick: { key: 'hand', at: [5.55, 1, 6.17], to: [5.86, .17, 6.90], fov: 42, end: { over: 1.2, to: [5.84, .15, 6.85], fov: 38 } },
  free: { key: 'door:free', at: [5.40, .42, 9.83], to: [5.96, .4, 7.43], fov: 46, end: { after: .9, over: .6, to: [5.96, .95, 7.43], fov: 52 } },
  drag: { key: 'door:drag', at: LOW, to: [5.96, .42, 7.23], fov: 46, end: { after: .7, over: .85, to: [6.03, .6, 6.65], fov: 46 } },
};
/** Seconds the picture stays at the hand once the kick was right: the heel lands and his fingers open. */
const HITS = .23;
/** The heel on his hand and their body on the floor go through the picture: from so many seconds into the part. */
export const JOLTS = { heel: .04, floor: .97 } as const;
const shakes = (s: number, size: number) => s < 0 || s > .35 ? 0 : -size * Math.sin(s * 62) * (1 - s / .35) ** 2;
export function ankleEye(it: ChaseView, tick = it.at) {
  const lands = it.part === 'free' && (tick - it.at) / HZ < HITS;
  const { key, at, to, fov, end } = lands ? { ...EYES.kick, to: EYES.kick.end!.to!, fov: EYES.kick.end!.fov!, end: undefined } : EYES[it.part] ?? EYES.held, u = end ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  const s = (tick - it.at) / HZ, jolt = it.part === 'free' ? shakes(s - JOLTS.heel, .022) : it.part === 'run' ? shakes(s - JOLTS.floor, .012) : 0;
  return { feed: 'hall' as RoomId, key: 'ankle:' + key, x, y: y + jolt, z, tx, ty: ty + jolt * .4, tz, fov: mix(fov, end?.fov) };
}
