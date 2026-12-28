// M-128: the short struggle: he has them by the arm and they tear at it. All of it is filmed: one man dragging another by the arm (his
// clips Pull_* and PullVictim) is wound on when they miss, a real step nearer to where he wants them, and back when they press in
// time, a step away from him; then they sit back into it over bent knees and tear loose (Tug), and stumble off backwards (Reel, both
// from the pull at the thermostat, M-115a). Worked out by every screen for itself from the snapshot.
import { TICK_MS, type Character } from '../constants.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { farther } from '../level/struggle.ts';
import type { ChaseView } from '../chases.ts';
import type { Catching } from './catching.ts';
import { PULLED_CLIP, PULLER_CLIP, REEL_CLIP, pullClip, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** Seconds of the filmed drag, by how far they have got (-1 to 2): both have their feet on the floor there. And so far he drags them off,
 *  `short` where there is less floor. */
export const AT = [2.7, 2.04, 1.45, 1.3], OFF = 3.25, SHORT = 2.95;
/** Seconds from one of these to the next, and of film a second as he drags them off. */
const STEPS = .5, DRAGS = .8;
/** Seconds of Tug: low over the bent knees; and the arm is out of his hand. */
const BRACED = .08, TORN = .36;
/** Seconds of the escape: the heave; from when his fingers open and how long that takes, then his palm comes off their arm, outward, and
 *  only then the hand goes back to the film, or their arm would turn up through his fingers; and they go over into the steps back. */
const HEAVE = .3, SLIPS = .12, OPENS = .08, LIFTS = [.06, .14, .13] as const, LEAVES = [.18, .22] as const, STUMBLE = .4, OVER = .2;
/** Seconds of the drag again: he is pulled along by the heave, then falls a step back with nothing in his hand. */
const DRAWN = 1.2, FALLS = 1.55;
/** Those two clips as they lie over the drag: turned so far from the way they were filmed, and moved (metres of the model, its left and its
 *  front) so that their arm stays where he holds it. The steps back begin on the foot the other clip has put down. */
const TURN = 55 * Math.PI / 180, BRACE = [.05, -.85] as const, STEP = [.35, -.08] as const;
/** He stands so much nearer than filmed (the same axes): his arm is short. */
export const HIM = [.08, -.08] as const;
/** Metres the heave throws him back, or his empty hand would stay where their body still is. */
const THROWN = .18;
/** Where his hand closes on the forearm, from elbow to wrist; how far round it his palm is (his own wrist allows little else); and how far
 *  over it his knuckles go, so that the fingers come round. */
const WRIST = .86, ROUND = 130 * Math.PI / 180, PAST = .045;
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const turned = (x: number, z: number, a = TURN) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)] as const;
/** The clip turned round the model's own middle and moved over its floor. */
function laid(clip: SlapClip, [dx, dz]: readonly [number, number]): SlapClip {
  const s = Math.sin(TURN / 2), c = Math.cos(TURN / 2);
  return clip.map((track) => track.bone !== 'Hips' ? track : { ...track, at: (t) => {
    const v = track.at(t);
    if (track.what === 'position') { const [x, z] = turned(v[0], v[2]); return [x + dx, v[1], z + dz]; }
    return [c * v[0] + s * v[2], c * v[1] + s * v[3], c * v[2] - s * v[0], c * v[3] - s * v[1]];
  } });
}
/** Their other arm stays out for balance: in the film of the pull it comes over the held one, sleeve in sleeve, and hides his hand. */
const oneArm = (clip: SlapClip) => clip.filter((track) => !/^Right(Shoulder|UpperArm|LowerArm|Hand)$/.test(track.bone));
const kept = new WeakMap<SlapClip, SlapClip>();
const once = (clip: SlapClip, by: readonly [number, number]) => { let it = kept.get(clip); if (!it) kept.set(clip, it = laid(by === BRACE ? oneArm(clip) : clip, by)); return it; };
const REELS = (([x, z]) => [x + BRACE[0], z + BRACE[1]] as const)(turned(...STEP));

/** Where the part before this one left them, for a page that did not see it. */
function reached(it: ChaseView) {
  let when = AT[1], brace = 0, far = 1;
  for (const { hit, said, at } of it.before ?? []) if (hit !== undefined && !(hit && far === 3)) {
    far = farther(far, hit);
    const k = smooth((it.at - (said ?? at)) * TICK_MS / 1000 / STEPS);
    when += (AT[far] - when) * k; brace += (Number(far === 3) - brace) * k;
  }
  return { when, brace };
}
export function createStruggling(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let part = '', since = 0, began = 0, last: { when: number; brace: number } | undefined, from = { when: AT[1], brace: 0 }, broke: number | undefined;
  /** When each press was first seen here: a pull begins at its beginning, however late the word of it comes. */
  const seen = new Map<number, number>();
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'struggle' ? state.moment : undefined;
    const { sebi } = state, you = it && at(it.who), his = it && clip('sebi', pullClip(it.who)), theirs = it && clip(it.who, PULLED_CLIP), tug = it && clip(it.who, PULLER_CLIP), reel = it && clip(it.who, REEL_CLIP);
    if (!it?.stand || !sebi || !you || !his || !theirs || !tug || !reel) { part = ''; last = broke = undefined; return undefined; }
    // (`at` and `since` go on together while the chase waits for a phone that is away: the same part still.)
    const key = it.part + (it.at - it.since), fresh = part !== key;
    if (fresh) { part = key; seen.clear(); from = last ?? (it.part === 'held' ? { when: AT[1], brace: 0 } : reached(it)); }
    if (fresh || began !== it.at) { const was = since; began = it.at; since = now - (state.tick - it.at) * TICK_MS; if (!fresh && broke !== undefined) broke += since - was; }
    const t = (now - since) / 1000, effort = state.calm ? .4 : 1;
    let { when, brace } = from;
    if (it.part === 'held') {
      let far = 1;
      const go = (to: number, start: number) => { const k = smooth((t - start) / STEPS); when += (AT[to] - when) * k; brace += (Number(to === 3) - brace) * k; };
      broke = undefined;
      for (const mark of it.marks ?? []) if (mark.hit !== undefined) {
        const said = ((mark.said ?? mark.at) - it.at) * TICK_MS / 1000, its = Math.round((mark.at - it.at) * 100);
        if (!seen.has(its)) seen.set(its, t - said < .3 ? Math.max(t, said) : said);
        const start = seen.get(its)!;
        if (mark.hit && far === 3) broke = since + start * 1000;
        else go(far = farther(far, mark.hit), start);
      }
    } else if (it.part === 'taken') {
      const end = it.stand.short ? SHORT : OFF, u = Math.max(0, t - .1);
      when = Math.max(when, Math.min(end, when + DRAGS * (u - .15 * (1 - Math.exp(-u / .15)))));
      brace *= 1 - smooth(t / .3);
    } else broke ??= since + ((it.before?.at(-1)?.said ?? it.at) - it.at) * TICK_MS;
    last = { when, brace };
    // Torn loose, `e` seconds ago: from wherever they were they sit back into it first.
    const e = broke === undefined ? 0 : Math.max(0, (now - broke) / 1000);
    if (broke !== undefined) {
      brace += (1 - brace) * smooth(e / .2);
      const drawn = when + (DRAWN - when) * smooth(e / HEAVE);
      when = drawn + (FALLS - drawn) * smooth((e - HEAVE) / .45);
    }
    // (They ease out of the strain: stopped dead, the arms jump.)
    const strains = (Math.sin(now / 90) * .008 + Math.sin(now / 210) * .02) * effort * (broke !== undefined ? 1 - smooth(e / .15) : it.part === 'held' ? 1 : 1 - smooth(t / .15));
    const pulls = e < HEAVE ? BRACED + (TORN - BRACED) * (e / HEAVE) ** 2 : Math.min(it.stand.short ? .5 : .9, TORN + 1.2 * (e - HEAVE));
    const off = it.stand.short ? 0 : smooth((e - STUMBLE) / OVER);
    const on = it.stand, sin = Math.sin(on.yaw), cos = Math.cos(on.yaw);
    // (A body at yaw 0 looks along -z: the model's left and front, turned round.)
    const pose = (mine: SlapClip, body: Intent, [x, z]: readonly [number, number]): SlapPose => ({ clip: mine, t: when + strains, weight: 1, x: on.x - x * cos - z * sin - body.x, z: on.z + x * sin - z * cos - body.z, turn: wrap(on.yaw - body.yaw), whole: true });
    const over = brace > 0 ? { clip: once(tug, BRACE), t: Math.max(0, pulls + strains * 1.5), weight: brace, x: 0, z: 0, turn: 0, rise: .12 * brace * (1 - brace),
      ...off > 0 ? { over: { clip: once(reel, REELS), t: e - STUMBLE, weight: off, x: 0, z: 0, turn: 0 } } : {} } satisfies SlapPose : undefined;
    return { victim: it.who, sebi: pose(his, sebi, [HIM[0], HIM[1] + THROWN * smooth((e - SLIPS) / .25)]), caught: { ...pose(theirs, you, [0, 0]), ...over ? { over } : {} }, clasp: { along: WRIST, round: ROUND, past: PAST, closed: 1 - .4 * smooth((e - SLIPS) / OPENS) - .6 * smooth((e - SLIPS - LEAVES[0]) / LEAVES[1]), away: LIFTS[2] * smooth((e - SLIPS - LIFTS[0]) / LIFTS[1]) } };
  };
}
