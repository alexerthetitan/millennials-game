// M-072: Sebi walks somebody out by the ear: a pair of clips made for each other (his Ear_<Name>, their EarWalk), on one clock and one
// origin, worked out by every screen for itself from the snapshot. The clips hold the distance: whoever he holds is drawn at his right
// hand, not on the server's place for them behind him. Nobody really moves.
import { LOWER } from '../characters/neck.ts';
import { EJECT, HZ, SEBI, type Character } from '../constants.ts';
import { ASIDE, GRAB, hips, offWall, room, TWIST, worth, type Space } from '../level/ear.ts';
import { blocked } from '../level/motion.ts';
import type { Handwork } from '../characters/arms.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { createEase, over, type Catching } from './catching.ts';
import { EARWALK_CLIP, earClip, type Catcher, type SlapClip } from './slaps.ts';

/** Seconds the clips last, and how long they take to come in, to go, and to give way to a wall. */
export const EAR_LOOP = 2.2, EAR_FADE = .3;
/** Moments of the clips with all four feet down: there they wait while he stands. */
const RESTS = [.55, 1.65];
/** Wide again only after this long (seconds). */
const WIDE = .15;
/** Pushed into Baia 2 they are out of his hand from this far on; put elsewhere altogether from FAR on. */
const PUSHED = EJECT.trail + .2, FAR = 2;
/** His turns come in steps: both swing round over this (1/s), and no faster than this (rad/s): they are a metre from him. */
const SWING = 7, FASTEST = 4;
/** This long at most he stands with them before the walk comes in (seconds). */
const WAIT = .3;
/** After the pull his turns are slower for so long (seconds). */
const SETS_OFF = .8;
/** M-140: he pulls at it while he stands: seconds of the clip to and fro, how fast (rad/s), and how long it takes to get going (seconds). */
const REACH = GRAB.reach / HZ, TUG = { far: .12, rate: 7, in: .4 } as const;
/** The clip bends them down flat with the face up, further than a neck goes. While he pulls, their back is taken up so many degrees (`back`)
 *  and the neck stays within reach. `ear`: where it is then, metres from him: to his right, up, before him; `MOVES`: with a second of the clip. */
const LIFT: Record<Character, { back: number; ear: readonly [number, number, number] }> = { alex: { back: 35, ear: [.654, 1.393, -.238] },
  rada: { back: 25, ear: [.65, 1.43, -.2] }, marica: { back: 35, ear: [.69, 1.43, -.2] }, klax: { back: 30, ear: [.655, 1.36, -.245] } };
/** How far before him his elbow points while he pulls (1: as far as down). Marica's jacket is thick: over its sleeve, or it goes into it. */
const ELBOW: Record<Character, number> = { alex: .7, rada: .7, marica: 1.5, klax: .7 };
const LIFTED = RESTS[0], MOVES = [-.08, -.05, -.046] as const;
/** From his hand's point to what thumb and finger close on (metres). */
export const PINCH = .04;
/** With each pull the back comes up a little more (degrees), and the ear by so much a degree. */
const HEAVE = 5, HEAVES = [0, .0065, -.0056] as const;
/** The clips were made for the longer necks (M-178): bent down, the head is so much of `LOWER` further back, and they walk that much further on; with the back
 *  taken up, the ear is by so much of it to his right, up and before him then. */
const BACK = .9, SHORTER = [0, -.7, .25] as const;
const THERE: Space = { share: 1, aside: 0, twist: 0 };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const toward = (from: number, to: number, step: number) => from + Math.max(-step, Math.min(step, to - from));

export function createEarWalk(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let it: { who: Character; keep: ReturnType<typeof createEase>; t: number; yaw: number; in: number; share: number; aside: number; twist: number; aim?: Space; space?: Space; tick?: number; tight: number; speed: number; x: number; z: number; last: number; off: boolean; waited: number; tug: number; lift: number; calm: number; phase: number; his?: number; theirs?: number } | undefined;
  /** The turn to `want`, on round the same side while they themselves turn round to him; once there, the short way. */
  const round = (was: number | undefined, want: number, real: number) => was === undefined || it!.in >= 1 ? wrap(want - real) : was + wrap(want - real - was);
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. `from`: the attack that leads to it. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined, from?: Catching): Catching | undefined {
    const { sebi } = state, held = state.phase === 'playing' && sebi ? state.players.find((player) => player.held === 'ear') : undefined;
    if (held && it?.who !== held.character) it = { who: held.character, keep: createEase(10), t: RESTS[0], yaw: sebi!.yaw, in: 0, share: 0, aside: 0, twist: 0, tight: 0, speed: 0, x: sebi!.x, z: sebi!.z, last: now, off: false, waited: 0, tug: 0, lift: 0, calm: 0, phase: 0, his: from?.sebi.turn, theirs: from?.caught?.turn };
    const you = it && at(it.who), his = it && clip('sebi', earClip(it.who)), theirs = it && clip(it.who, EARWALK_CLIP);
    if (!it || !sebi || !you || !his || !theirs) return it = undefined;
    const far = Math.hypot(you.x - sebi.x, you.z - sebi.z), dt = Math.max(0, Math.min(.1, (now - it.last) / 1000));
    it.last = now;
    if (!held && far > FAR) return it = undefined;
    const step = Math.hypot(sebi.x - it.x, sebi.z - it.z);
    it.x = sebi.x; it.z = sebi.z;
    // Out of the red room, or to Baia 2 in the dark: he is somewhere else at once.
    if (step > .5) it.yaw = sebi.yaw;
    else if (dt) it.speed += (step / dt - it.speed) * (1 - Math.exp(-dt * 10));
    // M-140: he goes for it, to a place with floor for both (server/grab.ts), pulls at it more and more, and lets that be as he sets off.
    const grab = sebi.grab?.who === it.who && state.tick < sebi.grab.until ? sebi.grab : undefined;
    it.tug = toward(it.tug, Number(!!grab && state.tick >= grab.hand), dt / TUG.in);
    it.lift = toward(it.lift, Number(!!grab), dt / (grab ? REACH : TUG.in));
    it.phase = it.tug ? it.phase + dt * TUG.rate : 0;
    // He sets off from the pull: gently, they stand bent at his side.
    it.calm = grab ? 1 : Math.max(0, it.calm - dt / SETS_OFF);
    // Before the hand has them he is just turning round to go: at once.
    const fastest = FASTEST * (1 - .4 * it.calm), swing = wrap(sebi.yaw - it.yaw);
    it.yaw += it.in < .2 || grab ? swing : Math.max(-fastest * dt, Math.min(fastest * dt, swing * (1 - Math.exp(-dt * SWING))));
    const rate = Math.min(1.5, it.speed / SEBI.walk);
    // (While he pulls the clip stands still: the hand is on the ear by where it is then.)
    if (grab) it.t = LIFTED;
    else if (rate > .15) it.t = (it.t + dt * rate) % EAR_LOOP;
    else {
      // He stands: on to the next moment with their feet down.
      const rest = RESTS.find((t) => t >= it!.t - .02) ?? RESTS[0] + EAR_LOOP;
      it.t = Math.min(rest, it.t + dt * .7) % EAR_LOOP;
    }
    // He takes them before he turns to go: the walk comes in as he sets off.
    if (step > .001) it.off = true;
    it.waited += dt;
    const on = !!held && (it.off || it.waited > WAIT || !!grab) && !(sebi.state === 'LockUp' && far > PUSHED);
    it.in = toward(it.in, Number(on), dt / (grab ? REACH : EAR_FADE));
    // Looked at once a tick: it is the dearest part, on a phone in a doorway.
    if (grab) { it.space = it.aim = THERE; Object.assign(it, THERE); }
    else if (!it.space || it.tick !== state.tick) { it.space = room(it.who, sebi, you, it.yaw, state.closed); it.tick = state.tick; }
    const space = it.space!;
    if (!it.aim) Object.assign(it, space, { aim: space });
    it.tight = worth(space) < worth(it.aim!) - .01 ? 0 : it.tight + dt;
    // At once into a narrower place, a moment later into a wider one.
    if (!it.tight || it.tight > WIDE) it.aim = space;
    const hit = (at: Space) => {
      const drawn = hips(it!.who, sebi, it!.yaw - at.twist * at.share, 1);
      return blocked({ x: you.x + (drawn.x - you.x) * at.share, z: you.z + (drawn.z - you.z) * at.share }, state.closed);
    };
    // He turned a corner and swung them at a wall: faster. Back out wide only past the door's frame.
    const aim = it.aim!, inside = hit(it), pace = dt / EAR_FADE * (inside ? 2 : 1) * (1 - .5 * it.calm), wider = worth(aim) > worth(it);
    const next = { share: toward(it.share, aim.share, pace), aside: toward(it.aside, aim.aside, pace * ASIDE.at(-1)!), twist: toward(it.twist, aim.twist, pace * TWIST.at(-1)!) };
    if (grab) { /* There already. */ } else if (!wider || !hit(next)) Object.assign(it, next);
    // Against the wall with no way round: back toward their own place.
    else if (inside) it.share = toward(it.share, 0, pace);
    if (it.in <= 0) {
      if (!held) it = undefined;
      return undefined;
    }
    const weight = smooth(it.in) * it.share, yaw = it.yaw - it.twist * it.share, wide = { x: -Math.cos(it.yaw) * it.aside * weight, z: Math.sin(it.yaw) * it.aside * weight };
    // M-140: and his arm not in the wall he walks along (he walks closer to it than the arm is long). Where he pulls there is room (server/grab.ts).
    const need = grab ? { x: 0, z: 0 } : offWall({ x: sebi.x + wide.x, z: sebi.z + wide.z }, yaw, weight, state.closed), off = it.keep(need.x, need.z, now, step > .5);
    const x = wide.x + off.x * smooth(it.in), z = wide.z + off.z * smooth(it.in);
    it.his = round(it.his, yaw, sebi.yaw);
    it.theirs = round(it.theirs, yaw, you.yaw);
    const pose = { t: it.t + TUG.far * Math.sin(it.phase) * smooth(it.tug), weight, whole: true as const };
    // The slap or the pull that led to it lies over it until it has faded: only what that leaves of the place and the turn.
    const hisPart = 1 - Math.min(1, from?.sebi.weight ?? 0), theirPart = from?.victim === it.who ? 1 - Math.min(1, from.caught?.weight ?? 0) : 1;
    const turn = it.theirs * smooth(it.in) * theirPart, part = weight * theirPart;
    const heave = HEAVE * Math.sin(it.phase) * smooth(it.tug), lift = smooth(it.lift), { back, ear } = LIFT[it.who];
    // The clip has his hand open and flat: thumb and finger stay closed for as long as he leads them.
    let lead: Handwork | undefined = held ? { upright: 0, neck: 0, bare: true, hands: {}, holds: { Right: 'Pinch' } } : undefined;
    if (lift) {
      const [right, up, before] = ear.map((v, i) => v + MOVES[i] * (pose.t - LIFTED) + HEAVES[i] * heave + SHORTER[i] * LOWER[it!.who]);
      const way = (r: number, u: number, f: number) => [Math.cos(yaw) * r - Math.sin(yaw) * f, u, -Math.sin(yaw) * r - Math.cos(yaw) * f] as const;
      const fingers = way(.85, .42, -.32), at = way(right, up, before);
      // Thumb and finger on the ear, from the side, the elbow under it and a little before it (further back his skin shows through the rolled sleeve).
      lead = { upright: 0, neck: 0, bare: true, holds: { Right: 'Pinch' }, hands: { Right: { share: 1, held: lift, grasp: {
        at: [sebi.x + x + at[0] - fingers[0] * PINCH, at[1] - fingers[1] * PINCH, sebi.z + z + at[2] - fingers[2] * PINCH], fingers, palm: way(.42, -.88, .2), elbow: way(0, -1, ELBOW[it.who]) } } } };
    }
    // Their body goes the straight way to his hand, however far they turn round meanwhile: the clip has it a metre from the origin.
    const to = hips(it.who, { x: sebi.x + x, z: sebi.z + z }, yaw, 1), body = hips(it.who, { x: 0, z: 0 }, you.yaw + turn + (theirPart < 1 ? from!.caught!.turn : 0), 1);
    to.x -= Math.sin(yaw) * LOWER[it.who] * BACK; to.z -= Math.cos(yaw) * LOWER[it.who] * BACK;
    return {
      victim: it.who,
      sebi: { ...pose, clip: his, x: x * hisPart, z: z * hisPart, turn: it.his * smooth(it.in) * hisPart, ...(lead ? { work: lead } : {}) },
      caught: { ...pose, clip: theirs, x: (to.x - you.x - body.x) * part, z: (to.z - you.z - body.z) * part, turn, ...(lift ? { work: { upright: (back + heave) * lift, neck: lift, hands: {}, holds: {} } } : {}) },
    };
  };
}
/** The walk, and over it the end of the slap or the pull that led to it. */
export const after = (led: Catching, attack: Catching): Catching =>
  ({ ...attack, victim: led.victim, sebi: over(led.sebi, attack.sebi), caught: attack.caught && attack.victim === led.victim ? over(led.caught!, attack.caught) : led.caught });
