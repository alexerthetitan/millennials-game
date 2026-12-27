// M-165: where chase 12 is in the flat, and its cameras. The two of them are one filmed scene (tools/moves/ankle): its middle, the held ankle, lies here.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { RoomId } from '../level/apartment.ts';
import type { Act5Chase } from './chases.ts';

/** On the floor of the entrance hall, beside the way into the kitchen, and the way both of them look: to the front door, a little aslant, so that both fit beside each other. */
export const ANKLE = { x: 7.68, z: 6.95, yaw: Math.PI + 7 * Math.PI / 180 } as const;
/** Where the server has them meanwhile. */
export const PLACES = { you: { x: 7.95, z: 7.7, yaw: Math.PI }, him: { x: 8, z: 5.9, yaw: Math.PI } } as const;
export const act5 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act5Chase } => it.id === 'ankle';

/** From the scene's own metres (x to their left, z to the front door) to the flat's. */
export function inHall(x: number, z: number) { const a = ANKLE.yaw - Math.PI, c = Math.cos(a), s = Math.sin(a); return { x: ANKLE.x + x * c + z * s, z: ANKLE.z - x * s + z * c }; }

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** Low before the front door: they come at it, go down before it, and are dragged away from it. */
const DOOR: Spot = [7.93, .62, 10.05], LOW: Spot = [7.86, .3, 9.98];
const EYES: Record<string, Eye> = {
  run: { key: 'door', at: DOOR, to: [7.93, .85, 5.5], fov: 50, end: { after: .75, over: .7, at: LOW, to: [7.98, .34, 7.9], fov: 44 } },
  // It creeps in on them as long as they think.
  held: { key: 'door', at: LOW, to: [7.98, .34, 7.9], fov: 44, end: { over: 3.4, at: [7.88, .3, 9.75], fov: 40 } },
  throw: { key: 'door', at: [7.88, .3, 9.8], to: [7.98, .3, 7.9], fov: 42 },
  keep: { key: 'door', at: [7.88, .3, 9.8], to: [7.98, .3, 7.9], fov: 42 },
  // His hand on it, from above and behind (lower, the shoe hides the fingers and one looks up into the shirt); the heel comes down across the picture.
  kick: { key: 'hand', at: [7.42, 1, 6.4], to: [7.82, .17, 7.08], fov: 42, end: { over: 1.2, to: [7.82, .15, 7.05], fov: 35 } },
  free: { key: 'door:free', at: [7.72, .42, 10.05], to: [7.98, .4, 7.6], fov: 46, end: { after: .6, over: .6, to: [7.98, .95, 7.6], fov: 52 } },
  drag: { key: 'door:drag', at: LOW, to: [7.96, .42, 7.4], fov: 46, end: { after: .8, over: 1.4, to: [7.95, .7, 6.5], fov: 46 } },
};
export function ankleEye(it: ChaseView, tick = it.at) {
  const { key, at, to, fov, end } = EYES[it.part] ?? EYES.held, u = end ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  return { feed: 'hall' as RoomId, key: 'ankle:' + key, x, y, z, tx, ty, tz, fov: mix(fov, end?.fov) };
}
