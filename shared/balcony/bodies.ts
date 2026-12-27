// M-164: the filmed movements on the balcony (tools/moves/balcony.mjs), over the run they always have: they push the pane aside and climb out,
// hang under the sill by both hands, one slips and comes up again or does not; he looks out over them. Worked out by every screen for itself
// from the snapshot. Where the two stand, the cameras, the pane: stage.ts.
import { TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Grasp } from '../characters/arms.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import { BALCONY_CLIPS, DOOR, type Catcher, type SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { GAP, PANE, paneAt, RAIL } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const NONE: SlapPose = { clip: [], t: 0, weight: 0, x: 0, z: 0, turn: 0 };
/** Where the climbing man's clip begins (metres), how fast it goes, and how much higher the sill is than his bar. */
const CLIMB = { x: .7, z: GAP + .06, speed: 1.3, higher: .1 } as const;
/** BalconyHang: seconds of it, and how it lies under the rail. One hand (`one`), both (`both`); swinging from `swings`, still from `still` to `till`. */
const HANG = { x: -.66, one: .22, both: .85, swings: 1.15, still: 2.5, till: 4.1 } as const;
/** How high the filmed man's hands are, by the seconds of BalconyHang: he hangs that far under the rail, the arms not quite straight. */
const HANDS = [[0, 1.89], [.3, 1.94], [.85, 1.895], [1, 1.9], [1.2, 1.96], [1.5, 2], [2.1, 2], [2.5, 1.97], [3, 2.03], [3.6, 2.03], [4.1, 1.98]] as const;
const handsAt = (t: number) => { const i = Math.max(1, HANDS.findIndex(([at]) => at >= t)), [a, from] = HANDS[i - 1], [b, to] = HANDS[i]; return from + (to - from) * Math.max(0, Math.min(1, (t - a) / (b - a))); };
/** The hands on the rail, along the wall: the left one is the camera's. */
const AT = { Left: GAP - .2, Right: GAP + .17 } as const;
/** How far to the side the filmed man is, by the seconds of BalconyHang: so much further along the wall he has to be. */
const aside = (t: number) => .02 + .24 * smooth((t - 1.2) / .9);
const onRail = (side: 'Left' | 'Right'): Grasp => ({ at: [0, RAIL.y + .01, AT[side]], fingers: [.86, .5, side === 'Left' ? .08 : -.08], palm: [.5, -.86, 0], elbow: [-.5, -.8, side === 'Left' ? -.5 : .5] });

export function createBalconyBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let part = '', from = 0, since = 0, said: { at: number; hit: boolean } | undefined, hangs: number = HANG.still, went: number = HANG.still;
  return Object.assign(function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'balcony' ? state.moment : undefined;
    const { sebi } = state;
    if (!it || !sebi) { part = ''; return undefined; }
    const you = at(it.who) ?? state.players.find((p) => p.character === it.who), ago = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (part !== it.part) {
      const slipped = part === 'slip';
      part = it.part; from = it.at; since = ago(it.at); went = part === 'drops' ? slipped ? HANG.one : hangs : HANG.still;
      if (part === 'slip') said = undefined;
    } else if (from !== it.at) { const by = (it.at - from) * TICK_MS; from = it.at; since += by; if (said) said.at += by; }
    const mark = it.marks?.[0];
    if (part === 'slip' && mark?.hit !== undefined && !said) said = { at: now, hit: mark.hit };
    const t = (now - since) / 1000, name = it.part;
    const pose = (who: Catcher, what: string, when: number, weight: number, on?: { x: number; z: number; yaw: number }, body?: Intent): SlapPose | undefined => {
      const mine = clip(who, what);
      return mine && weight > 0 ? { clip: mine, t: Math.max(0, when), weight, x: on && body ? (on.x - body.x) * weight : 0, z: on && body ? (on.z - body.z) * weight : 0, turn: on && body ? wrap(on.yaw - body.yaw) * weight : 0, whole: true, eased: true } : undefined;
    };
    let his: SlapPose | undefined, theirs: SlapPose | undefined;
    if (name === 'where') {
      // To the boxes, to the window, and back at him.
      theirs = pose(it.who, 'Scared', t * 1.1, smooth((t - .12) / .3));
      if (theirs) theirs.work = { upright: 0, holds: {}, look: { at: [1.6, 1.5, 2.3], share: .7 * smooth((t - .2) / .25) }, hands: {} };
    } else if (name === 'climb') {
      const w = smooth((t - .02) / .25), s = Math.max(0, t - .42) * CLIMB.speed, up = smooth((s - .9) / .9);
      theirs = pose(it.who, BALCONY_CLIPS.climb, s, w, { x: CLIMB.x, z: CLIMB.z, yaw: Math.PI / 2 }, you);
      if (theirs) {
        theirs.rise = CLIMB.higher * up;
        // Both hands take the pane along; then one stays on its edge and the other goes to the frame.
        const edge = PANE.edge + paneAt('climb', t), pushes = smooth((t - .02) / .14), lets = smooth((t - .56) / .3);
        // The left palm lies on the pane, by its edge; the right one pushes the edge, then goes to the frame on the other side.
        const high = 1.34 + .38 * up, mix = (a: number, b: number) => a + (b - a) * lets;
        theirs.work = { upright: 0, holds: { Left: 'Open', Right: 'Open' }, hands: {
          Left: { share: 1, held: pushes, grasp: { at: [.125, high, edge + .1], fingers: [-.1, .95 - .75 * up, .3 + .65 * up], palm: [-1, 0, 0], elbow: [.5, -.8, .5] } },
          Right: { share: 1, held: pushes, grasp: { at: [mix(.125, .13), 1.24 + .42 * up, mix(edge - .008, PANE.edge - .035)], fingers: [mix(-.8, -.1), mix(.6, .95 - .55 * up), mix(.1, -.3 - .6 * up)], palm: [mix(-.15, -1), 0, mix(1, -.1)], elbow: [.6, -.8, -.4] } } } };
      }
    } else if (name === 'hang' || name === 'slip' || name === 'leaves' || name === 'drops') {
      // Known a moment after it was pressed: from then the hand comes up.
      const back = said?.hit ? smooth((now - said.at) / 260) : 0, off = name === 'slip' ? smooth((t - .3) / .28) * (1 - back) : name === 'drops' && went === HANG.one ? 1 : 0;
      let when: number;
      if (name === 'hang') when = hangs = t < 1.1 ? HANG.swings + (HANG.still - HANG.swings) * (t / 1.1) : HANG.still + (HANG.till - HANG.still) * (.5 - .5 * Math.cos((t - 1.1) * 1.1));
      else if (name === 'slip') when = HANG.both - (HANG.both - HANG.one) * off;
      else if (name === 'leaves') when = HANG.still + .15 * Math.sin(t * 1.4) + .75 * smooth((t - 1.5) / 1.3);
      else when = went + t * .5;
      const pulls = name === 'leaves' ? smooth((t - 1.6) / 1.2) : 0, fall = name === 'drops' ? Math.max(0, t - .1) : 0;
      theirs = pose(it.who, BALCONY_CLIPS.hang, when, 1, { x: HANG.x - .5 * fall, z: GAP + aside(when), yaw: -Math.PI / 2 }, you);
      if (theirs) {
        theirs.aloft = true; theirs.eased = undefined;
        theirs.rise = RAIL.y - .015 - handsAt(when) - .03 * off + .2 * pulls - 4.9 * fall * fall;
        const lets = 1 - smooth(fall / .1);
        theirs.work = { upright: 0, holds: { Left: off > .4 ? 'Open' : 'Grip', Right: fall > .02 ? 'Open' : 'Grip' },
          look: { at: name === 'slip' || name === 'drops' ? [-.05, .97, AT.Left] : [.25, 1.6, 1.3], share: .55 },
          hands: { Left: { share: 1, held: (1 - off) * lets, grasp: onRail('Left') }, Right: { share: 1, held: lets, grasp: onRail('Right') } } };
      }
    }
    if (name === 'hang' || name === 'slip' || name === 'leaves' || name === 'drops') {
      // Bent forward at the window, his left hand on the pane beside it: far out, to one side and the other, never right down.
      const comes = name === 'hang' ? smooth((t - 1.15) / .5) : name === 'leaves' ? 1 - smooth((t - .1) / .5) : 1, sweeps = Math.sin(now / 900);
      his = pose('sebi', DOOR.look, 3.35 + .25 * Math.sin(now / 1100), comes);
      if (his) his.work = { bare: true, upright: -7 * comes, holds: { Left: 'Open' }, look: name === 'drops' ? { at: [-.6, -3, 1.2], share: .8 * smooth((t - .15) / .3) } : { at: [-6, .9, 1.2 + 4 * sweeps], share: .75 },
        hands: { Left: { share: 1, held: name === 'hang' ? smooth((t - 1) / .3) : comes, grasp: { at: [.145, 1.36, PANE.edge + PANE.slides + .3], fingers: [-.1, .95, .25], palm: [-1, 0, 0], elbow: [.4, -1, .5] } } } };
    }
    return { victim: it.who, sebi: his ?? NONE, caught: theirs };
  }, { /** Seconds into the part, as the bodies have it. */ t: (now: number) => (now - since) / 1000 });
}
