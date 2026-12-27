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
export const CUT = 1.7;
/** From the half-landing up; then from the floor of the landing at home up the last flight: so low that nothing of him is seen before he comes up beside it. */
const ABOVE: Eye = { key: 'above', at: [.35, 2.35, -2.62], to: [.8, 3.1, -.4], fov: 60, end: { over: 1.7, to: [.75, 3.15, -1] } };
const LANDING: Eye = { key: 'foot', at: [-.25, .27, 3.7], to: [-.3, 1.65, -.6], fov: 47, end: { after: .3, over: 1.1, at: [-.2, .27, 3.45], to: [-.85, 1.25, .3], fov: 50 } };
const EYES: Record<string, Eye> = {
  // The same shot goes on and creeps in: the arm, the stumble, his face and theirs.
  trip: { key: 'foot', at: [-.2, .27, 3.45], to: [-.85, 1.25, .3], fov: 50, end: { over: .8, at: [-.16, .32, 3.15], to: [-.95, 1.3, .45], fov: 54 } },
  // From the other side of the railing's end: the foot, his head, and the way over him.
  kick: { key: 'over', at: [.72, 1.2, 3.7], to: [.1, 1.12, .5], fov: 51 },
  vault: { key: 'over', at: [.72, 1.2, 3.7], to: [.1, 1.12, .5], fov: 51, end: { over: .3, at: [.7, 1.35, 3.95], to: [.2, 1.12, .3], fov: 62 } },
  fall: { key: 'low', at: [-1.15, .85, 3.95], to: [-.15, .85, .9], fov: 46, end: { over: .7, at: [-1.12, .9, 3.95], to: [-.12, .5, 1], fov: 44 } },
  stomp: { key: 'low', at: [-1.12, .9, 3.95], to: [-.12, .5, 1], fov: 44, end: { over: .5, at: [-1.05, .9, 3.8], fov: 40 } },
  // (Him alone, as he goes down: meanwhile they get to their feet.)
  him: { key: 'him', at: [1.25, .85, 2.9], to: [1.12, .38, .4], fov: 38, end: { over: .6, to: [1.12, -.08, .4] } },
  taken: { key: 'low', at: [-1.12, .9, 3.95], to: [-.12, .5, 1], fov: 44, end: { over: 1.4, at: [-1.15, 1.05, 3.98], to: [0, .5, 1.5], fov: 50 } },
};
/** Seconds into `stomp` the picture goes over to him. */
const HIM = .5;
/** Caught: the picture goes black while he drags them off (seconds into `taken`), and stays so to the end. */
const DARK = 2.75;
export const RAIL_DARK = 'rail:dark';
export function railEye(it: ChaseView, tick = it.at) {
  let sec = (tick - it.at) / HZ, eye = EYES[it.part] ?? LANDING;
  if (it.part === 'run') { eye = sec < CUT ? ABOVE : LANDING; if (sec >= CUT) sec -= CUT; }
  if (it.part === 'stomp' && sec >= HIM) { eye = EYES.him; sec -= HIM; }
  const { key, at, to, fov, end } = eye, u = end ? Math.max(0, Math.min(1, (sec - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i])), from = onStage(x, z), aim = onStage(tx, tz);
  // (The camera of the red door is the stairwell's as long as they climb.)
  return { feed: RED.door as RoomId, key: it.part === 'taken' && sec >= DARK ? RAIL_DARK : 'rail:' + key, x: from.x, y, z: from.z, tx: aim.x, ty, tz: aim.z, fov: mix(fov, end?.fov) };
}
