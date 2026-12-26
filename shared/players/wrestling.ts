// M-115a: the hammer over the thermostat, and the two who pull at it: worked out by every screen for itself from the snapshot. Sebi's
// blow is a man filmed while nailing (the clip Smash, tools/moves/smash.mjs), wound to the server's tick; the pull is people filmed
// while one drags the other (Tug and Resist, tools/moves/tug.mjs), wound by the bar and by one heave after the other; whoever wins it
// stumbles back with it (Reel, the same tool).
// The hands of both are put on the thermostat itself (characters/arms.ts).
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { Grasp, Handwork } from '../characters/arms.ts';
import { ANVIL, FINALE, SMITH, TUG } from '../finale.ts';
import { flowing } from '../moment.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from './catching.ts';
import type { SlapPose } from './slapping.ts';
import { PULLER_CLIP, REEL_CLIP, RESIST_CLIP, SMASH_CLIP, type Catcher, type SlapClip } from './slaps.ts';

/** Seconds of the clip: one blow of it (hammer down, highest, down), then he looks at what he has hit. */
export const BLOW = { from: 2.47, top: 2.86, hit: 3.2, look: [3.28, 3.48] } as const;
/** The hammer starts up so long before a blow and is up `held` before it comes down. */
const RISE = 1.7, HELD = .5, STRIKE = BLOW.hit - BLOW.top;
/** The clip's plank is so much higher than the kitchen table, and its nail so far from where the thermostat lies (metres; his right, down, back). */
export const LOWER = { x: 0, y: -.1, z: .06 };
/** Seconds of Sebi's film: he has nearly got it, the puller has, and the step after it is out of his hand. */
export const DRAG = { his: .1, theirs: .75, won: 1 } as const;
/** The same of the puller's: low over the bent knees, and up on the step back. A heave takes them so far through it, and both `sway` metres the puller's way. */
const HEAVE = { his: .08, theirs: .24, by: .32, every: 1.3, quick: .32, sway: .1 } as const;
/** 0 to 1: how far a heave has got: thrown into it, then dragged back. */
export const heave = (t: number) => { const u = t / HEAVE.every - Math.floor(t / HEAVE.every); return u < HEAVE.quick ? smooth(u / HEAVE.quick) : 1 - smooth((u - HEAVE.quick) / (1 - HEAVE.quick)); };
/** Where they stand for it: the puller so far from the middle, along the way they pull, by the length of their arms; Sebi so far from his
 *  place at the table (metres, radians). */
const FROM: Record<Character, number> = { alex: .58, rada: .61, marica: .65, klax: .53 };
export const STAND = { x: .12, z: -.1, yaw: .12 };
/** Metres (and radians) he gives way when he loses it, and in how many seconds: any faster and his whole body seems to jump. */
const RECOIL = .14, GIVES = .6;
const FADE = .3, LIFT = .35;
/** Seconds from the pull into the steps back. */
const AWAY = .25;
/** Seconds: lost, he drags it back to the table; whoever pulled slips off it, one step back, and stands again. */
const BACK = .5, SLIP = .3, STEP = .5;
/** Seconds: the pull is decided, and its movements turn into what follows. */
const TURNS = .2;
/** The blow makes them jump back: the rest of that film, up to there, so much faster than filmed. */
const START = { to: 1, pace: 1.5 } as const;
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
  const { ux, uz } = TUG, near = -.062, half = .062;
  // Right of the way they look (u): (-uz, ux).
  const hand = (side: 1 | -1): Grasp => ({ at: [x + ux * near - uz * half * side, y, z + uz * near + ux * half * side], fingers: [ux, .1, uz], palm: [uz * side, 0, -ux * side], elbow: [-uz * side * .5, -1, ux * side * .5] });
  return { Right: hand(1), Left: hand(-1) };
}
/** Sebi's left hand: from above over the far end, the thumb down its end face. */
export function keeping({ x, y, z }: Place): Grasp {
  const { ux, uz } = TUG, far = .015;
  // Away from him and a little to whoever pulls: his forearm stays clear of theirs.
  return { at: [x + ux * far, y + .022, z + uz * far], fingers: [uz - .5 * ux, .1, -ux - .5 * uz], palm: [0, -1, 0], elbow: [-.35, -1, .4] };
}

export interface Wrestling extends Catching { place?: Place; still: true }

export function createWrestling(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let last = 0, flow = 0, weight = 0, up = 0, tug = 0, give = 0, falls: { next: number; at: number } | undefined, thrust: { tick: number; at: number } | undefined, drag = 0, grip = 0, who: Character | undefined, hold = 0, reel = 0, back = 0, hitAt: number | undefined, beat = 0, taken = false, falling = false;
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Wrestling | undefined {
    const { sebi, finale, moment } = state, dt = Math.max(0, Math.min(.1, (now - last) / 1000)), fresh = now - last > 1000;
    last = now;
    if (fresh) weight = tug = up = hold = reel = back = grip = 0;
    const pull = moment?.kind === 'hammer' ? moment : undefined;
    if (pull) taken = !!pull.end?.won; else if (sebi?.state === 'Smash') taken = false;
    // Robbed, he stands there a moment: still at the table, his eyes on whoever has it, until he sets off.
    const robbed = taken && !!sebi && sebi.state !== 'Smash' && Math.hypot(sebi.x - SMITH.x, sebi.z - SMITH.z) < .12;
    // (The blow that breaks it ends the round: he stays at it.)
    const on = state.phase === 'lost' && weight > 0 && sebi?.state === 'Smash' || state.phase === 'playing' && (sebi?.state === 'Smash' || robbed), step = (from: number, to: number, seconds: number) => from + Math.max(-dt / seconds, Math.min(dt / seconds, to - from));
    weight = step(weight, Number(on), FADE);
    const clock = (tick: number) => now - (state.tick - tick) * TICK_MS;
    // For what is asked again in every picture; the first time by the tick itself.
    flow = fresh ? state.tick : flowing(flow, dt * HZ, state.tick);
    const running = (tick: number) => now - (flow - tick) * TICK_MS;
    if (pull && !tug) { who = pull.who; give = 0; drag = (DRAG.his + DRAG.theirs) / 2; }
    // The picture cuts to it as it begins (moment.ts, shotOf): they have got hold of it by then. From the table it would fly to their hands.
    if (pull && !pull.end && !tug) tug = hold = grip = 1;
    // (A page that comes in the middle of it, too: their bodies are in it from its first picture.)
    if (fresh && on && pull && !pull.end) weight = 1;
    if (pull?.who) who = pull.who;
    const won = taken, over = !pull || pull.end && !won;
    // Kept from them, it is back on the table before the hammer is.
    tug = step(tug, over ? 0 : 1, over ? BACK : LIFT);
    // Torn out of his hand he gives way, off to his right.
    reel = step(reel, Number(taken), GIVES);
    // Won, they go back with it: seconds of that film.
    back = hold > 0 && pull?.end || taken && hold > 0 || over && back > 0 ? back + dt : 0;
    // Whoever loses lets go.
    hold = step(hold, over && (!back || back > STEP && !(pull?.end && !won)) ? 0 : 1, over ? .5 : .45);
    if (pull?.end && !won) hitAt = running(pull.end.tick + FINALE.strikeTicks); else if (!over || taken) hitAt = undefined;
    // His left hand is on it as long as it is his: it goes there and lets go in its own time.
    grip = step(grip, Number(!won && !!pull && (!pull.end || tug > .2)), .4);
    if (!sebi || weight <= 0) { falls = undefined; taken = false; return undefined; }
    if (finale?.next !== undefined && falls?.next !== finale.next) falls = { next: finale.next, at: clock(finale.next) };
    if (finale?.next === undefined) falls = undefined;
    if (pull?.thrust !== undefined && thrust?.tick !== pull.thrust) thrust = { tick: pull.thrust, at: clock(pull.thrust) };
    if (!pull) thrust = undefined;
    const jerkAt = thrust ? (now - thrust.at) / 1000 : 9, jerk = jerkAt < 0 || jerkAt > .5 ? 0 : Math.sin(Math.min(1, jerkAt / .12) * Math.PI / 2) * (1 - smooth((jerkAt - .12) / .38));
    const t = now / 1000, busy = smooth(tug), effort = state.calm ? .4 : 1;
    // Decided, they go over into it, and not from one picture to the next.
    const eased = pull?.end ? Math.min(1, Math.max(0, now - running(pull.end.tick)) / 1000 / TURNS) : 1;
    if (pull) give += (((pull.bar - .5) * .12 + (won ? .1 : 0)) - give) * Math.min(1, dt * 8 * eased);
    if (won) drag = Math.min(DRAG.won, drag + dt * eased); else if (pull) drag += (mix(DRAG.his, DRAG.theirs, pull.bar) - drag) * Math.min(1, dt * 6 * eased);
    // One heave after the other: the thermostat goes to them, and he takes it back.
    if (pull && !pull.end) beat = heave((now - running(pull.since)) / 1000) * effort; else beat -= beat * Math.min(1, dt * 7 * eased);
    const heaves = beat;
    const pulls = Math.max(0, drag - .08 * jerk + (heaves - .4) * .3 * (1 - smooth(reel)));
    // Won, it does not go back to the table.
    const place = between(won ? 1 : busy, give + .22 * heaves - .05 * jerk, (Math.sin(t * 13) * .004 + Math.sin(t * 7.3) * .005) * effort);
    // The hammer: up as long as they pull; else by the clock of the next blow. Down as fast as filmed, up in its own time.
    const left = falls ? (falls.at - now) / 1000 : 9, want = pull && !pull.end ? 1 : taken ? .3 : !over ? up : robbed ? .3 : raised(left);
    if (over && left < STRIKE) falling = true; else if (want > up || up <= 0) falling = false;
    up = want > up && left > STRIKE ? Math.min(want, up + dt / .45) : !over && !taken ? want : Math.max(want, up - dt / (taken ? .9 : STRIKE / 2));
    const clipAt = falling ? mix(BLOW.hit, BLOW.top, up) : mix(BLOW.from, BLOW.top, up) + (up > .9 || taken ? Math.sin(t * 2.1) * .02 : 0);
    const his = clip('sebi', SMASH_CLIP), resists = clip('sebi', RESIST_CLIP);
    if (!his) return undefined;
    // Between two blows he looks at it, breathing.
    const [a, b] = BLOW.look, rests = (1 - smooth(up / .25)) * Number(!!over && !taken && !falling);
    const w = smooth(weight), high = smooth(up), low = 1 - high;
    const gives = smooth(reel) * RECOIL, stands = busy * (1 - smooth(reel)), smith = standing(his, clipAt, w, { x: SMITH.x + gives + (STAND.x - TUG.ux * HEAVE.sway * heaves) * stands, z: SMITH.z + (STAND.z - TUG.uz * HEAVE.sway * heaves) * stands, yaw: SMITH.yaw + gives + STAND.yaw * stands }, sebi);
    const work: Handwork = {
      upright: mix(9, 17, smooth(up)), holds: { Left: 'Grip' },
      hands: { Right: { share: low, shift: [LOWER.x, LOWER.y, LOWER.z] },
        Left: { share: 1, loose: .2, shift: [LOWER.x * low, (LOWER.y + .01) * low, LOWER.z * low], ...grip > 0 ? { grasp: keeping(place), held: smooth(grip) } : {} } },
    };
    const you = who && (pull || tug > 0 || hold > 0 || robbed) ? at(who) : undefined, theirs = who && clip(who, PULLER_CLIP), reels = who && clip(who, REEL_CLIP);
    const hit = hitAt === undefined ? 0 : Math.max(0, now - hitAt) / 1000, more = won ? 0 : Math.min(START.to - STEP, hit * START.pace);
    if (you && (busy > 0 || robbed)) work.look = { at: [you.x, 1.45, you.z], share: robbed ? .3 : .3 * busy };
    // (Gone with him, if he goes in the middle of it.)
    const holds = smooth(hold) * w, off = smooth(back / (won ? AWAY : SLIP)), keeps = holds * (1 - off), bar = (drag - DRAG.his) / (DRAG.theirs - DRAG.his);
    const theirsAt = Math.max(0, mix(HEAVE.his, HEAVE.theirs, bar) + HEAVE.by * heaves - .05 * jerk);
    // Lost, their eyes go down to it, on the table under his hammer.
    const eyes = won || !over ? 0 : smooth(back / SLIP), away = FROM[who ?? 'alex'] + HEAVE.sway * heaves;
    const caught = you && theirs && holds > 0 ? {
      ...standing(theirs, theirsAt, holds, { x: TUG.x - TUG.ux * away, z: TUG.z - TUG.uz * away, yaw: Math.atan2(-TUG.uz, TUG.ux) }, you),
      rise: halfway(holds) + (won ? 0 : halfway(off)), work: { upright: 6 * heaves * (1 - off), look: { at: [mix(sebi.x, ANVIL.x, eyes), mix(1.6, ANVIL.y, eyes), mix(sebi.z, ANVIL.z, eyes)] as const, share: mix(.3, 1, eyes) }, holds: off > .5 && !won ? {} : { Left: 'Grip', Right: 'Grip' } as const,
        // The goal goes there and back, not the arm's turns: those would swing the elbow round.
        hands: Object.fromEntries((['Left', 'Right'] as const).map((side) => [side, { share: 1 / holds, grasp: pulling(place)[side], held: keeps }])) },
      ...reels && off > 0 ? { over: { clip: reels, t: won ? back : Math.min(back, STEP) + more, weight: holds * off, x: 0, z: 0, turn: 0 } } : {}
    } satisfies SlapPose : undefined;
    return { victim: caught && who, caught, still: true, place: tug > 0 ? place : undefined,
      sebi: { ...smith, work, over: under(resists && stands > 0 ? { clip: besideHammer(resists), t: pulls, weight: stands * w, x: 0, z: 0, turn: 0, rise: 1.3 * halfway(stands) } : undefined,
        rests > 0 ? { clip: his, t: a + (b - a) * (.5 - .5 * Math.cos(t * 1.3)), weight: rests * w, x: 0, z: 0, turn: 0 } : undefined) } };
  };
}
/** Metres (SlapPose.rise): most in the middle of the way. */
const halfway = (k: number) => .12 * k * (1 - k);
const under = (a: SlapPose | undefined, b: SlapPose | undefined) => a && b ? { ...a, over: b } : a ?? b;
/** All of it but the arm with the hammer. */
const without = new WeakMap<SlapClip, SlapClip>();
function besideHammer(clip: SlapClip) {
  let rest = without.get(clip);
  if (!rest) without.set(clip, rest = clip.filter(({ bone }) => !/^Right(Shoulder|UpperArm|LowerArm|Hand)$/.test(bone)));
  return rest;
}
function standing(clip: SlapClip, t: number, weight: number, on: Intent | typeof SMITH, at: Intent): SlapPose {
  return { clip, t, weight, x: (on.x - at.x) * weight, z: (on.z - at.z) * weight, turn: wrap(on.yaw - at.yaw) * weight, whole: true };
}
