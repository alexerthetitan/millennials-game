// M-160: who does what in the red door's scene, worked out by every screen for itself from the snapshot: the clips are baked
// (tools/reddoor/bake.ts), all on one clock and measured from one place, so that his hands are on the case wherever it is.
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { Catching } from '../players/catching.ts';
import { createClips, fetchClips } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { bursting, roleOf, second, SPOT, times } from './scene.ts';
import box from './box.json' with { type: 'json' };

type File = Character | `sebi_${Character}`;
const FILES: Record<File, string> = {
  alex: new URL('./moves/alex.glb', import.meta.url).href, sebi_alex: new URL('./moves/sebi_alex.glb', import.meta.url).href,
  klax: new URL('./moves/klax.glb', import.meta.url).href, sebi_klax: new URL('./moves/sebi_klax.glb', import.meta.url).href,
  marica: new URL('./moves/marica.glb', import.meta.url).href, sebi_marica: new URL('./moves/sebi_marica.glb', import.meta.url).href,
  rada: new URL('./moves/rada.glb', import.meta.url).href, sebi_rada: new URL('./moves/sebi_rada.glb', import.meta.url).href,
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface BurstScene extends Catching { victim: Character; others: ReadonlyMap<Character, SlapPose>; /** Seconds of the scene. */ t: number; /** He is through the door. */ out: boolean;
  /** The thermostat: where, and turned how (a quaternion). It is in the picture until he is gone with it. */ stat?: { at: readonly number[]; turn: readonly number[] } }

export function createBurstBodies() {
  const { want, clip } = createClips<File>((file) => fetchClips(FILES[file]), 'no clips for the red door');
  let seen = { tick: -1, now: 0 };
  /** Seconds of the scene; undefined: it is not on. Between two of the server's ticks it goes on. */
  function time(state: Snapshot, now: number) {
    const it = state.phase === 'playing' && bursting(state.moment) ? state.moment : undefined;
    if (!it) return undefined;
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    return Math.min(times.end, second(it, state.tick + (it.waits ? 0 : Math.max(0, Math.min(1, (now - seen.now) / TICK_MS)))));
  }
  return { want(who: Character) { want(who); want(`sebi_${who}`); }, time, update(state: Snapshot, now: number, drawn: (who: Character) => Intent | undefined): BurstScene | undefined {
    const t = time(state, now), it = state.moment, { sebi } = state;
    if (t === undefined || !bursting(it) || !sebi) return undefined;
    const cast = it.cast ?? [it.who];
    const pose = (of: ReturnType<typeof clip>, body: Intent | undefined): SlapPose | undefined => of && body && { clip: of, t: t - times.hall, weight: 1, x: SPOT.x - body.x, z: SPOT.z - body.z, turn: wrap(Math.PI - body.yaw), whole: true };
    const his = pose(clip(`sebi_${it.who}`, 'Burst'), sebi), caught = pose(clip(it.who, 'Carry'), drawn(it.who));
    if (!his || !caught) return undefined;
    const others = new Map<Character, SlapPose>();
    for (const who of cast) if (who !== it.who) { const theirs = pose(clip(who, roleOf(cast, who)), drawn(who)); if (theirs) others.set(who, theirs); }
    const way = (box.of as Record<Character, number[][]>)[it.who], at = (t - times.hall) * box.fps, n = Math.min(way.length - 2, Math.floor(at)), k = Math.min(1, at - n), a = way[n], b = way[n + 1];
    // (Two frames of a turn are near enough to go straight from one to the other.)
    const near = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1, mixed = a.map((v, i) => v + (b[i] * (i > 2 ? near : 1) - v) * k);
    return { victim: it.who, sebi: his, caught, others, t, out: t >= times.split, ...(t < times.floor ? { stat: { at: mixed.slice(0, 3), turn: mixed.slice(3) } } : {}) };
  } };
}
/** Ticks of the server's clock at a second of the scene. */
export const tickAt = (since: number, sec: number) => since + Math.round((sec - times.hall) * HZ);
