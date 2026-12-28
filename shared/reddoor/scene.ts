// M-160: the red door breaks, the turn of act 3: whoever has the thermostat steps out, the door shuts, it is quiet, one blow, and Sebi has it.
// Where and when everything in it happens, in seconds of the scene (tools/reddoor poses it, bake.ts makes the clips). Nothing before `hit` tells.
import { HZ, type Character } from '../constants.ts';
import type { ChaseScript, ChaseView } from '../chases.ts';

/** `hall`, `close`, `fall`, `run` and `floor` are cuts. From `grab` to `rip` is the tug. */
export const times = { hall: 3, shut: 4.875, hit: 8, split: 8.583333, close: 8.875, grab: 9.125, rip: 9.75, fall: 10, run: 11.625, floor: 13.125, end: 13 + 11 / 12 } as const;
/** What the clips are measured from. */
export const SPOT = { x: 6, z: 7 } as const;
/** The others, in this order (shared/snatch/story.ts `castOf`): where they stand and look (degrees, 0 is south), when they fall, where their hips
 *  come down, and how far they turn on the way. Beside the red door, down the hall, and at the corner where he runs past. */
export const PLACES = [
  { x: 5.86, z: 5.08, yaw: 333, falls: 8.75, to: [5.75, 4.1], turn: 27 },
  { x: 5.82, z: 8.95, yaw: 182, falls: 10.5, to: [5.85, 9.75], turn: -2 },
  { x: 7.42, z: 6.75, yaw: 254, falls: 12.05, to: [7.6, 6.25], turn: 100 },
] as const;
/** Where the server has them when it is over: on the floor there, yaw as the game counts it. */
export const LIE = [{ x: 6.1, z: 7.5, yaw: 0 }, ...PLACES.map(({ to: [x, z], yaw, turn }) => ({ x, z, yaw: (yaw + turn - 180) * Math.PI / 180 }))] as const;

export const ticks = (sec: number) => Math.round((sec - times.hall) * HZ);
export type BurstChase = 'burst';
/** Nobody presses anything: it is the last one of its act, and it cannot be won. */
export const BURST_CHASE: ChaseScript = { first: 'burst', caught: 'burst', parts: { burst: { do: 'watch', ticks: ticks(times.end), next: 'away' } } };
export const bursting = (it: { kind: string; id?: string } | undefined): it is ChaseView & { id: 'burst' } => it?.kind === 'chase' && it.id === 'burst';
/** The front door opens before him. */
export const FRONT_AT = 11.98;
export const second = (it: Pick<ChaseView, 'since'>, tick: number) => times.hall + Math.max(0, tick - it.since) / HZ;

type Spot = readonly [x: number, y: number, z: number];
interface Eye { from: number; key: string; at: Spot; to: Spot; fov: number }
const EYES: readonly Eye[] = [
  { from: 0, key: 'hall', at: [7.02, 1.51, 5.43], to: [5.66, 1.25, 6.43], fov: 42 },
  { from: times.close, key: 'grab', at: [6.44, 1.4, 5.14], to: [5.56, 1.3, 6.22], fov: 47 },
  { from: times.fall, key: 'fall', at: [6.32, 1.22, 4.3], to: [5.6, .98, 6.7], fov: 50 },
  { from: times.run, key: 'run', at: [7.8, 1.32, 4.86], to: [8, .83, 7.6], fov: 64 },
  { from: times.floor, key: 'floor', at: [6.56, .86, 7.3], to: [5.95, .45, 7.9], fov: 50 },
];
/** With somebody beside the door: from the end of the corridor, both of them and the door between. */
const BOTH: Eye = { from: 0, key: 'hall', at: [7.72, 1.5, 5.74], to: [5.7, 1.16, 5.84], fov: 42 };
export function burstEye(it: ChaseView, tick: number) {
  const t = second(it, tick), eye = EYES.findLast(({ from }) => t >= from)!, { key, at: [x, y, z], to: [tx, ty, tz], fov } = eye === EYES[0] && (it.cast?.length ?? 1) > 1 ? BOTH : eye;
  return { feed: 'hall' as const, key: 'burst:' + key, x, y, z, tx, ty, tz, fov };
}
/** Whose clip: the carrier's, or that of a place. */
export const CLIP_OF = ['Carry', 'First', 'Second', 'Third'] as const;
export const roleOf = (cast: readonly Character[], who: Character) => CLIP_OF[cast.indexOf(who)];
