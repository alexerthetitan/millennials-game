// M-038: what a player's model does, as plain rules (tested without a screen): the gait for a speed, which way the body
// turns when somebody walks sideways or backwards, and which small move or gesture plays while they stand.
import { stoodBy } from '../bystanders.ts';
import type { Holds } from '../characters/fingers.ts';
import { HZ } from '../constants.ts';
import type { Player, Snapshot } from '../protocol.ts';
import { ACTS, HAPPY, KNEEL } from './acts.ts';

export type Gait = 'Idle' | 'Walk' | 'WalkCarry' | 'Run' | 'Sprint' | 'TurnLeft' | 'TurnRight';
export const STEPS = ['Walk', 'WalkCarry', 'Run', 'Sprint'] as const;
export type StepGait = typeof STEPS[number];
export const isStep = (gait: string): gait is StepGait => (STEPS as readonly string[]).includes(gait);
/** A gait's ground speed (m/s at timeScale 1) by its share of the pose, the rest being the idle: the smaller the
 *  share, the shorter the steps. Measured on the model, shares rising to 1. */
export type Strides = readonly (readonly [share: number, speed: number])[];
export interface Ground { walk: Strides; run: Strides }
/** How far a gait may be slowed down or sped up before it looks wrong. */
export const SCALE = { min: .7, max: 1.5 } as const;
/** M-067: a carrying walk is sped up less. */
export const CARRY_MAX = 1.4;
const HYST = .12, STILL = .15, TURNING = 1.2;
/** Close to full speed (2 m/s) they run. */
export const RUN_FROM = 1.65;
/** `was`: the gait of the last frame, for the hysteresis. `back`: walking backwards (never a run). M-067: `chased`: Sebi is after
 *  them, they sprint. `carrying`: metres a second up to which the walk with something big in the arms can go. */
export function chooseGait(speed: number, turn: number, was: Gait, back = false, chased = false, carrying = 0): Gait {
  const moving = isStep(was);
  if (speed < STILL + (moving ? -.05 : .05)) {
    const turning = was === 'TurnLeft' || was === 'TurnRight' ? TURNING * .6 : TURNING;
    return Math.abs(turn) > turning ? turn > 0 ? 'TurnLeft' : 'TurnRight' : 'Idle';
  }
  if (!back && speed > RUN_FROM + (was === 'Run' || was === 'Sprint' ? -HYST : HYST)) return chased ? 'Sprint' : 'Run';
  return speed < carrying - (was === 'WalkCarry' ? 0 : HYST) ? 'WalkCarry' : 'Walk';
}
/** How the gait plays at this speed so that the planted foot stays where it is: its time scale, and once that is at
 *  its slowest, shorter steps (`share` of the clip over the idle). The clips cover 2.3 and 4.7 m/s; players do 0–2. */
export function pace(strides: Strides, speed: number, most: number = SCALE.max): { scale: number; share: number } {
  const full = strides.at(-1)![1], scale = speed / full;
  if (scale >= SCALE.min) return { scale: Math.min(most, scale), share: 1 };
  const want = speed / SCALE.min;
  let [s0, v0] = [0, 0];
  for (const [s1, v1] of strides) {
    if (want <= v1 && v1 > v0) return { scale: SCALE.min, share: Math.max(.15, s0 + (s1 - s0) * (want - v0) / (v1 - v0)) };
    [s0, v0] = [s1, v1];
  }
  return { scale: SCALE.min, share: 1 };
}

/** Put somewhere else (the red door, a reset), not walked: further in one frame than anybody runs. */
export function isJump(dx: number, dz: number, dt: number) {
  return Math.hypot(dx, dz) > .5 + 2.5 * dt;
}
/** Phones walk one way and look another: the hips turn toward the walk, the chest and head stay with the look.
 *  `angle`: the walk's direction from the look's, radians, + to the left. Past a right angle the legs go backwards. */
export function stride(angle: number, wasBack: boolean) {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  const back = Math.abs(a) > (wasBack ? 1.65 : 1.9);
  return { back, hips: back ? Math.atan2(Math.sin(a + Math.PI), Math.cos(a + Math.PI)) : a };
}

/** still: nothing but the idle (hands busy, dropped phone). calm: a different idle now and then. */
export type Mood = 'still' | 'calm' | 'vote' | 'lecture';
interface Pool { clips: readonly string[]; /** seconds between two */ gap: readonly [number, number]; /** seconds before the first */ first: readonly [number, number] }
export const POOLS: Record<Exclude<Mood, 'still'>, Pool> = {
  calm: { clips: ['Idle02', 'IdleF01'], gap: [5, 13], first: [2, 10] },
  // M-138: not MxArgue1 (he tips over sideways like a plank) nor MxNo (the forearm goes into the clothes).
  vote: { clips: ['MxPoint1', 'MxShrug', 'IdleArms'], gap: [.3, 1.3], first: [.1, .9] },
  lecture: { clips: ['MxDisappointed', 'MxShrug', 'IdleArms'], gap: [2.5, 6], first: [1, 3] },
};
/** M-138: seconds the arms take to fold or unfold: sooner, and one hand snaps through the other. */
export const FOLD = .55;
/** A longer gesture is played a piece at a time; the idles (2.2 s loops) twice. */
const PIECE = 4;

export interface Move { clip: string; /** where in the clip it starts, seconds */ from: number; start: number; end: number }

/** Picks the moves while somebody stands. `update` once a frame with the time in seconds; `free`: standing still. */
export function createMoves(lengths: Record<string, number>, random: () => number = Math.random) {
  let mood: Mood = 'still', now: Move | undefined, last = '', next = 0;
  const between = ([a, b]: readonly [number, number]) => a + (b - a) * random();
  return {
    update(t: number, want: Mood, free: boolean): Move | undefined {
      if (want === 'still' || !free) {
        // Walking off ends it at once (the model fades it out); the next one waits its turn.
        now = undefined;
        mood = 'still';
        return undefined;
      }
      const pool = POOLS[want];
      if (want !== mood) { mood = want; now = undefined; next = t + between(pool.first); }
      if (now && t >= now.end) { now = undefined; next = t + between(pool.gap); }
      if (!now && t >= next) {
        const choice = pool.clips.filter((clip) => clip !== last && lengths[clip] > 0);
        if (!choice.length) return undefined;
        const clip = choice[Math.min(choice.length - 1, Math.floor(random() * choice.length))];
        const length = lengths[clip], idle = clip.startsWith('Idle') && clip !== 'IdleArms';
        const out = clip === 'IdleArms' ? FOLD : .25, lasts = idle ? length * 2 : Math.min(PIECE, length - out);
        now = { clip, from: idle ? 0 : Math.max(0, length - out - lasts) * random(), start: t, end: t + lasts };
        last = clip;
      }
      return now;
    },
  };
}

/** M-067: a small habit (Rada's hat, Sebi's watch): after 8 s of standing, then every 20 to 40 s. */
export function createHabit(seconds: number, random: () => number = Math.random) {
  let next: number | undefined, from: number | undefined;
  /** Once a frame, `t` in seconds. True while it plays. */
  return (t: number, free: boolean) => {
    if (!free) { next = from = undefined; return false; }
    next ??= t + 8;
    if (from === undefined && t >= next) from = t;
    if (from !== undefined && t >= from + seconds) { from = undefined; next = t + 20 + 20 * random(); }
    return from !== undefined;
  };
}

/** M-067: how near he must be to scare somebody who stands still, metres. */
const SCARY = 6;
/** M-067: he runs after this one, or hunts and sees them. */
export function isChased(player: Player, sebi: Snapshot['sebi']) {
  return !!sebi && !sebi.away && !player.held && !player.hidden && !player.ghost
    && (sebi.state === 'EjectPlayer' && sebi.target === player.character || sebi.cycle?.phase === 'hunt' && sebi.seen.includes(player.character));
}
/** What a player is busy with, from the snapshot alone. */
export interface Doing { mood: Mood; /** `Quiet`: M-117, the idle with next to no sway (rig.ts). */ base: 'Idle01' | 'Idle02' | 'Quiet'; carry: boolean; reach: boolean; ear: boolean;
  /** M-066: what the fingers hold or press (characters/fingers.ts). */
  holds: Holds;
  /** M-067: Sebi is after them; he hunts, close by. */
  chased: boolean; scared: boolean;
  /** M-073: on a seat. */
  sit?: boolean;
  /** M-067: their hands at something, `t` seconds ago; `loop`: their dance. `key`: this one, not the next of its kind. */
  act?: { clip: string; key: string; rate: number; t: number; loop?: true } }
const both = (hold: 'Grip' | 'Pinch'): Holds => ({ Left: hold, Right: hold });
/** M-117: who has the red room's hammer in their hand. */
export const hammerOf = (red: Snapshot['red']) => red?.bed && red.hammer && red.thermostat === 'ice' ? red.inside : undefined;
function holding(player: Player, state: Pick<Snapshot, 'tick'> & Partial<Pick<Snapshot, 'red'>>, act: Doing['act'], reach: boolean): Holds {
  if (player.carrying) return both(player.carrying === 'clothes' ? 'Pinch' : 'Grip');
  if (act) {
    if (act.clip === KNEEL.clip) return both('Grip');
    const { grip, rate = 1, from = 0 } = player.act && act.clip === ACTS[player.act.do].clip ? ACTS[player.act.do] : {}, t = from + (state.tick - (player.act?.tick ?? 0)) / HZ * rate;
    return grip && t >= grip[0] && t < grip[1] ? { Right: 'Grip' } : {};
  }
  if (!reach && hammerOf(state.red) === player.character) return { Right: 'Grip' };
  // The red door's handle; else the thermostat (a radiator's valve is done kneeling).
  return reach ? { Right: player.exiting ? 'Grip' : 'Press' } : {};
}
function acting(player: Player, state: Pick<Snapshot, 'phase' | 'tick' | 'act'>): Doing['act'] {
  if (!player.connected || player.held || player.carrying || state.phase !== 'playing') return undefined;
  if (player.kneel) return { ...KNEEL, key: 'kneel', t: 0 };
  const it = player.act;
  if (!it || player.valve !== undefined) return undefined;
  const { clip, from, rate, seconds } = ACTS[it.do], t = Math.max(0, (state.tick - it.tick) / HZ), key = it.do + it.tick;
  if (t < seconds) return { clip, key, rate, t: from + t * rate };
  return it.won && state.act < 3 && t < seconds + HAPPY ? { clip: 'Happy', key: key + 'won', rate: 1, t: t - seconds, loop: true } : undefined;
}
/** M-072: are they hammering, for the ear and for the crate too. */
export const nailing = (player: Player, state: Pick<Snapshot, 'phase' | 'tick' | 'act'>) => player.act?.do === 'hammer' && !player.hidden && acting(player, state)?.clip === ACTS.hammer.clip;
/** (Held or lectured, the server turns them to face Sebi.) */
export function doing(player: Player, state: Pick<Snapshot, 'vote' | 'phase' | 'sebi' | 'tick' | 'act' | 'stairs' | 'moment'> & Partial<Pick<Snapshot, 'red'>>): Doing {
  // M-119: Bunica's aerial in their hand.
  const tv = state.stairs?.puzzle, aerial = tv?.kind === 'adverts' && !!tv.aerial.by && tv.aerial.by === player.character;
  // M-169: at the fridge both their hands are on its door: what they carry comes back afterwards.
  // M-160: at the red door the scene has the thermostat.
  const shoves = state.moment?.kind === 'chase' && (state.moment.id === 'fridge' || state.moment.id === 'burst') && state.moment.who === player.character;
  const carry = !!player.carrying && !shoves, act = acting(player, state), reach = !act && (!!player.valve || !!player.exiting || aerial), { sebi } = state;
  const lecture = player.held === 'lecture', ear = player.held === 'ear';
  const voting = !!state.vote && !state.vote.result && state.vote.left > 0;
  // M-117: whoever is in the red room stands before the film camera, near: nothing but a breath.
  const watching = !!state.red?.bed && state.red.inside === player.character;
  const attacked = player.held === 'slap' && sebi?.slap?.victim === player.character && sebi.slap.strike?.kind === 'scratch';
  const beside = stoodBy(player.character, state);
  const scared = attacked || beside && !carry || !voting && state.phase === 'playing' && state.act === 3 && player.connected && !player.held && !carry && !player.hidden
    && !!sebi && !sebi.away && (sebi.cycle?.phase === 'hunt' || sebi.state === 'EjectPlayer') && Math.hypot(sebi.x - player.x, sebi.z - player.z) < SCARY;
  const mood: Mood = scared || beside || act || !player.connected || ear || reach || carry || watching ? 'still' : lecture ? 'lecture' : voting ? 'vote' : 'calm';
  return { mood, base: lecture ? 'Idle02' : watching ? 'Quiet' : 'Idle01', carry, reach, ear, holds: holding(player, state, act, reach), chased: isChased(player, sebi), scared, ...(player.seat && !player.held ? { sit: true } : {}), ...(act ? { act } : {}) };
}
