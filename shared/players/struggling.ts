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
/** He is pulled along by this much of it: less, and his arm is too short for his hand to stay where it holds. */
const ALONG = .9;
/** Metres they get away at each press in time, and lose at each miss. */
const TEAR = .12, LOSE = .05;
/** And how far the filmed pull goes back and on with it, in its own seconds: further, and his hand no longer fits their arm. */
const BACKWARD = .06, ONWARD = .015;
/** Where his hand closes on the forearm, from elbow to wrist: further up it is too thick for his fingers to come round. */
const WRIST = .78;
/** He stands this far to his side of the filmed grip (DRAG more as he drags them off), and his palm this far round the arm: straight ahead of them his forearm would twist too far. */
const ASIDE = -.15, DRAG = .13, ROUND = -15 * Math.PI / 180;
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A jerk `t` seconds after it began: there in .24 s (two bodies are heavy), back in .5. */
const UP = .24, BACK = .5;
const jerk = (t: number) => t < 0 || t > UP + BACK ? 0 : t < UP ? smooth(t / UP) : 1 - smooth((t - UP) / BACK);

export function createStruggling(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let part = '', since = 0, began = 0, was: { when: number; away: number } | undefined, left = { when: 0, away: 0 };
  /** When each press was first seen here: a jerk begins at its beginning, however late the word of it comes. */
  const seen = new Map<number, number>();
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'struggle' ? state.moment : undefined;
    const { sebi } = state, you = it && at(it.who), his = it && clip('sebi', pullClip(it.who)), theirs = it && clip(it.who, PULLED_CLIP);
    if (!it?.stand || !sebi || !you || !his || !theirs) { part = ''; was = undefined; return undefined; }
    // (`at` and `since` go on together while the chase waits for a phone that is away: the same part still.)
    const key = it.part + (it.at - it.since), fresh = part !== key;
    if (fresh) { part = key; seen.clear(); }
    if (fresh || began !== it.at) { began = it.at; since = now - (state.tick - it.at) * TICK_MS; }
    const t = (now - since) / 1000, effort = state.calm ? .4 : 1;
    let pull = 0, near = 0;
    for (const mark of it.marks ?? []) if (mark.hit !== undefined) {
      const said = ((mark.said ?? mark.at) - it.at) * TICK_MS / 1000;
      const its = mark.at - it.at;
      if (!seen.has(its)) seen.set(its, t - said < .3 ? Math.max(t, said) : said);
      const j = jerk(t - seen.get(its)!); if (mark.hit) pull += j; else near += j;
    }
    // (Still on its way when the picture goes. Loose: his fingers open first, then the arm goes.)
    const off = Math.min(1, t / 1.35), taken = it.part === 'taken' ? off * off * (1.5 - .5 * off) : 0, loose = it.part === 'loose' ? smooth((t - .12) / .48) : 0;
    const shiver = (Math.sin(t * 11) * .012 + Math.sin(t * 6.3) * .018) * effort * (1 - taken) * (1 - loose);
    let when = HOLD + shiver - BACKWARD * pull + ONWARD * near + (OFF - HOLD) * taken - .2 * loose, away = TEAR * pull - LOSE * near + .4 * loose;
    // From one part to the next they go on from where they were drawn.
    if (fresh) left = was ? { when: was.when - when, away: was.away - away } : { when: 0, away: 0 };
    const rest = 1 - smooth(t / .4);
    when += left.when * rest; away += left.away * rest;
    was = { when, away };
    const on = it.stand, back = { x: Math.sin(on.yaw), z: Math.cos(on.yaw) };
    const pose = (mine: SlapClip, body: Intent, by: number): SlapPose => ({ clip: mine, t: when, weight: 1, x: on.x + back.x * by - body.x, z: on.z + back.z * by - body.z, turn: wrap(on.yaw - body.yaw), whole: true });
    const aside = ASIDE - (it.part === 'taken' ? DRAG * smooth(t / .35) : 0), held = pose(his, sebi, ALONG * away - (.13 + .4 * ALONG) * loose);
    return { victim: it.who, sebi: { ...held, x: held.x + back.z * aside, z: held.z - back.x * aside }, caught: pose(theirs, you, away), clasp: { along: WRIST, round: ROUND, closed: 1 - smooth(t / .24) * Number(it.part === 'loose') } };
  };
}
