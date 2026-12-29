// M-192: Sebi over the Santas as their film ends (tools/santas/feast.ts, sebi.glb), worked out by every screen from the snapshot; from his first step on
// his own legs have him again.
import { HZ, TICK_MS } from '../constants.ts';
import type { Catching } from '../players/catching.ts';
import type { SlapClip } from '../players/slaps.ts';
import type { Snapshot } from '../protocol.ts';
import { FEAST } from './after.ts';

const OUT = .35;
const FACE = { horror_stare: 1, brows_possessed: .8, eyes_wide: .5, smile_big: .5, snarl: .3 } as const;
export function createFeastBodies(clip: (who: 'sebi', name: string) => SlapClip | undefined) {
  let t: number | undefined, last = 0, seen = { tick: -1, now: 0, at: 0 };
  return (state: Snapshot, now: number): Catching | undefined => {
    const it = state.phase === 'playing' ? state.sebi?.feast : undefined, moves = it && clip('sebi', 'Feast');
    if (!it || !moves) { t = undefined; seen.tick = -1; return undefined; }
    // Between two of the server's ticks it goes on.
    const ran = seen.at + Math.max(0, now - seen.now) / TICK_MS, off = state.tick - ran;
    seen = { tick: state.tick, now, at: seen.tick < 0 || Math.abs(off) > 1.5 ? state.tick : ran + off * .05 };
    const at = (seen.at - it.since) / HZ, dt = Math.max(0, now - last) / 1000;
    last = now;
    // When somebody comes close he gets up sooner: quicker, not from one picture to the next.
    t = t === undefined || Math.abs(at - t) > 2.5 ? at : at > t ? Math.min(at, t + dt * 3) : t;
    const weight = Math.max(0, Math.min(1, 1 - (t - FEAST.fades) / OUT));
    if (!weight) return undefined;
    return { sebi: { clip: moves, t: Math.max(0, Math.min(FEAST.long - .001, t)), weight, x: 0, z: 0, turn: 0, whole: true, face: FACE } };
  };
}
