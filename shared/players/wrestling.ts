// M-115a: the hammer over the thermostat, and the two who pull at it: worked out by every screen for itself from the snapshot. Sebi's
// blow is a man filmed while nailing (the clip Smash, tools/moves/smash.mjs), wound to the server's tick; whoever pulls stands braced as
// the walk with something heavy has them. The hands of both are put on the thermostat itself (characters/arms.ts).
import { TICK_MS, type Character } from '../constants.ts';
import type { Grasp, Handwork } from '../characters/arms.ts';
import { ANVIL, SMITH, TUG } from '../finale.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from './catching.ts';
import type { SlapPose } from './slapping.ts';
import { PULLER_CLIP, SMASH_CLIP, type Catcher, type SlapClip } from './slaps.ts';

/** Seconds of the clip: one blow of it (hammer down, highest, down), then he looks at what he has hit. */
export const BLOW = { from: 2.47, top: 2.86, hit: 3.2, look: [3.28, 3.48] } as const;
/** The hammer starts up so long before a blow and is up `held` before it comes down. */
const RISE = 1.7, HELD = .5, STRIKE = BLOW.hit - BLOW.top;
/** The clip's plank is so much higher than the kitchen table, and its nail so far from where the thermostat lies (metres; his right, down, back). */
export const LOWER = { x: 0, y: -.1, z: .06 };
/** The puller's moment of the walk: both feet down, leaning away. */
export const BRACED = 1.86;
/** Up, it goes out to his right: in the film it would be before his face. */
const ASIDE = { x: .3, y: .04, z: .16 };
/** Metres (and radians) he gives way when he loses it. */
const RECOIL = .14;
const FADE = .3, LIFT = .35;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** 0 to 1: how high the hammer is `left` seconds before the blow. */
export const raised = (left: number) => left <= 0 ? 0 : left < STRIKE ? smooth(left / STRIKE) : smooth((RISE - left) / (RISE - STRIKE - HELD));

/** How the thermostat lies while they pull: `k` 0 on the table, 1 between them; `give`: metres it has gone to the puller. */
export function between(k: number, give: number, shake: number) {
  const { ux, uz } = TUG;
  return { x: mix(ANVIL.x, TUG.x - ux * give, k), y: mix(ANVIL.y + .03, TUG.y + shake, k), z: mix(ANVIL.z, TUG.z - uz * give, k), turn: mix(-Math.PI / 2, Math.atan2(-uz, ux), k) };
}
type Place = ReturnType<typeof between>;

/** The puller's hands: at both long sides of the near end, thumbs up. */
export function pulling({ x, y, z }: Place): Record<'Left' | 'Right', Grasp> {
  const { ux, uz } = TUG, near = -.07, half = .062;
  // Right of the way they look (u): (-uz, ux).
  const hand = (side: 1 | -1): Grasp => ({ at: [x + ux * near - uz * half * side, y, z + uz * near + ux * half * side], fingers: [ux, .1, uz], palm: [uz * side, 0, -ux * side], elbow: [-uz * side * .5, -1, ux * side * .5] });
  return { Right: hand(1), Left: hand(-1) };
}
/** Sebi's left hand: from above over the far end. */
export function keeping({ x, y, z }: Place): Grasp {
  const { ux, uz } = TUG, far = .05;
  // Away from him and a little to whoever pulls: his forearm stays clear of theirs.
  return { at: [x + ux * far, y + .036, z + uz * far], fingers: [uz - .5 * ux, -.12, -ux - .5 * uz], palm: [0, -1, 0], elbow: [.1, -1, .4] };
}

export interface Wrestling extends Catching { place?: Place; still: true }

export function createWrestling(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let last = 0, weight = 0, up = 0, tug = 0, give = 0, falls: { next: number; at: number } | undefined, thrust: { tick: number; at: number } | undefined, who: Character | undefined, hold = 0, reel = 0, taken = false, falling = false;
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Wrestling | undefined {
    const { sebi, finale, moment } = state, dt = Math.max(0, Math.min(.1, (now - last) / 1000)), fresh = now - last > 1000;
    last = now;
    if (fresh) weight = tug = up = hold = reel = 0;
    const pull = moment?.kind === 'hammer' ? moment : undefined;
    if (pull) taken = !!pull.end?.won; else if (sebi?.state === 'Smash') taken = false;
    // Robbed, he stands there a moment: still at the table, his eyes on whoever has it, until he sets off.
    const robbed = taken && !!sebi && sebi.state !== 'Smash' && Math.hypot(sebi.x - SMITH.x, sebi.z - SMITH.z) < .12;
    // (The blow that breaks it ends the round: he stays at it.)
    const on = state.phase === 'lost' && weight > 0 && sebi?.state === 'Smash' || state.phase === 'playing' && (sebi?.state === 'Smash' || robbed), step = (from: number, to: number, seconds: number) => from + Math.max(-dt / seconds, Math.min(dt / seconds, to - from));
    weight = step(weight, Number(on), FADE);
    const clock = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (pull && !tug) { who = pull.who; give = 0; }
    if (pull?.who) who = pull.who;
    const won = taken, over = !pull || pull.end && !won;
    // Kept from them, it is back on the table before the hammer is.
    tug = step(tug, over ? 0 : 1, over ? .2 : LIFT);
    // Torn out of his hand he gives way, off to his right.
    reel = step(reel, Number(taken), .35);
    // Whoever loses lets go.
    hold = step(hold, over ? 0 : 1, .2);
    if (!sebi || weight <= 0) { falls = undefined; taken = false; return undefined; }
    if (finale?.next !== undefined && falls?.next !== finale.next) falls = { next: finale.next, at: clock(finale.next) };
    if (finale?.next === undefined) falls = undefined;
    if (pull?.thrust !== undefined && thrust?.tick !== pull.thrust) thrust = { tick: pull.thrust, at: clock(pull.thrust) };
    if (!pull) thrust = undefined;
    const jerkAt = thrust ? (now - thrust.at) / 1000 : 9, jerk = jerkAt < 0 || jerkAt > .5 ? 0 : Math.sin(Math.min(1, jerkAt / .12) * Math.PI / 2) * (1 - smooth((jerkAt - .12) / .38));
    if (pull) give += (((pull.bar - .5) * .12 + (won ? .1 : 0)) - give) * Math.min(1, dt * 8);
    const t = now / 1000, busy = smooth(tug), effort = state.calm ? .4 : 1;
    // Won, it does not go back to the table.
    const place = between(won ? 1 : busy, give - .05 * jerk, (Math.sin(t * 13) * .004 + Math.sin(t * 7.3) * .005) * effort);
    // The hammer: up as long as they pull; else by the clock of the next blow. Down as fast as filmed, up in its own time.
    const left = falls ? (falls.at - now) / 1000 : 9, want = pull && !pull.end ? 1 : !over ? up : robbed ? .3 : raised(left);
    if (over && left < STRIKE) falling = true; else if (want > up || up <= 0) falling = false;
    up = want > up && left > STRIKE ? Math.min(want, up + dt / .45) : !over ? want : Math.max(want, up - dt / (robbed ? .9 : STRIKE / 2));
    const clipAt = falling ? mix(BLOW.hit, BLOW.top, up) : mix(BLOW.from, BLOW.top, up) + (up > .9 ? Math.sin(t * 2.1) * .02 : 0);
    const his = clip('sebi', SMASH_CLIP);
    if (!his) return undefined;
    // Between two blows he looks at it, breathing.
    const [a, b] = BLOW.look, rests = (1 - smooth(up / .25)) * Number(!!over && !taken && !falling);
    const w = smooth(weight), high = smooth(up), low = 1 - high;
    const back = smooth(reel) * RECOIL, smith = standing(his, clipAt, w, { ...SMITH, x: SMITH.x + back, yaw: SMITH.yaw + back }, sebi);
    const work: Handwork = {
      upright: mix(9, 17, smooth(up)), holds: { Left: 'Grip' },
      hands: { Right: { share: 1, loose: .8 * high, shift: [mix(LOWER.x, ASIDE.x, high), LOWER.y * low + ASIDE.y * high, mix(LOWER.z, ASIDE.z, high)] },
        Left: { share: 1, loose: .2, ...busy > 0 && !won ? { grasp: keeping(place) } : { shift: [LOWER.x + back, LOWER.y + .01, LOWER.z + back] } } },
    };
    const you = who && (pull || tug > 0 || robbed) ? at(who) : undefined, theirs = who && clip(who, PULLER_CLIP);
    if (you && (busy > 0 || robbed)) work.look = { at: [you.x, 1.45, you.z], share: robbed ? .75 : .75 * busy };
    // Dragged along with it.
    const goes = give - .05 * jerk - .05;
    const caught = you && theirs && hold > 0 ? {
      ...standing(theirs, BRACED, smooth(hold), { x: you.x - TUG.ux * goes, z: you.z - TUG.uz * goes, yaw: Math.atan2(you.x - TUG.x, you.z - TUG.z) }, you),
      work: { upright: -4 - 5 * jerk + Math.sin(t * 5.1) * effort, look: { at: [sebi.x, 1.6, sebi.z] as const, share: .7 }, holds: { Left: 'Grip', Right: 'Grip' } as const,
        hands: { Left: { share: 1, grasp: pulling(place).Left }, Right: { share: 1, grasp: pulling(place).Right } } },
    } satisfies SlapPose : undefined;
    return { victim: caught && who, caught, still: true, place: tug > 0 ? place : undefined,
      sebi: { ...smith, work, ...rests > 0 ? { over: { clip: his, t: a + (b - a) * (.5 - .5 * Math.cos(t * 1.3)), weight: rests * w, x: 0, z: 0, turn: 0 } } : {} } };
  };
}
function standing(clip: SlapClip, t: number, weight: number, on: Intent | typeof SMITH, at: Intent): SlapPose {
  return { clip, t, weight, x: (on.x - at.x) * weight, z: (on.z - at.z) * weight, turn: wrap(on.yaw - at.yaw) * weight, whole: true };
}
