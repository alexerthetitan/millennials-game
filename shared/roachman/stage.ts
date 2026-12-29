// M-167: where chase 9 is in the flat, and its cameras. The player's ways through the hall are filmed ones (joints.json, `way`).
import { HZ, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { RoomId } from '../level/apartment.ts';
import type { RoachChase } from './chases.ts';

/** Where the server has them meanwhile: in the hall, looking to the front door. */
export const PLACE = { x: 7.9, z: 7.4, yaw: Math.PI } as const;
/** Where whoever he got lies: what they carried falls there. */
export const FELL = { x: 7.9, z: 9 } as const;
/** Out on the landing: as far as the last picture has them. */
export const ENDS = { x: 7.87, z: 13.02 } as const;
/** When it begins, in ticks after the padlock is open: `after` it for whoever heads for the front door (M-105b's cockroaches over the face are
 *  gone by then), but whoever goes out past `door` (metres) at once, whichever way they look, or they would be out (M-185). `apart`: then so long after the
 *  last scare is enough, not the whole minute. `sebi`: his warning on the stairs comes no sooner than that after it. */
export const STARTS = { after: 6 * HZ, door: 9.2, apart: 20 * HZ, sebi: 15 * HZ } as const;
/** On the way out: in the front half of the hall and looking to the door. */
export const leaves = ({ x, z, yaw }: { x: number; z: number; yaw: number }) => {
  const dx = 8.1 - x, dz = 10.2 - z;
  return z > 5 && (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / Math.hypot(dx, dz) > .6;
};
/** Where he piles up: before the front door, looking at them; and the second time behind them. */
export const HIM = { first: { x: 7.9, z: 8.75, yaw: Math.PI }, again: { x: 7.82, z: 7.05, yaw: 0 } } as const;
export const roachChase = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: RoachChase } => it.id === 'roachman';

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; /** Until this second of the part (none: to its end). */ till?: number; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
const BEHIND: Spot = [7.6, 1.55, 5.2], DOOR: Spot = [8.2, 1.52, 10.1], OVER: Spot = [8.08, 1.32, 8.75];
const EYES: Record<string, readonly Eye[]> = {
  run: [
    { key: 'front', till: .8, at: [7.75, .55, 9.9], to: [7.95, .95, 5], fov: 46 },
    { key: 'behind', till: 1.8, at: BEHIND, to: [8.02, 1.1, 8.75], fov: 46 },
    // From before their feet up at him (the tallest one's jacket comes to 7.45).
    { key: 'him', at: [7.68, .5, 7.5], to: [7.92, 1.2, 8.75], fov: 76, end: { over: 1.3, to: [7.92, 1.5, 8.75], fov: 72 } },
  ],
  // Over their shoulder: him between them and the way out.
  stands: [{ key: 'behind', at: BEHIND, to: OVER, fov: 42, end: { over: 3.6, fov: 36 } }],
  light: [{ key: 'behind', till: 1.03, at: BEHIND, to: OVER, fov: 40 }, { key: 'door', at: DOOR, to: [7.85, 1.15, 8.3], fov: 58 }],
  through: [{ key: 'behind', till: 1.06, at: BEHIND, to: OVER, fov: 40 }, { key: 'door', at: DOOR, to: [7.85, 1.15, 8.3], fov: 58 }],
  brush: [{ key: 'door', at: DOOR, to: [7.85, 1.15, 8.3], fov: 58, end: { over: 2.3, to: [7.86, 1.35, 8.3] } }],
  // M-198: over the friend's shoulder: his back, and behind him whoever is at the door.
  beam: [{ key: 'behind', at: BEHIND, to: OVER, fov: 42, end: { over: 1.2, fov: 38 } }],
  shone: [{ key: 'behind', at: BEHIND, to: OVER, fov: 38 }],
  // From behind him, through the hall.
  out: [{ key: 'hall', at: [7.72, 1.5, 6.3], to: [7.9, 1.25, 10], fov: 46 }],
  taken: [{ key: 'door', at: DOOR, to: [7.86, 1.35, 8.3], fov: 58, end: { after: .75, over: .9, to: [7.85, .55, 9], fov: 62 } }],
};
/** Metres the camera at the door is higher than for Alex: as they come to it, and once they bend over the last ones (under Rada's hat brim). */
const HIGHER: Partial<Record<Character, readonly [number, number]>> = { rada: [.17, 0], marica: [.14, 0] };
/** Where that camera goes while they brush: down before Rada, so that his face is seen under the hat; wider before Marica, whose hands are lower. It starts there when they are caught. */
const UNDER: Partial<Record<Character, { at: Spot; to: Spot; fov: number; over: number }>> = {
  rada: { at: [8.05, .85, 10], to: [7.9, 1.54, 9.4], fov: 62, over: 2.1 }, marica: { at: [8.2, 1.64, 10.15], to: [8.005, 1.3, 9.4], fov: 66, over: .9 },
};
/** The door camera's aim, brought near to the face: the same picture, but it stays on the face as the camera sinks. */
const NEAR: Spot = [8.064, 1.376, 9.4];
export function roachEye(it: ChaseView, tick = it.at) {
  const t = Math.max(0, tick - it.at) / HZ, list = EYES[it.part] ?? EYES.stands, own = list.find((e) => e.till === undefined || t < e.till) ?? list[list.length - 1], face = UNDER[it.who];
  const eye: Eye = face && it.part === 'brush' ? { ...own, to: NEAR, end: face } : face && it.part === 'taken' ? { ...own, ...face, end: { ...own.end!, at: own.at } } : own, { key, at, to, fov, end } = eye;
  const u = end ? Math.max(0, Math.min(1, (t - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  // Face to face at the door: up with the taller ones, or their heads are cut off. (Down again with whoever falls.)
  const [high, low] = key === 'door' && HIGHER[it.who] || [0, 0], up = it.part === 'taken' ? low : it.part === 'brush' ? high + (low - high) * k : high;
  return { feed: 'hall' as RoomId, key: 'roachman:' + key, x, y: y + up, z, tx, ty: ty + up * (it.part === 'taken' ? 1 - k : 1), tz, fov: mix(fov, end?.fov) };
}
/** He is far from the film's light in the shots through the hall: so much brighter there, or he is black before a dark door. */
export const shines = (key: string) => key.endsWith('behind') || key.endsWith('hall') ? 2.4 : 1;
