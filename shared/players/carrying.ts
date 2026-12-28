// M-145: he takes them onto his shoulder and carries them off (as in Dead by Daylight). Two filmed bodies on one anchor, his right shoulder:
// the lift, then a walk that goes round for as long as it is wanted. Everything is worked out from a time and a place, nothing is kept: a page
// that comes in late, or slow motion, draws the same picture. Another clip can be laid on either body (a stagger, a struggle): they go with his
// shoulder wherever it takes it (`rides`, shared/world.ts). And they can be let go at any moment, from exactly where they hang.
import type { Character } from '../constants.ts';
import type { Catching } from './catching.ts';
import { ASIDE, LOOP, SHOULDER, SPEED, UP } from './carry/table.ts';
import { SHOULDER_UP, SHOULDER_WALK, shoulderClip, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** Where the film stands on the floor: its 0, about where his feet are as he comes up to them, and the way he looks and goes. */
export interface CarryStand { x: number; z: number; yaw: number }
type Place = { x: number; z: number; yaw: number };
/** Seconds of the lift; after them he walks. */
export const LIFTED = UP;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A point of the film on the floor of the house. */
const lay = (on: CarryStand, x: number, z: number) => { const s = Math.sin(on.yaw - Math.PI), c = Math.cos(on.yaw - Math.PI); return { x: on.x + x * c + z * s, z: on.z - x * s + z * c }; };

/** Where the film's 0 has gone by `t` seconds: he walks out of the lift. */
export function carriedOn(on: CarryStand, t: number): CarryStand { const w = Math.max(0, t - UP); return { ...lay(on, ASIDE * w, SPEED * w), yaw: on.yaw }; }
/** His shoulder (and so their belly) at `t`: metres in the world, up from the floor. */
export function shoulderAt(who: Character, on: CarryStand, t: number): readonly [number, number, number] | undefined {
  const table = SHOULDER[who], { list, at } = t < UP ? { list: table?.up, at: Math.max(0, t) * 30 } : { list: table?.walk, at: (t - UP) % LOOP * 30 };
  if (!list) return undefined;
  const i = Math.min(list.length - 2, Math.floor(at)), k = at - i, [x, y, z] = list[i].map((v, n) => v + (list[i + 1][n] - v) * k), p = lay(carriedOn(on, t), x, z);
  return [p.x, y, p.z];
}

export function createCarrying(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** One body as filmed at `t`, for somebody the snapshot has standing at `body`. */
  const pose = (who: Catcher, victim: Character, t: number, on: CarryStand, body: Place): SlapPose | undefined => {
    const name = t < UP ? SHOULDER_UP : SHOULDER_WALK, mine = clip(who, who === 'sebi' ? shoulderClip(name, victim) : name), from = carriedOn(on, t);
    return mine && { clip: mine, t: t < UP ? Math.max(0, t) : (t - UP) % LOOP, weight: 1, x: from.x - body.x, z: from.z - body.z, turn: wrap(on.yaw - body.yaw), whole: true };
  };
  return {
    pose,
    /** Both of them `t` seconds after he bends down to them. `over`: other clips on top of his body and of theirs; `held`: 1 on his shoulder,
     *  less as they come off it. */
    at(victim: Character, t: number, on: CarryStand, sebi: Place, you: Place, { over, held = 1 }: { over?: { sebi?: SlapPose; caught?: SlapPose }; held?: number } = {}): Catching | undefined {
      const his = pose('sebi', victim, t, on, sebi), theirs = pose(victim, victim, t, on, you), rides = shoulderAt(victim, on, t);
      return his && theirs && { victim, sebi: over?.sebi ? { ...his, over: over.sebi } : his, caught: over?.caught ? { ...theirs, over: over.caught } : theirs, ...(rides ? { rides: { at: rides, weight: held } } : {}) };
    },
    /** Let go at `t`: their body as it hung there, standing still in the house. Lay it as `over` on what comes next and take its weight down. */
    letGo: (victim: Character, t: number, on: CarryStand, you: Place, weight = 1): SlapPose | undefined => { const it = pose(victim, victim, t, on, you); return it && { ...it, weight }; },
  };
}
