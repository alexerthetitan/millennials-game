// M-168: where chase 10 is on the stairs, and its cameras. The two of them are one filmed scene (tools/moves/rail) in metres of its own: z the way they
// run, down the last flight to the landing at home; x to their left, over the banister; y up from the landing. Its middle lies between two bars.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import { RED, STEP, WELL, type RoomId } from '../level/apartment.ts';
import type { RailChase } from './chases.ts';

/** The gap between the fourth and the fifth bar, on the side of the flight up. */
export const RAIL = { x: WELL.x + 1.2, z: WELL.middle - .035, yaw: Math.PI / 2 } as const;
/** Where the server has them meanwhile: on the landing, whose floor the clips count from. */
export const PLACES = { you: { x: 9.7, z: 11, yaw: Math.PI / 2 }, him: { x: 9.7, z: 12.6, yaw: Math.PI / 2 } } as const;
export const railChase = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: RailChase } => it.id === 'rail';
/** From the scene's metres to the house's. */
export const onStage = (x: number, z: number) => ({ x: RAIL.x - z, z: RAIL.z + x });

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** Seconds into `run` the picture goes from the upper flight to the last one (the clip jumps there too). */
export const CUT = 1.7;
/** From the half-landing up; then from the floor of the landing at home up the last flight: so low that nothing of him is seen before he comes up beside it. */
const ABOVE: Eye = { key: 'above', at: [.35, 2.35, -2.62], to: [.8, 3.1, -.4], fov: 60, end: { over: 1.7, to: [.75, 3.15, -1] } };
const LANDING: Eye = { key: 'foot', at: [-.25, .27, 3.7], to: [-.3, 1.92, -.6], fov: 47, end: { after: .72, over: .65, at: [.48, .42, 3.43], to: [-.4, 1.23, .36], fov: 50 } };
/** From the half-landing below, up his flight: how they land and run on down, their legs in sight, and he behind them. */
const BELOW: Record<string, Eye> = {
  vault: { key: 'below', at: [1.25, -.6, -2.62], to: [.6, -.12, -.4], fov: 64, end: { after: .15, over: .7, to: [.66, -.58, -.8], fov: 75 } },
  up: { key: 'below', at: [1.25, -.6, -2.62], to: [.5, .02, -.2], fov: 58, end: { after: .2, over: 1.2, to: [.5, -.42, -.7], fov: 68 } },
};
/** Seconds into the part the picture goes there. */
const DOWN: Record<string, number> = { vault: 1.13, up: 2.3 };
const EYES: Record<string, Eye> = {
  // The same shot goes on and creeps in: the arm, the stumble, his face and theirs.
  trip: { key: 'foot', at: [.48, .42, 3.43], to: [-.4, 1.23, .36], fov: 50, end: { over: .5, at: [.62, .5, 2.95], to: [.24, .93, .5], fov: 61 } },
  // From the other side of the railing's end: the foot, his head, and the way over him.
  kick: { key: 'over', at: [.72, 1.2, 3.7], to: [.1, 1.12, .5], fov: 51 },
  vault: { key: 'over', at: [.72, 1.2, 3.7], to: [.1, 1.12, .5], fov: 51, end: { over: .8, at: [.62, 1.75, 4], to: [.36, .92, .1], fov: 62 } },
  fall: { key: 'low', at: [-1.15, .85, 3.95], to: [-.15, .85, .9], fov: 46, end: { over: .7, at: [-1.12, .9, 3.95], to: [-.12, .5, 1], fov: 44 } },
  // From his side, on the hit itself: the sole and his face, the post beside them. It goes down with him; meanwhile they get to their feet.
  stomp: { key: 'him', at: [1.15, .95, 2.75], to: [.47, .68, .6], fov: 24, end: { after: .3, over: .5, to: [1.05, -.05, .4], fov: 37 } },
  // They get up where they fell, and go round the railing's end.
  up: { key: 'low', at: [-1.12, .9, 3.95], to: [-.3, .45, 1.6], fov: 50, end: { after: .5, over: 1.2, at: [-1.05, 1.25, 4], to: [.15, .6, 1.4], fov: 56 } },
  taken: { key: 'low', at: [-1.12, .9, 3.95], to: [-.12, .5, 1], fov: 44, end: { over: 2.4, at: [-1.12, 1.1, 3.98], to: [.12, .42, 1.7], fov: 50 } },
};
/** Caught: black once he has the ankle and hauls them back by it (seconds into `taken`), and to the end. */
const DARK = 3.2;
/** Away: black for the last half second, in ticks into the part. */
const GONE: Record<string, number> = { taken: DARK * HZ, vault: 40, up: 74 };
export const railBlack = (it: ChaseView | undefined, tick: number) => !!it && railChase(it) && tick - it.at >= (GONE[it.part] ?? Infinity);
/** The stairwell's lamp in this chase: its timer waits. */
export const railLamp = (it: Pick<ChaseView, 'id'> | undefined) => it && railChase(it) ? 1 : undefined;
/** The tread under a spot of the house, for their shadows. `first`: the upper flight, before the cut. */
export function railFloor(x: number, z: number, first: boolean) {
  const past = x - WELL.x, h = past <= 0 ? 0 : Math.min(WELL.rise, STEP.rise * Math.ceil(past / STEP.run));
  return first ? WELL.storey - h : z < WELL.middle ? h : -h;
}
export function railEye(it: ChaseView, tick = it.at) {
  let sec = (tick - it.at) / HZ, eye = EYES[it.part] ?? LANDING;
  if (it.part === 'run') { eye = sec < CUT ? ABOVE : LANDING; if (sec >= CUT) sec -= CUT; }
  else if (sec >= DOWN[it.part]) { eye = BELOW[it.part]; sec -= DOWN[it.part]; }
  const { key, at, to, fov, end } = eye, u = end ? Math.max(0, Math.min(1, (sec - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i])), from = onStage(x, z), aim = onStage(tx, tz);
  // (The camera of the red door is the stairwell's as long as they climb.)
  return { feed: RED.door as RoomId, key: 'rail:' + key, x: from.x, y, z: from.z, tx: aim.x, ty, tz: aim.z, fov: mix(fov, end?.fov) };
}
