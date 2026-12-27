// M-168: where chase 10 is on the stairs, and its cameras. The two of them are one filmed scene (tools/moves/rail) in metres of its own: z the way they
// run, down the last flight to the landing at home; x to their left, over the banister; y up from the landing. Its middle lies between two bars.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import { RED, WELL, type RoomId } from '../level/apartment.ts';
import type { Act4Chase } from './chases.ts';

/** The gap between the fourth and the fifth bar, on the side of the flight up. */
export const RAIL = { x: WELL.x + 1.2, z: WELL.middle - .035, yaw: Math.PI / 2 } as const;
/** Where the server has them meanwhile: on the landing, whose floor the clips count from. */
export const PLACES = { you: { x: 9.7, z: 11, yaw: Math.PI / 2 }, him: { x: 9.7, z: 12.6, yaw: Math.PI / 2 } } as const;
export const act4 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act4Chase } => it.id === 'rail';
/** From the scene's metres to the house's. */
export const onStage = (x: number, z: number) => ({ x: RAIL.x - z, z: RAIL.z + x });

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** Seconds into `run` the picture goes from the upper flight to the last one (the clip jumps there too). */
export const CUT = 1.734;
/** From the half-landing up; then from the landing at home, low, up the last flight: the banister on the right of the picture, and what is behind it. */
const ABOVE: Eye = { key: 'above', at: [.35, 2.35, -2.62], to: [.8, 2.95, -.4], fov: 52, end: { over: 1.7, to: [.75, 2.95, -1.2] } };
const LANDING: Eye = { key: 'foot', at: [-1.1, .62, 3.1], to: [-.25, 1.45, -.6], fov: 48, end: { after: .5, over: 1.2, at: [-1.08, .58, 2.95], to: [-.12, 1.1, .3], fov: 47 } };
const EYES: Record<string, Eye> = {
  // It creeps in on them as long as they think.
  held: { key: 'foot', at: [-1.08, .58, 2.95], to: [-.12, 1.1, .3], fov: 47, end: { over: 3.4, at: [-1.03, .58, 2.8], fov: 45 } },
  // The same shot goes on and creeps in: both of them fight while the ring closes.
  jump: { key: 'foot', at: [-1.03, .58, 2.8], to: [-.12, 1.1, .3], fov: 45, end: { over: 1.2, at: [-1.02, .62, 2.68], to: [-.1, 1.2, .3], fov: 45 } },
  pull: { key: 'foot', at: [-1.03, .58, 2.8], to: [-.12, 1.1, .3], fov: 45, end: { over: 1.2, at: [-1.02, .62, 2.68], to: [-.1, 1.2, .3], fov: 45 } },
  leap: { key: 'leap', at: [-1.2, .62, 3.6], to: [-.3, 1.05, .7], fov: 50, end: { over: .9, at: [-1.24, .8, 3.85], to: [-.4, 1.2, 1.5], fov: 58 } },
  down: { key: 'low', at: [-1, .42, 2.9], to: [-.2, .98, .5], fov: 48, end: { after: .1, over: 1, to: [-.2, .62, .5], fov: 41 } },
  taken: { key: 'low', at: [-1, .42, 2.9], to: [-.2, .62, .5], fov: 42, end: { over: 2.2, to: [-.15, .75, .3], fov: 38 } },
};
/** Caught: the picture goes black with the leg still in his hand (seconds into `taken`), and stays so to the end. */
const DARK = 2.1;
export const RAIL_DARK = 'rail:dark';
export function railEye(it: ChaseView, tick = it.at) {
  let sec = (tick - it.at) / HZ, eye = EYES[it.part] ?? LANDING;
  if (it.part === 'run') { eye = sec < CUT ? ABOVE : LANDING; if (sec >= CUT) sec -= CUT; }
  const { key, at, to, fov, end } = eye, u = end ? Math.max(0, Math.min(1, (sec - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i])), from = onStage(x, z), aim = onStage(tx, tz);
  // (The camera of the red door is the stairwell's as long as they climb.)
  return { feed: RED.door as RoomId, key: it.part === 'taken' && sec >= DARK ? RAIL_DARK : 'rail:' + key, x: from.x, y, z: from.z, tx: aim.x, ty, tz: aim.z, fov: mix(fov, end?.fov) };
}
