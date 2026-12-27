// M-166: where chase 8 is in the stairwell, and its cameras. Two shots, each one filmed scene (tools/moves/stairs): up the lower flight, and up the
// upper one onto the landing. In a scene's own metres both look along +z up the flight, z 0 is the edge of the landing above it, x to their left.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import { LANDING, STEP, WELL, type RoomId } from '../level/apartment.ts';
import { BLACK, type Act4Chase } from './chases.ts';

const HALF = (WELL.middle - LANDING.z) / 2;
/** The lower flight goes up to the half-landing, the upper one comes back to the landing: both along the middle of their half. */
export const SHOTS = {
  lower: { x: WELL.x + WELL.run, z: WELL.middle - HALF - .035, yaw: -Math.PI / 2, y: WELL.rise },
  upper: { x: WELL.x, z: WELL.middle + HALF + .035, yaw: Math.PI / 2, y: 0 },
} as const;
export type ShotName = keyof typeof SHOTS;
/** Where the server has them meanwhile: on the landing. */
export const PLACES = { you: { x: 9.2, z: 12.4, yaw: Math.PI / 2 }, him: { x: 9.2, z: 11.2, yaw: Math.PI / 2 } } as const;
export const act4 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act4Chase } => it.id === 'stairs';
export const shotNow = (part: string): ShotName => part === 'run' || part === 'choose' || part === 'dark' ? 'lower' : 'upper';
/** He has them: black. */
export const stairsBlack = (it: ChaseView | undefined, tick: number) => !!it && act4(it) && it.part === 'taken' && tick - it.at >= BLACK;

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
const LAND: Spot = [.5, .62, 2.3];
const EYES: Record<string, Eye> = {
  // From the half-landing down the flight: they come up at it, and he behind them.
  run: { key: 'lower', at: [.3, 1.35, 1.05], to: [-.05, .35, -1.6], fov: 58 },
  choose: { key: 'lower', at: [.3, 1.35, 1.05], to: [-.05, .35, -1.6], fov: 58, end: { over: .9, to: [-.05, .6, -1.2] } },
  dark: { key: 'lower', at: [.3, 1.35, 1.05], to: [-.05, .6, -1.2], fov: 58 },
  // Low on the landing, over its edge: they run up at it, trip, and are past it or down before it.
  flight: { key: 'upper', at: LAND, to: [-.02, .25, 0], fov: 52 },
  trip: { key: 'upper', at: LAND, to: [-.02, .25, 0], fov: 52, end: { over: .6, to: [0, .3, .2], fov: 46 } },
  over: { key: 'upper', at: LAND, to: [0, .3, .2], fov: 46, end: { after: .1, over: .7, to: [0, .7, -.2], fov: 50 } },
  down: { key: 'upper', at: LAND, to: [0, .3, .2], fov: 46, end: { over: .8, to: [0, .4, 0], fov: 42 } },
  flee: { key: 'upper', at: LAND, to: [0, .5, 0], fov: 50 },
  taken: { key: 'upper', at: LAND, to: [0, .4, 0], fov: 42 },
};
/** How high the steps are there: the tread under them. */
export function treadAt(shot: ShotName, x: number) { const { y } = SHOTS[shot], past = shot === 'upper' ? x - WELL.x : SHOTS.lower.x - x; return y - (past <= 0 ? 0 : Math.min(WELL.rise, STEP.rise * Math.ceil(past / STEP.run))); }
/** From a scene's own metres to the building's. */
export function inWell(shot: ShotName, x: number, z: number) { const { yaw, ...at } = SHOTS[shot], a = yaw - Math.PI, c = Math.cos(a), s = Math.sin(a); return { x: at.x + x * c + z * s, z: at.z - x * s + z * c }; }
export function stairsEye(it: ChaseView, tick = it.at) {
  const { key, at, to, fov, end } = EYES[it.part] ?? EYES.flight, u = end ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const shot = shotNow(it.part), { y } = SHOTS[shot], [ex, ey, ez] = at.map((v, i) => mix(v, end?.at?.[i])), [ax, ay, az] = to.map((v, i) => mix(v, end?.to?.[i])), eye = inWell(shot, ex, ez), aim = inWell(shot, ax, az);
  return { feed: 'hall' as RoomId, key: 'stairs:' + key, x: eye.x, y: ey + y, z: eye.z, tx: aim.x, ty: ay + y, tz: aim.z, fov: mix(fov, end?.fov) };
}
