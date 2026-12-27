// M-167: where chase 9 is in the flat, and its cameras. The player's ways through the hall are filmed ones (joints.json, `way`).
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { RoomId } from '../level/apartment.ts';
import type { RoachChase } from './chases.ts';

/** Where the server has them meanwhile: in the hall, looking to the front door. */
export const PLACE = { x: 7.9, z: 7.4, yaw: Math.PI } as const;
/** Where he piles up: before the front door, looking at them; and the second time behind them. */
export const HIM = { first: { x: 7.95, z: 9, yaw: Math.PI }, again: { x: 7.95, z: 7.05, yaw: 0 } } as const;
export const roachChase = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: RoachChase } => it.id === 'roachman';

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; /** Until this second of the part (none: to its end). */ till?: number; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
const BEHIND: Spot = [8.2, 1.5, 4.95], DOOR: Spot = [8.2, 1.52, 10.1];
const EYES: Record<string, readonly Eye[]> = {
  run: [
    { key: 'front', till: .8, at: [7.75, .55, 9.9], to: [7.95, .95, 5], fov: 46 },
    // Over their shoulder: him between them and the way out.
    { key: 'behind', at: BEHIND, to: [7.9, 1.05, 9], fov: 48, end: { after: 1, over: 1.6, to: [7.92, 1.35, 9], fov: 42 } },
  ],
  stands: [{ key: 'behind', at: BEHIND, to: [7.92, 1.35, 9], fov: 42, end: { over: 3.6, fov: 34 } }],
  light: [{ key: 'behind', till: 1.05, at: BEHIND, to: [7.92, 1.25, 9], fov: 42 }, { key: 'door', at: DOOR, to: [7.85, 1.15, 8.3], fov: 58 }],
  through: [{ key: 'behind', till: .95, at: BEHIND, to: [7.92, 1.25, 9], fov: 42 }, { key: 'door', at: DOOR, to: [7.85, 1.15, 8.3], fov: 58 }],
  brush: [{ key: 'door', at: DOOR, to: [7.85, 1.15, 8.3], fov: 58, end: { over: 2.3, to: [7.86, 1.35, 8.3] } }],
  // From behind him, through the hall.
  out: [{ key: 'hall', at: [7.72, 1.5, 5.4], to: [7.92, 1.2, 10], fov: 40 }],
  taken: [{ key: 'door', at: DOOR, to: [7.86, 1.35, 8.3], fov: 58, end: { after: .3, over: 1.1, to: [7.85, .55, 9], fov: 62 } }],
};
export function roachEye(it: ChaseView, tick = it.at) {
  const t = Math.max(0, tick - it.at) / HZ, list = EYES[it.part] ?? EYES.stands, eye = list.find((e) => e.till === undefined || t < e.till) ?? list[list.length - 1], { key, at, to, fov, end } = eye;
  const u = end ? Math.max(0, Math.min(1, (t - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  return { feed: 'hall' as RoomId, key: 'roachman:' + key, x, y, z, tx, ty, tz, fov: mix(fov, end?.fov) };
}
