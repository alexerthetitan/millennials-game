// M-072: Sebi walks somebody out by the ear: a pair of clips made for each other (his Ear_<Name>, their EarWalk), on one clock and one
// origin, worked out by every screen for itself from the snapshot. The clips hold the distance: whoever he holds is drawn at his right
// hand, not on the server's place for them behind him. Nobody really moves.
import { EJECT, SEBI, type Character } from '../constants.ts';
import { blocked } from '../level/motion.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { over, type Catching } from './catching.ts';
import { EARWALK_CLIP, earClip, type Catcher, type SlapClip } from './slaps.ts';

/** Seconds the clips last, and how long they take to come in, to go, and to give way to a wall. */
export const EAR_LOOP = 2.2, EAR_FADE = .3;
/** Moments of the clips with all four feet down: there they wait while he stands. */
const RESTS = [.55, 1.65];
/** Where their hips are in the clips: metres to his right and behind him. */
const HIPS: Record<Character, readonly [right: number, back: number]> = { klax: [.72, .6], alex: [.72, .67], rada: [.72, .68], marica: [.71, .74] };
/** In a narrow place he goes through at an angle, right shoulder back (radians), so they come behind him with the ear still in his hand,
 *  and over to the left (metres); only where neither is enough is the ear let go. What each costs against a freer place: */
const TWIST = [0, .26, .52, .79], ASIDE = [0, .1, .2], TWISTED = .12, WENT = .2;
/** Looked at this far ahead too (metres), and wide again only after this long (seconds). */
const AHEAD = [.2, .4], WIDE = .15;
/** Pushed into Baia 2 they are out of his hand from this far on; put elsewhere altogether from FAR on. */
const PUSHED = EJECT.trail + .2, FAR = 2;
/** His turns come in steps: both swing round over this (1/s), and no faster than this (rad/s): they are a metre from him. */
const SWING = 7, FASTEST = 4;
/** This long at most he stands with them before the walk comes in (seconds). */
const WAIT = .3;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const toward = (from: number, to: number, step: number) => from + Math.max(-step, Math.min(step, to - from));

type Space = { share: number; aside: number; twist: number };
const worth = (it: Space) => it.share - it.twist * TWISTED - it.aside * WENT;

/** The way they fit best with him at `sebi`, now and a little ahead: turned, aside, and how much of the way from their own place to his
 *  hand is free floor (0 to 1). Their own place always is free: they follow his footsteps. */
export function room(who: Character, sebi: Intent, you: { x: number; z: number }, yaw: number, closed: string[]): Space {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const free = (aside: number, twist: number, ahead: number) => {
    const at = { x: sebi.x - rx * aside + fx * ahead, z: sebi.z - rz * aside + fz * ahead };
    if (blocked(at, closed)) return -1;
    const to = hips(who, at, yaw - twist, 1), start = { x: you.x + fx * ahead, z: you.z + fz * ahead };
    let share = 0;
    for (let i = 1; i <= 10; i++) {
      const k = i / 10;
      if (blocked({ x: start.x + (to.x - start.x) * k, z: start.z + (to.z - start.z) * k }, closed)) break;
      share = k;
    }
    return share;
  };
  let best: Space = { share: 0, aside: 0, twist: 0 };
  for (const twist of TWIST) for (const aside of ASIDE) {
    if (worth({ share: 1, aside, twist }) <= worth(best)) continue;
    let share = Math.max(0, free(aside, twist, 0));
    for (const ahead of AHEAD) {
      const soon = share > 0 ? free(aside, twist, ahead) : 0;
      // A wall ahead of himself: he turns before it.
      if (soon < 0) break;
      share = Math.min(share, soon);
    }
    const it = { share, aside, twist };
    if (share > 0 && worth(it) > worth(best) + .001) best = it;
  }
  return best;
}

/** Where their hips are drawn, with the pair at `at` turned to `yaw`. */
export function hips(who: Character, at: { x: number; z: number }, yaw: number, weight: number) {
  const [right, back] = HIPS[who];
  return { x: at.x + (Math.cos(yaw) * right + Math.sin(yaw) * back) * weight, z: at.z + (Math.cos(yaw) * back - Math.sin(yaw) * right) * weight };
}

export function createEarWalk(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let it: { who: Character; t: number; yaw: number; in: number; share: number; aside: number; twist: number; aim?: Space; space?: Space; tick?: number; tight: number; speed: number; x: number; z: number; last: number; off: boolean; waited: number; his?: number; theirs?: number } | undefined;
  /** The turn to `want`, on round the same side while they themselves turn round to him; once there, the short way. */
  const round = (was: number | undefined, want: number, real: number) => was === undefined || it!.in >= 1 ? wrap(want - real) : was + wrap(want - real - was);
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. `from`: the attack that leads to it. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined, from?: Catching): Catching | undefined {
    const { sebi } = state, held = state.phase === 'playing' && sebi ? state.players.find((player) => player.held === 'ear') : undefined;
    if (held && it?.who !== held.character) it = { who: held.character, t: RESTS[0], yaw: sebi!.yaw, in: 0, share: 0, aside: 0, twist: 0, tight: 0, speed: 0, x: sebi!.x, z: sebi!.z, last: now, off: false, waited: 0, his: from?.sebi.turn, theirs: from?.caught?.turn };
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
    // Before the hand has them he is just turning round to go: at once.
    const swing = wrap(sebi.yaw - it.yaw);
    it.yaw += it.in < .2 ? swing : Math.max(-FASTEST * dt, Math.min(FASTEST * dt, swing * (1 - Math.exp(-dt * SWING))));
    const rate = Math.min(1.5, it.speed / SEBI.walk);
    if (rate > .15) it.t = (it.t + dt * rate) % EAR_LOOP;
    else {
      // He stands: on to the next moment with their feet down.
      const rest = RESTS.find((t) => t >= it!.t - .02) ?? RESTS[0] + EAR_LOOP;
      it.t = Math.min(rest, it.t + dt * .7) % EAR_LOOP;
    }
    // He takes them before he turns to go: the walk comes in as he sets off.
    if (step > .001) it.off = true;
    it.waited += dt;
    const on = !!held && (it.off || it.waited > WAIT) && !(sebi.state === 'LockUp' && far > PUSHED);
    it.in = toward(it.in, Number(on), dt / EAR_FADE);
    // Looked at once a tick: it is the dearest part, on a phone in a doorway.
    if (!it.space || it.tick !== state.tick) { it.space = room(it.who, sebi, you, it.yaw, state.closed); it.tick = state.tick; }
    const { space } = it;
    if (!it.aim) Object.assign(it, space, { aim: space });
    it.tight = worth(space) < worth(it.aim!) - .01 ? 0 : it.tight + dt;
    // At once into a narrower place, a moment later into a wider one.
    if (!it.tight || it.tight > WIDE) it.aim = space;
    const hit = (at: Space) => {
      const drawn = hips(it!.who, sebi, it!.yaw - at.twist * at.share, 1);
      return blocked({ x: you.x + (drawn.x - you.x) * at.share, z: you.z + (drawn.z - you.z) * at.share }, state.closed);
    };
    // He turned a corner and swung them at a wall: faster. Back out wide only past the door's frame.
    const aim = it.aim!, inside = hit(it), pace = dt / EAR_FADE * (inside ? 2 : 1), wider = worth(aim) > worth(it);
    const next = { share: toward(it.share, aim.share, pace), aside: toward(it.aside, aim.aside, pace * ASIDE.at(-1)!), twist: toward(it.twist, aim.twist, pace * TWIST.at(-1)!) };
    if (!wider || !hit(next)) Object.assign(it, next);
    // Against the wall with no way round: back toward their own place.
    else if (inside) it.share = toward(it.share, 0, pace);
    if (it.in <= 0) {
      if (!held) it = undefined;
      return undefined;
    }
    const weight = smooth(it.in) * it.share, x = -Math.cos(it.yaw) * it.aside * weight, z = Math.sin(it.yaw) * it.aside * weight;
    const yaw = it.yaw - it.twist * it.share;
    it.his = round(it.his, yaw, sebi.yaw);
    it.theirs = round(it.theirs, yaw, you.yaw);
    const pose = { t: it.t, weight, whole: true as const };
    // The slap or the pull that led to it lies over it until it has faded: only what that leaves of the place and the turn.
    const hisPart = 1 - Math.min(1, from?.sebi.weight ?? 0), theirPart = from?.victim === it.who ? 1 - Math.min(1, from.caught?.weight ?? 0) : 1;
    const turn = it.theirs * smooth(it.in) * theirPart, part = weight * theirPart;
    // Their body goes the straight way to his hand, however far they turn round meanwhile: the clip has it a metre from the origin.
    const to = hips(it.who, { x: sebi.x + x, z: sebi.z + z }, yaw, 1), body = hips(it.who, { x: 0, z: 0 }, you.yaw + turn + (theirPart < 1 ? from!.caught!.turn : 0), 1);
    return {
      victim: it.who,
      sebi: { ...pose, clip: his, x: x * hisPart, z: z * hisPart, turn: it.his * smooth(it.in) * hisPart },
      caught: { ...pose, clip: theirs, x: (to.x - you.x - body.x) * part, z: (to.z - you.z - body.z) * part, turn },
    };
  };
}
/** The walk, and over it the end of the slap or the pull that led to it. */
export const after = (led: Catching, attack: Catching): Catching =>
  ({ ...attack, victim: led.victim, sebi: over(led.sebi, attack.sebi), caught: attack.caught && attack.victim === led.victim ? over(led.caught!, attack.caught) : led.caught });
