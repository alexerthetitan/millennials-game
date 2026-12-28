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
import { GAP, NOOK, PANE, paneAt, RAIL } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const NONE: SlapPose = { clip: [], t: 0, weight: 0, x: 0, z: 0, turn: 0 };
/** How large each of them is beside Alex, for whom the numbers below are: the same film stands higher on a taller one. */
export const TALL: Record<Character, number> = { alex: 1, rada: 1.055, marica: 1.062, klax: .951 };
/** Where the climbing man's clip begins (metres), how fast it goes, and how much higher the sill is than his bar. */
const CLIMB = { x: .7, z: GAP + .06, speed: 1.3, higher: .1 } as const;
/** Where BalconyOver begins, and how high the bar is that the filmed man's hands come to. */
const OVER = { x: -.36, bar: 1.07 } as const;
/** BalconyHang: seconds of it, and how it lies under the rail. One hand (`one`), both (`both`); swinging from `swings`, still from `still` to `till`. */
const HANG = { x: -.66, one: .22, both: .85, swings: 1.15, still: 2.5, till: 4.1 } as const;
/** How high the filmed man's hands are, by the seconds of BalconyHang: he hangs that far under the rail, the arms not quite straight. */
const HANDS = [[0, 1.89], [.3, 1.94], [.85, 1.895], [1, 1.9], [1.2, 1.96], [1.5, 2], [2.1, 2], [2.5, 1.97], [3, 2.03], [3.6, 2.03], [4.1, 1.98]] as const;
const handsAt = (t: number) => { const i = Math.max(1, HANDS.findIndex(([at]) => at >= t)), [a, from] = HANDS[i - 1], [b, to] = HANDS[i]; return from + (to - from) * Math.max(0, Math.min(1, (t - a) / (b - a))); };
/** The hands on the rail, along the wall: the left one is the camera's. */
const AT = { Left: GAP - .2, Right: GAP + .17 } as const;
/** How far to the side the filmed man is, by the seconds of BalconyHang: so much further along the wall he has to be. */
const aside = (t: number) => .02 + .24 * smooth((t - 1.2) / .9);
const onRail = (side: 'Left' | 'Right'): Grasp => ({ at: [.028, RAIL.y + .012, AT[side]], fingers: [.93, .36, side === 'Left' ? .08 : -.08], palm: [.36, -.93, 0], elbow: [-.5, -.8, side === 'Left' ? -.5 : .5] });

export function createBalconyBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let swung = 0, nears = 0, drawn = 0, overs = 1, glanced = 0, loose = false, part = '', from = 0, since = 0, said: { at: number; hit: boolean } | undefined, hangs: number = HANG.still, went: number = HANG.still;
  return Object.assign(function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'balcony' ? state.moment : undefined;
    const { sebi } = state;
    if (!it || !sebi) { part = ''; return undefined; }
    const you = at(it.who) ?? state.players.find((p) => p.character === it.who), ago = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (part !== it.part) {
      const slipped = part === 'slip';
      part = it.part; from = it.at; since = ago(it.at); went = part === 'drops' ? hangs : HANG.still; loose = part === 'drops' && slipped;
      if (part === 'slip') said = undefined;
      if (part === 'hang') swung = 0;
      if (part === 'low') nears = it.closer;
    } else if (from !== it.at) { const by = (it.at - from) * TICK_MS; from = it.at; since += by; if (said) said.at += by; }
    const mark = it.marks?.[0];
    if (part === 'slip' && mark?.hit !== undefined && !said) said = { at: now, hit: mark.hit };
    const t = (now - since) / 1000, name = it.part, tall = TALL[it.who], more = tall - 1;
    const pose = (who: Catcher, what: string, when: number, weight: number, on?: { x: number; z: number; yaw: number }, body?: Intent): SlapPose | undefined => {
      const mine = clip(who, what);
      return mine && weight > 0 ? { clip: mine, t: Math.max(0, when), weight, x: on && body ? (on.x - body.x) * weight : 0, z: on && body ? (on.z - body.z) * weight : 0, turn: on && body ? wrap(on.yaw - body.yaw) * weight : 0, whole: true, eased: true } : undefined;
    };
    let his: SlapPose | undefined, theirs: SlapPose | undefined;
    if (name === 'where') {
      // To the boxes, to the window, and back at him.
      theirs = pose(it.who, 'Scared', t * 1.1, smooth(t / .15));
      // (He leans on the sill: left to itself that hand goes through it.)
      if (theirs) theirs.work = { upright: 0, holds: { Left: 'Open' }, look: { at: [1.6, 1.5, 2.3], share: .7 * smooth((t - .2) / .25) }, hands: { Left: { share: 1, held: 1, grasp: { at: [.21, .914, 1.56], fingers: [-.45, -.05, -.9], palm: [0, -1, 0], elbow: [-.1, -.3, 1] } } } };
    } else if (name === 'boxes') {
      // Up onto the low ones, a hand on them, then both on the high ones.
      // (Facing them from the cut on: no turn on the spot; the hands already on their way, or the left one is held up at the camera.)
      const w = smooth((t + .1) / .3), s = .3 + Math.max(0, t - .2) * 1.05, on = smooth((s - .7) / .32);
      theirs = pose(it.who, BALCONY_CLIPS.climb, s, 1, { x: .5, z: 2.14 + .13 * on, yaw: Math.PI }, you);
      if (theirs) {
        theirs.eased = undefined;
        theirs.rise = (.09 - .6 * more) * smooth((s - .5) / .4);
        const hand = (x: number, to: number): Grasp => ({ at: [x + (to - x) * on, .71 + .412 * on + .5 * on * (1 - on), 2.6 + .44 * on], fingers: [0, -.1, 1], palm: [0, -1, 0], elbow: [x < .5 ? -.8 : .8, -.1, -.6] });
        theirs.work = { upright: -40 * on, holds: { Left: 'Open', Right: 'Open' }, look: { at: [.5, .8, 3.8], share: .5 }, hands: { Left: { share: 1, held: w, grasp: hand(.68, .61) }, Right: { share: 1, held: w, grasp: hand(.27, .41) } } };
      }
    } else if (name === 'down' || name === 'low' || name === 'lowLeaves' || name === 'found') {
      // Down behind the stack, face to it, the hands on its lid until the feet are down; then on one knee, one hand on the boxes, one flat
      // on the wall. One look up at him as he comes, and after him when he goes. Found: a start, and back onto the seat, away from him, the hand still on the wall.
      const lands = name === 'down' ? smooth((t - .42) / .4) : 1, lets = name === 'down' ? smooth((t - .22) / .4) : 1, first = name === 'down' ? smooth((t - .06) / .4) : 1, starts = name === 'found' ? smooth((t - .3) / .4) : 0, breath = Math.sin(now / 520) * (1 - starts) + Math.sin(now / 300) * starts;
      const glances = name === 'low' ? smooth((t - 1.55) / .6) * (1 - smooth((t - 2.75) / .7)) : name === 'lowLeaves' ? smooth((t - .7) / .6) : name === 'found' ? glanced + (1 - glanced) * smooth((t - .15) / .3) : 0;
      if (name !== 'found') glanced = glances;
      // (He hears him come, and gets lower: from the door the stack hides him, head and all.)
      const ducks = name === 'down' ? 0 : name === 'low' ? smooth((t - .7) / .9) : 1;
      const at = { x: NOOK.x + .04 * starts, z: NOOK.z + .05 * ducks * (1 - starts) + .16 * starts, yaw: 0 }, knees = pose(it.who, 'WasherSearch', .4 + 1.4 * (.5 - .5 * Math.cos(now / 1500)), 1, at, you);
      const other = name === 'down' ? pose(it.who, 'GetUpBack', 2.34 - .33 * Math.sin(Math.min(1, t / .55) * Math.PI / 2), 1, { x: at.x + (.18 - .17 * smooth(t / .4)) * (1 - lands), z: at.z + .72 * (1 - lands), yaw: 0 }, you) : starts > 0 ? pose(it.who, 'GetUpBack', 1.2 - .45 * smooth((t - .3) / .7) - .16 * Math.max(0, t - .7), 1, at, you) : undefined;
      theirs = name === 'down' ? lands < 1 && other ? { ...other, ...lands > 0 && knees ? { over: { ...knees, weight: lands } } : {} } : knees : other && knees ? { ...knees, over: { ...other, weight: starts } } : knees;
      if (theirs) {
        theirs.eased = undefined;
        theirs.rise = .055 * lands * (1 - starts) + .6 * starts * (1 - starts);
        // (One hand after the other: the left one last.)
        // (The right elbow under the chest: by the wall that arm would have to turn half round, and jumps from one end of its reach to the other.)
        const mix = (a: number, b: number) => a + (b - a) * lets, arc = 4 * lets * (1 - lets), over = (a: number, b: number) => a + (b - a) * first, bow = 4 * first * (1 - first);
        theirs.work = { upright: (9 * lands - (24 + 100 * Math.max(0, more)) * ducks - 5 * ducks * glances) * (1 - starts) + 2 * breath, holds: { Left: 'Open', Right: 'Open' },
          look: { at: [1.5 - glances - .5 * ducks * (1 - glances), .8 + .75 * glances, 3.95 - 1.7 * glances], share: .65 * lands },
          hands: {
            Left: { share: 1, held: 1 - starts, grasp: { at: [mix(.42, .44), mix(1.122, .6 * tall), mix(3.4, 3.46) + .12 * arc], fingers: [0, mix(-.1, 1), mix(-1, -.1)], palm: [0, mix(-1, 0), mix(0, -1)], elbow: [-.4, -1, 0] } },
            Right: { share: 1, held: 1, grasp: { at: [over(.63, .858), over(1.122, .8 * tall) - .14 * starts, over(3.4, 3.78) + .05 * bow + .16 * starts], fingers: [0, over(-.1, .9), over(-1, -.4)], palm: [over(0, 1), over(-1, 0), 0], elbow: [-.5 * lands - .1, -1, .4] } },
          } };
      }
    } else if (name === 'climb') {
      const w = smooth((t - .02) / .25), s = Math.max(0, t - .42) * CLIMB.speed, up = smooth((s - .9) / .9);
      theirs = pose(it.who, BALCONY_CLIPS.climb, s, w, { x: CLIMB.x + .4 * more, z: CLIMB.z, yaw: Math.PI / 2 }, you);
      if (theirs) {
        theirs.rise = (CLIMB.higher - .6 * more) * up;
        // Both hands take the pane along; then one stays on its edge and the other goes to the frame.
        const edge = PANE.edge + paneAt('climb', t), pushes = smooth((t - .02) / .14), lets = smooth((t - .34) / .38), leans = lets * (1 - smooth(up / .8));
        // The left palm lies on the pane, by its edge; the right one beside it, lower, then goes, palm down, onto the sill's edge (well under the chin), leans there, and goes up the frame on the other side as they get up.
        const high = 1.38 + .34 * up, mix = (a: number, b: number) => a + (b - a) * lets;
        theirs.work = { upright: 0, holds: { Left: 'Open', Right: 'Open' }, hands: {
          Left: { share: 1, held: pushes, grasp: { at: [.125, high, edge + .13], fingers: [-.1, .95 - .75 * up, .3 + .65 * up], palm: [-1, 0, 0], elbow: [.5, -.8, .5] } },
          Right: { share: 1, held: pushes, grasp: { at: [mix(.125, .13) - .06 * leans, mix(1.17, 1.05) + .49 * up + .12 * up * lets - .06 * leans, mix(edge + .045, PANE.edge - .035) + .1 * leans], fingers: [-.1 - .9 * leans, (.95 - .55 * up * lets) * (1 - leans), mix(-.1, -.3 - .6 * up) * (1 - leans)], palm: [-1 + leans, -leans, mix(0, -.1) * (1 - leans)], elbow: [.6, -.8, -.4] } } } };
      }
    } else if (name === 'over') {
      // One hand on the sill's edge from the start; the other leaves the pane for it. Then the arms let the body down.
      // (No lower than the arms reach: the hands stay on it until the cut.)
      const down = smooth((t - .75) / .4), comes = smooth((t - .4) / .28);
      theirs = pose(it.who, BALCONY_CLIPS.over, t, 1, { x: OVER.x - .4 * more + .22 * down, z: GAP, yaw: -Math.PI / 2 }, you);
      if (theirs) {
        theirs.aloft = true; theirs.eased = undefined;
        theirs.rise = RAIL.y - OVER.bar * tall - .12 * down;
        const rail = onRail('Right'), mix = (a: readonly number[], b: readonly number[]) => a.map((v, i) => v + (b[i] - v) * comes) as [number, number, number], at = mix([.066, 1.5, PANE.edge + PANE.slides + .055], rail.at);
        at[0] -= .28 * comes * (1 - comes);
        theirs.work = { upright: 0, holds: { Left: 'Grip', Right: comes > .8 ? 'Grip' : 'Open' }, look: { at: [0, .95, GAP], share: .5 },
          hands: { Left: { share: 1, held: 1, grasp: onRail('Left') }, Right: { share: 1, held: 1, grasp: { at, fingers: mix([.15, .95, .1], rail.fingers), palm: mix([1, -.1, 0], rail.palm), elbow: [-.5, -.8, .5] } } } };
      }
    } else if (name === 'hang' || name === 'slip' || name === 'leaves' || name === 'drops') {
      // Known a moment after it was pressed: from then the hand comes up.
      const back = said?.hit ? smooth((now - said.at) / 260) : 0, off = name === 'slip' ? smooth((t - .3) / .28) * (1 - back) : name === 'drops' && loose ? 1 : 0;
      // Nobody hangs still, least of all by one hand.
      const sways = name === 'slip' ? (.3 + .7 * off) * Math.sin(t * 7) : name === 'drops' ? swung : 0;
      if (name === 'slip') swung = sways;
      let when: number;
      if (name === 'hang') when = hangs = t < 1.1 ? HANG.swings + (HANG.still - HANG.swings) * (t / 1.1) : HANG.still + (HANG.till - HANG.still) * (.5 - .5 * Math.cos((t - 1.1) * 1.1));
      else if (name === 'slip') when = hangs = HANG.both - (HANG.both - HANG.one) * off + .09 * Math.sin(t * 5);
      else if (name === 'leaves') when = HANG.still + .15 * Math.sin(t * 1.4) + .75 * smooth((t - 1.5) / 1.3);
      else when = went + t * .5;
      const pulls = name === 'leaves' ? smooth((t - 1.6) / 1.2) : 0, fall = name === 'drops' ? Math.max(0, t - .1) : 0;
      theirs = pose(it.who, BALCONY_CLIPS.hang, when, 1, { x: HANG.x - .55 * more - .5 * fall, z: GAP + aside(when) + .15 * sways, yaw: -Math.PI / 2 + .42 * sways }, you);
      if (theirs) {
        theirs.aloft = true; theirs.eased = undefined;
        theirs.rise = RAIL.y - .015 - handsAt(when) * tall - .03 * off + .016 * sways * sways + .2 * pulls - 4.9 * fall * fall;
        const lets = 1 - smooth(fall / .1);
        // The hand that slips goes down the wall, and from there back up: led all the way, or the forearm turns over at once.
        const rail = onRail('Left'), mix = (a: readonly number[], b: readonly number[]) => a.map((v, i) => v + (b[i] - v) * off) as [number, number, number];
        const at = mix(rail.at, [-.075 - .5 * fall, .6 - 4.9 * fall * fall, AT.Left - .05 + .12 * sways]);
        at[0] -= .28 * off * (1 - off);
        const free: Grasp = { at, fingers: mix(rail.fingers, [.12, .95, -.2]), palm: mix(rail.palm, [1, -.1, 0]), elbow: rail.elbow };
        theirs.work = { upright: 0, holds: { Left: off > .4 ? 'Open' : 'Grip', Right: fall > .02 ? 'Open' : 'Grip' },
          look: { at: name === 'slip' || name === 'drops' ? [-.05, .97, AT.Left] : [.25, 1.6, 1.3], share: .55 },
          hands: { Left: { share: 1, held: loose ? 1 : lets, grasp: free }, Right: { share: 1, held: lets, grasp: onRail('Right') } } };
      }
    }
    if (name === 'hang' || name === 'slip' || name === 'leaves' || name === 'drops') {
      // Bent forward at the window, his left hand on the pane beside it: far out over them, to one side and the other. The hand is there
      // before he leans, so it never comes near theirs.
      const comes = name === 'hang' ? smooth((t - .62) / .3) : name === 'leaves' ? 1 - smooth((t - .1) / .5) : 1, leans = name === 'hang' ? smooth((t - 1.25) / .45) : comes, sweeps = Math.sin(now / 900), falls = name === 'drops' ? smooth((t - .12) / .55) : 0;
      his = pose('sebi', DOOR.look, 3.35 + .25 * Math.sin(now / 1100), comes);
      if (his) his.work = { bare: true, upright: 4 - 10 * leans + .8 * Math.sin(now / 350), holds: { Left: 'Open' }, look: { at: [-6 + 4.4 * falls, 2.7 - 6.7 * falls, 1.2 + 4 * sweeps * (1 - falls)], share: 1 - .2 * falls },
        hands: { Left: { share: 1, held: 1, grasp: { at: [.145, 1.36, PANE.edge + PANE.slides + .3], fingers: [-.1, .95, .25], palm: [-1, 0, 0], elbow: [.4, -1, .5] } } } };
    }
    if (name === 'low' || name === 'lowLeaves' || name === 'found') {
      // In the door: at the window first, it is where they could have gone; then over the boxes, to one side and the other; every sound of theirs brings his head lower, and then right over them.
      const comes = name === 'low' ? smooth((t - 1.6) / .5) : name === 'lowLeaves' ? 1 - smooth((t - .1) / .5) : 1, finds = name === 'found' ? smooth((t - .05) / .5) : 0, sweeps = Math.sin(now / 800), over = name === 'low' ? smooth((t - 3.2) / .5) : name === 'found' ? overs + (1 - overs) * smooth(t / .4) : 1, to = (a: number, b: number) => a + (b - a) * over;
      if (name !== 'found') overs = over;
      // Lower at every sound, but over a moment.
      nears += (it.closer - nears) * (1 - Math.exp(-Math.min(200, Math.max(0, now - drawn)) / 130));
      // (The clip's chest is to the window at 3.58 s, to the boxes at 3.2.)
      his = pose('sebi', DOOR.look, to(3.57, 3.2) + .08 * Math.sin(now / 1100) * over, comes);
      if (his) his.work = { bare: true, upright: 6 - 8 * nears * (1 - finds) - 34 * finds + .8 * Math.sin(now / 350), holds: { Left: 'Open' }, look: { at: [to(-1.6, .5 + .9 * sweeps * (1 - finds)), to(1.05, 1.25 - .4 * finds), to(2.9, 4.4 - .3 * finds)], share: 1 }, hands: {} };
    }
    drawn = now;
    return { victim: it.who, sebi: his ?? NONE, caught: theirs };
  }, { /** Seconds into the part, as the bodies have it. */ t: (now: number) => (now - since) / 1000 });
}
