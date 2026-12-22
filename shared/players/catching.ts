// M-061: how Sebi's slap looks, worked out by every screen for itself from the snapshot: both clips on one clock from the catch,
// whoever he caught drawn with their back to him, he himself drawn a little nearer or further. Nobody really moves or turns.
import { CATCH_SLAP, HZ, TICK_MS, type Character } from '../constants.ts';
import { move } from '../level/motion.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { CATCH_CLIP } from './catch/table.ts';
import { CAUGHT_CLIP, catchClip, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

const { hit, end, distance } = CATCH_CLIP;
/** Seconds: in, gone when it is broken off, and turned and in place by (the wind-up). */
const FADE_IN = .12, BREAK = .1, PLACED = .35;
/** From here on the ear's pose comes in, or the sweater's. */
const OVER = CATCH_SLAP.ticks / HZ;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };

/** 0 to 1: how much of the slide and the turns there is `t` seconds after the catch. */
export const placed = (t: number) => t < OVER ? smooth(t / Math.min(PLACED, hit)) : 1 - smooth((t - OVER) / (end - OVER));

/** Where he is drawn from where he stands, and the way both of them look at the hit. */
export function lineUpCatch(victim: Character, sebi: Intent, at: Intent, closed: string[]) {
  const dx = at.x - sebi.x, dz = at.z - sebi.z, far = Math.hypot(dx, dz);
  const yaw = far > .05 ? Math.atan2(-dx, -dz) : sebi.yaw, by = Math.max(-CATCH_SLAP.slide, Math.min(CATCH_SLAP.slide, far - distance[victim]));
  const to = move(sebi, -Math.sin(yaw) * by, -Math.cos(yaw) * by, closed);
  return { x: to.x - sebi.x, z: to.z - sebi.z, yaw };
}

export interface Catching { victim: Character; sebi: SlapPose; caught: SlapPose }
export function createCatching(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let it: { victim: Character; tick: number; since: number; cut?: number; line?: ReturnType<typeof lineUpCatch>; his?: number; theirs?: number } | undefined;
  /** The turn to `want`, the shortest way at first and then on round the same side, whichever way they really turn meanwhile. */
  const round = (was: number | undefined, want: number, real: number) => was === undefined ? wrap(want - real) : was + wrap(want - real - was);
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const slap = state.phase === 'playing' ? state.sebi?.slap : undefined, { sebi } = state;
    if (slap && (it?.tick !== slap.tick || it.victim !== slap.victim)) it = { ...slap, since: now - (state.tick - slap.tick) * TICK_MS };
    if (!it) return undefined;
    if (!slap) it.cut ??= now;
    const t = Math.max(0, (now - it.since) / 1000), left = it.cut === undefined ? 1 : 1 - (now - it.cut) / 1000 / BREAK, you = at(it.victim);
    const give = clip('sebi', catchClip(it.victim)), take = clip(it.victim, CAUGHT_CLIP);
    if (t >= end || left <= 0 || !sebi || !you || !give || !take) { if (!slap) it = undefined; return undefined; }
    // Once it is over they walk off: he is let go from where he was drawn last.
    if (!it.line || t < OVER) it.line = lineUpCatch(it.victim, sebi, you, state.closed);
    it.his = round(it.his, it.line.yaw, sebi.yaw);
    it.theirs = round(it.theirs, it.line.yaw, you.yaw);
    const weight = Math.min(1, t / FADE_IN, (end - t) / (end - OVER)) * left, k = placed(t) * left;
    return {
      victim: it.victim,
      sebi: { clip: give, t, weight, x: it.line.x * k, z: it.line.z * k, turn: it.his * k, whole: true },
      caught: { clip: take, t, weight, x: 0, z: 0, turn: it.theirs * k, whole: true },
    };
  };
}
/** A friend's slap that is just fading out, and his over it. */
export const over = (under: SlapPose | undefined, top: SlapPose): SlapPose => !under ? top
  : { ...under, x: under.x + top.x, z: under.z + top.z, turn: under.turn + top.turn, whole: true, over: top };
