// M-140: the ear, before the eyes of the one it belongs to (their own phone or laptop; everybody else sees the pair of earwalk.ts). He stays
// where the slap has him drawn, his filmed arm goes back up to their head, past the face, and has them by the ear (left, his right hand),
// pulls at it, and only then goes over into the walk. The page turns the view to him and lets the hand pull at it (client/play.ts).
import { HZ, TICK_MS, type Character } from '../constants.ts';
import { GRAB } from '../level/ear.ts';
import type { Snapshot } from '../protocol.ts';
import type { Grasp, Handwork } from '../characters/arms.ts';
import { over, type Catching } from './catching.ts';
import { PINCH } from './earwalk.ts';
import { catchClip, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

export interface Eye { x: number; y: number; z: number; yaw: number }
/** What the page does with it. `turn`: how much of the way to him the view has gone; `pull`: how firmly he has them, `tug`: −1 to 1; `at`: his head. */
/** `led`: 0 to 1: he sets off, and the view goes with him. */
export interface Pull { turn: number; pull: number; tug: number; led: number; at: { x: number; z: number } }

/** Seconds of the slap's clip: his hand is at their head there; and to and fro as he pulls. */
const UP = .5, SWAY = .035;
/** The seconds until he has it, into the walk, and gone when something else ends it. */
const REACH = GRAB.reach / HZ, LEAVE = .45, FOLLOW = 1.4, BREAK = .3;
/** Pulls: how fast (rad/s), and how long until they are whole (seconds). */
const TUG = { rate: 7, in: .4 } as const;
/** Where his palm is, from the eye: metres to its left, before it and below. A little before the real ear: there nobody would see it. */
const PALM = { left: .14, before: .04, below: .03 } as const;
/** As he sets off the hand goes there first, down at their side, in so many seconds: as he turned it came through the picture, cut by the camera. */
const DOWN = { left: .34, before: -.12, below: .42, in: .2 } as const;
/** And while he leads them it stays right under the eye, so far down, his arm back to them: the clip's own is out at his side, in plain view with no ear
 *  in it. In so many seconds; and let go in `out`. */
const UNDER = { below: .7, in: .5, out: .3 } as const;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Point3 = readonly [number, number, number];
const blend = (a: Point3, b: Point3, k: number) => a.map((v, i) => mix(v, b[i], k)) as unknown as Point3;
/** The fingers past the cheek to the ear, the palm to the head, the elbow down and out: `f` the way the eye looks, `r` its right. */
const holding = (fx: number, fz: number, rx: number, rz: number): { fingers: Point3; palm: Point3; elbow: Point3 } =>
  ({ fingers: [-fx + rx * .35, .12, -fz + rz * .35], palm: [rx, 0, rz], elbow: [-rx, -.7, -rz] });
/** His hand under the eye. `x`, `z`: where he is. Not by the way they look: that may turn while the hand stays. */
function under(eye: Eye, x: number, z: number): Grasp {
  const far = Math.hypot(eye.x - x, eye.z - z) || 1;
  return { at: [eye.x, eye.y - UNDER.below, eye.z], fingers: [(eye.x - x) / far, 0, (eye.z - z) / far], palm: [0, -1, 0], elbow: [0, -1, 0] };
}
/** How much of the mirror's hand is the walk's own clip: only when nearly all of that is there has it their ear in its hand. */
const clips = (weight: number) => smooth((weight - .6) / .4);
/** And on their ear, he in front of them: what a mirror shows as far as there is no room for the pair's own clip. `ear`: where it is drawn
 *  (they bend down as the clip comes in, and the eye does not); without it, as they stand upright. */
function back(eye: Eye, x: number, z: number, ear?: Point3): Grasp {
  const far = Math.hypot(x - eye.x, z - eye.z) || 1, fx = (x - eye.x) / far, fz = (z - eye.z) / far, rx = -fz, rz = fx;
  const fingers: Point3 = [-fx * .9 + rx * .4, .12, -fz * .9 + rz * .4];
  if (ear) return { at: [ear[0] - fingers[0] * PINCH, ear[1] - fingers[1] * PINCH, ear[2] - fingers[2] * PINCH], fingers, palm: [rx, 0, rz], elbow: [0, -1, 0] };
  return { at: [eye.x - rx * PALM.left + fx * PALM.before, eye.y - PALM.below, eye.z - rz * PALM.left + fz * PALM.before], fingers, palm: [rx, 0, rz], elbow: [0, -1, 0] };
}

export function createEarHold(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let it: { who: Character; since: number; tick: number; until: number; x: number; z: number; yaw: number; from: number; left?: number; broken?: number; done?: true; pull: Pull } | undefined;
  /** How far his hand is down under the eye as he leads, however it began. */
  let low = { k: 0, last: 0 };
  return {
    get now(): Pull | undefined { return it?.done ? undefined : it?.pull; },
    /** The walk by the ear with his hand under the eye of the one he leads. After `update`, which takes the end of the pull there. */
    lower(state: Snapshot, now: number, me: Character, eye: Eye | undefined, led: Catching | undefined, ear?: () => Point3 | undefined): Catching | undefined {
      const dt = Math.max(0, Math.min(.1, (now - low.last) / 1000)), { sebi } = state;
      if (!sebi || !eye || led?.victim !== me) { low = { k: 0, last: now }; return led; }
      // (Pushed into Baia 2 they are let go of, though `held` goes on.)
      const holds = sebi.state !== 'LockUp' && state.players.some((p) => p.character === me && p.held === 'ear');
      low = { k: Math.max(0, Math.min(1, low.k + (holds ? dt / UNDER.in : -dt / UNDER.out))), last: now };
      if (!low.k) return led;
      // Where it is narrow the pair's own clip goes down to nothing: his arm stays with them all the same.
      const to = led.sebi, weight = Math.max(.002, to.weight);
      const plain: Handwork = { upright: 0, neck: 0, bare: true, holds: { Right: 'Pinch' }, hands: {} };
      return { ...led, sebi: { ...to, weight, work: { ...plain, mirrored: () => (to.work?.hands.Right ? to.work : { ...plain, hands: { Right: { share: 1 / Math.min(1, weight), held: smooth(low.k) * (1 - clips(to.weight)), grasp: back(eye, sebi.x + to.x, sebi.z + to.z, ear?.()) } } }),
        hands: { Right: { share: 1 / Math.min(1, weight), held: smooth(low.k), grasp: under(eye, sebi.x + to.x, sebi.z + to.z) } } } } };
    },
    /** `now`: ms on the round's clock. `attack`: the slap; `led`: the walk. What of Sebi is drawn instead of them. */
    update(state: Snapshot, now: number, me: Character, eye: Eye | undefined, attack: Catching | undefined, led: Catching | undefined, /** Metres he is drawn beside his place (an open leaf). */ by = { x: 0, z: 0 }, /** Their ear as it is drawn: for the mirrors. */ lobe?: () => Point3 | undefined): Catching | undefined {
      const { sebi } = state, grab = state.phase === 'playing' && sebi?.grab?.who === me ? sebi.grab : undefined, his = clip('sebi', catchClip(me));
      if (!sebi || !eye || !his) return it = undefined;
      if (grab && it?.tick !== grab.since) {
        // (A page that comes in the middle of it has not seen him come: only the walk.)
        if (attack?.victim !== me) return undefined;
        const t = attack.sebi.t, x = sebi.x + attack.sebi.x + by.x, z = sebi.z + attack.sebi.z + by.z;
        it = { who: me, tick: grab.since, until: grab.until, since: now - (state.tick - grab.since) * TICK_MS, x, z, yaw: sebi.yaw + attack.sebi.turn, from: t, pull: { turn: 0, pull: 0, tug: 0, led: 0, at: { x, z } } };
      }
      if (!it) return undefined;
      // Ended well before its time (the rolling pin): the hand only lets go. (A page is a tick or two behind.)
      if (grab) it.until = grab.until;
      if (!grab || state.tick >= grab.until) { it.left ??= now; if (it.left === now && (!led || state.tick < it.until - 3)) it.broken = now; }
      const t = Math.max(0, (now - it.since) / 1000), gone = it.left === undefined ? 0 : smooth((now - it.left) / 1000 / (it.broken === undefined ? LEAVE : BREAK));
      const after = it.left === undefined ? 0 : (now - it.left) / 1000;
      if (gone >= 1 && (it.broken !== undefined || !led)) return it = undefined;
      if (after >= FOLLOW) it.done = true;
      it.pull.led = it.broken === undefined && after > 0 ? smooth(after / .3) * smooth((FOLLOW - after) / .4) : 0;
      if (after) it.pull.at = { x: sebi.x, z: sebi.z };
      if (gone >= 1) { Object.assign(it.pull, { pull: 0, tug: 0 }); return undefined; }
      const has = smooth((t - .06) / (REACH - .06)), tug = Math.sin(Math.max(0, t - REACH) * TUG.rate) * smooth((t - REACH) / TUG.in) * (state.calm ? .35 : 1);
      Object.assign(it.pull, { turn: smooth(t / (REACH + .1)), pull: has * (1 - gone), tug: tug * (1 - gone) });
      // His right, looking at them: the eye's own left.
      const fx = -Math.sin(eye.yaw), fz = -Math.cos(eye.yaw), rx = -fz, rz = fx, down = it.broken === undefined ? smooth(after / DOWN.in) : 0, left = mix(PALM.left, DOWN.left, down), before = mix(PALM.before, DOWN.before, down);
      const at = [eye.x - rx * left + fx * before, eye.y - mix(PALM.below, DOWN.below, down), eye.z - rz * left + fz * before] as const;
      // Then on down under the eye, where `lower` has it as the walk is all there is.
      const u = it.broken === undefined ? smooth((after - DOWN.in / 2) / (LEAVE - DOWN.in / 2)) : 0, lowest = under(eye, sebi.x, sebi.z), ear = holding(fx, fz, rx, rz);
      if (it.broken === undefined && after) low = { k: 1, last: now };
      const pose: SlapPose = { clip: his, t: mix(it.from, UP, smooth(t / REACH)) + SWAY * (1 - tug) * .5 * has, weight: 1, whole: true, x: 0, z: 0, turn: 0,
        work: { upright: 0, bare: true, look: { at: [eye.x, eye.y - .04, eye.z], share: .8 * (1 - gone) }, holds: has > .3 && (it.broken === undefined || gone < .4) ? { Right: 'Pinch' } : {},
          hands: { Right: { share: 1, held: has * (it.broken === undefined ? 1 : 1 - gone), grasp: { at: blend(at, lowest.at, u), fingers: blend(ear.fingers, lowest.fingers, u), palm: blend(ear.palm, lowest.palm, u), elbow: blend(ear.elbow, lowest.elbow!, u) } } } } };
      const to = led?.sebi;
      // In a mirror his hand stays on the ear, and goes into the walk's own as far as that one is there: where `lower` has it then.
      if (after && to && it.broken === undefined) {
        const own = pose.work!, from: Point3 = [eye.x - rx * PALM.left + fx * PALM.before, eye.y - PALM.below, eye.z - rz * PALM.left + fz * PALM.before];
        pose.work = { ...own, mirrored: () => { const on = back(eye, sebi.x + to.x, sebi.z + to.z, lobe?.()); return { ...own, hands: { Right: { share: 1, held: has * (1 - smooth((gone - .2) / .6) * clips(to.weight)),
          grasp: { at: blend(from, on.at, gone), fingers: blend(ear.fingers, on.fingers, gone), palm: blend(ear.palm, on.palm, gone), elbow: blend(ear.elbow, on.elbow!, gone) } } } }; } };
      }
      const x = it.x - sebi.x, z = it.z - sebi.z, turn = wrap(it.yaw - sebi.yaw);
      if (!to) { const left = 1 - gone; return { victim: me, free: gone, sebi: { ...pose, weight: left, x: x * left, z: z * left, turn: turn * left } }; }
      // `over` adds the places up: the walk's own one is in it already.
      const goes = turn + wrap(to.turn - turn) * gone;
      return { ...led, victim: me, free: gone * (1 - Math.min(1, to.weight)), sebi: over({ ...pose, x: mix(x, to.x, gone), z: mix(z, to.z, gone), turn: goes }, { ...to, weight: to.weight * gone, x: 0, z: 0, turn: 0 }) };
    },
  };
}
