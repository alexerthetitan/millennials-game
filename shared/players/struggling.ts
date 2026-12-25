// M-128: the short struggle: he has them by the arm (his filmed pull, the clips Pull_* and PullVictim, stopped where his hand is on the
// arm) and they tear at it: every press in time jerks them away from him, every miss brings them nearer. Worked out by every screen for
// itself from the snapshot.
import { TICK_MS, type Character } from '../constants.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from './catching.ts';
import { PULLED_CLIP, pullClip, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** Seconds of the clips: his hand is on the arm from 1 to 1.7; here he holds, and to here he drags them off. */
const HOLD = 1.32, OFF = 1.72;
/** Metres they get away at each press in time, and lose at each miss. */
const TEAR = .1, LOSE = .06;
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A jerk `t` seconds after it began: there in .1 s, back in .4. */
const jerk = (t: number) => t < 0 || t > .5 ? 0 : t < .1 ? smooth(t / .1) : 1 - smooth((t - .1) / .4);

export function createStruggling(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let part = '', since = 0;
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'struggle' ? state.moment : undefined;
    const { sebi } = state, you = it && at(it.who), his = it && clip('sebi', pullClip(it.who)), theirs = it && clip(it.who, PULLED_CLIP);
    if (!it?.stand || !sebi || !you || !his || !theirs) { part = ''; return undefined; }
    if (part !== it.part + it.at) { part = it.part + it.at; since = now - (state.tick - it.at) * TICK_MS; }
    const t = (now - since) / 1000, effort = state.calm ? .4 : 1;
    let pull = 0, near = 0;
    for (const mark of it.marks ?? []) if (mark.hit !== undefined) { const j = jerk(t - ((mark.said ?? mark.at) - it.at) * TICK_MS / 1000); if (mark.hit) pull += j; else near += j; }
    // (Still on its way when the picture goes.)
    const off = Math.min(1, t / 1.35), taken = it.part === 'taken' ? off * off * (1.5 - .5 * off) : 0, loose = it.part === 'loose' ? smooth(t / .3) : 0;
    const shiver = (Math.sin(t * 11) * .012 + Math.sin(t * 6.3) * .018) * effort * (1 - taken) * (1 - loose);
    const when = HOLD + shiver - .14 * pull + .1 * near + (OFF - HOLD) * taken - .2 * loose, away = TEAR * pull - LOSE * near + .4 * loose;
    const on = it.stand, back = { x: Math.sin(on.yaw), z: Math.cos(on.yaw) };
    const pose = (mine: SlapClip, body: Intent, by: number): SlapPose => ({ clip: mine, t: when, weight: 1, x: on.x + back.x * by - body.x, z: on.z + back.z * by - body.z, turn: wrap(on.yaw - body.yaw), whole: true });
    return { victim: it.who, sebi: pose(his, sebi, .3 * away - .25 * loose), caught: pose(theirs, you, away) };
  };
}
