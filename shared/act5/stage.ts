// M-165: where chase 12 is in the flat, and its cameras. The two of them are one filmed scene (tools/moves/ankle): its middle, the held ankle, lies here.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { RoomId } from '../level/apartment.ts';
import type { Act5Chase } from './chases.ts';

/** On the floor of the entrance hall, between the living room's door and the shoe cupboard, where the hall is widest and empty, and the way both of them look: to the front door. */
export const ANKLE = { x: 7.62, z: 5.3, yaw: Math.PI + 1.5 * Math.PI / 180 } as const;
/** Where the server has them meanwhile. */
export const PLACES = { you: { x: 7.85, z: 6.1, yaw: Math.PI }, him: { x: 7.92, z: 4.3, yaw: Math.PI } } as const;
export const act5 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act5Chase } => it.id === 'ankle';

/** From the scene's own metres (x to their left, z to the front door) to the flat's. */
export function inHall(x: number, z: number) { const a = ANKLE.yaw - Math.PI, c = Math.cos(a), s = Math.sin(a); return { x: ANKLE.x + x * c + z * s, z: ANKLE.z - x * s + z * c }; }

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** Low in the hall, looking back from the front door's side: they come at it, go down before it, and are dragged away from it. */
const DOOR: Spot = [7.87, .62, 8.40], LOW: Spot = [7.80, .3, 8.33];
const EYES: Record<string, Eye> = {
  run: { key: 'door', at: DOOR, to: [7.87, .85, 3.85], fov: 50, end: { after: .75, over: .7, at: LOW, to: [7.92, .34, 6.25], fov: 44 } },
  // It creeps in on them as long as they think.
  held: { key: 'door', at: LOW, to: [7.92, .34, 6.25], fov: 44, end: { over: 3.4, at: [7.82, .3, 8.10], fov: 40 } },
  throw: { key: 'door', at: [7.82, .3, 8.15], to: [7.92, .3, 6.25], fov: 42 },
  keep: { key: 'door', at: [7.82, .3, 8.15], to: [7.92, .3, 6.25], fov: 42 },
  // His hand on it, from above and behind (lower, the shoe hides the fingers and one looks up into the shirt); the heel comes down across the picture.
  kick: { key: 'hand', at: [7.36, 1, 4.75], to: [7.76, .17, 5.43], fov: 42, end: { over: 1.2, to: [7.76, .15, 5.40], fov: 35 } },
  free: { key: 'door:free', at: [7.66, .42, 8.40], to: [7.92, .4, 5.95], fov: 46, end: { after: .6, over: .6, to: [7.92, .95, 5.95], fov: 52 } },
  drag: { key: 'door:drag', at: LOW, to: [7.90, .42, 5.75], fov: 46, end: { after: .8, over: 1.4, to: [7.89, .7, 4.85], fov: 46 } },
};
export function ankleEye(it: ChaseView, tick = it.at) {
  const { key, at, to, fov, end } = EYES[it.part] ?? EYES.held, u = end ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  return { feed: 'hall' as RoomId, key: 'ankle:' + key, x, y, z, tx, ty, tz, fov: mix(fov, end?.fov) };
}
