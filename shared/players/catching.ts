// M-061: how Sebi's slap looks, worked out by every screen for itself from the snapshot: both clips on one clock from the catch,
// whoever he caught drawn with their back to him, he himself drawn a little nearer or further. Nobody really moves or turns.
import { CATCH_SLAP, HZ, ITEMS, SLIP_FAR, STRIKE, TICK_MS, type Character } from '../constants.ts';
import type { Clasping } from '../characters/clasp.ts';
import { move } from '../level/motion.ts';
import { openLeaves } from '../level/swing.ts';
import type { Intent, Snapshot, Strike } from '../protocol.ts';
import { CATCH_CLIP } from './catch/table.ts';
import { FLING } from './fling.ts';
import { CAUGHT_CLIP, catchClip, DANCE_CLIPS, PULLED_CLIP, pullClip, SCRATCH_CLIP, SLIP_CLIP, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

const { hit, end, distance } = CATCH_CLIP;
/** Seconds: in, gone when it is broken off, and turned and in place by (the wind-up). */
const FADE_IN = .12, BREAK = .1, PLACED = .35;
/** From here on the ear's pose comes in, or the sweater's. */
const OVER = CATCH_SLAP.ticks / HZ;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };

/** 0 to 1: how much of the slide and the turns there is `t` seconds after the catch. */
export const placed = (t: number) => t < OVER ? smooth(t / Math.min(PLACED, hit)) : 1 - smooth((t - OVER) / (end - OVER));

/** M-140: a door's open leaf stands clear of his feet, not of his shoulders: drawn this far from it (metres), if there is floor. */
const SHOULDER = .3, EASE = .06;
export function offLeaves(at: Intent, closed: string[]) {
  let { x, z } = at;
  for (const [id, box] of openLeaves) {
    if (closed.includes(id)) continue;
    const dx = x - Math.max(box.x, Math.min(box.x + box.w, x)), dz = z - Math.max(box.z, Math.min(box.z + box.d, z)), far = Math.hypot(dx, dz);
    if (far > .01 && far < SHOULDER) ({ x, z } = move({ ...at, x, z }, dx / far * (SHOULDER - far), dz / far * (SHOULDER - far), closed));
  }
  return { ...at, x, z };
}
/** Where he is drawn from where he stands, and the way both of them look at the hit. */
export function lineUpCatch(victim: Character, sebi: Intent, at: Intent, closed: string[]) {
  const dx = at.x - sebi.x, dz = at.z - sebi.z, far = Math.hypot(dx, dz);
  const yaw = far > .05 ? Math.atan2(-dx, -dz) : sebi.yaw, by = Math.max(-CATCH_SLAP.slide, Math.min(CATCH_SLAP.slide, far - distance[victim]));
  const slid = { ...sebi, ...move(sebi, -Math.sin(yaw) * by, -Math.cos(yaw) * by, closed) }, to = offLeaves(slid, closed);
  // Beside a leaf he is not where the slide had him: they look at each other from there.
  const moved = Math.hypot(to.x - slid.x, to.z - slid.z) > .001 && Math.hypot(at.x - to.x, at.z - to.z) > .05;
  return { x: to.x - sebi.x, z: to.z - sebi.z, yaw: moved ? Math.atan2(-(at.x - to.x), -(at.z - to.z)) : yaw };
}

/** `free`: how much of the place he walks at is still in it (0 to 1; else what `sebi.weight` leaves). */
export interface Catching { victim?: Character; sebi: SlapPose; caught?: SlapPose; free?: number; /** M-128, M-165: his right hand closes round their forearm, or their ankle. */ clasp?: Clasping;
  /** M-145: they hang on his right shoulder, which is baked `at` (metres in the world, up from his floor): wherever another clip on him takes it, they go with it. */ rides?: { at: readonly [number, number, number]; weight: number } }
/** M-140: metres beside his place, gently off and gently there (`rate`: how quickly, 1/s). */
export function createEase(rate: number) {
  let was: { x: number; z: number; vx: number; vz: number; now: number } | undefined;
  return (x: number, z: number, now: number, /** There at once. */ jump = false) => {
    if (!was || jump) was = { x, z, vx: 0, vz: 0, now };
    const dt = Math.max(0, now - was.now) / 1000, e = Math.exp(-rate * dt), on = (off: number, v: number) => { const k = v + rate * off; return [(off + k * dt) * e, (v - rate * k * dt) * e] as const; };
    const [dx, vx] = on(was.x - x, was.vx), [dz, vz] = on(was.z - z, was.vz);
    was = { x: x + dx, z: z + dz, vx, vz, now };
    return { x: was.x, z: was.z };
  };
}
/** He walks past an open leaf the way he stands beside one, or its edge stood in his shoulder: metres from where he stands. */
export function createAside() {
  const ease = createEase(16);
  let was: Intent | undefined;
  return function update(sebi: Intent, closed: string[], now: number) {
    const to = offLeaves(sebi, closed), far = !was || Math.hypot(sebi.x - was.x, sebi.z - was.z) >= .5;
    was = { ...sebi };
    return ease(to.x - sebi.x, to.z - sebi.z, now, far);
  };
}
/** How much of that what has him leaves. */
export const freeOf = (poses: readonly (Catching | undefined)[]) => poses.reduce((left, it) => it ? left * (it.free ?? 1 - Math.min(1, it.sebi.weight)) : left, 1);

/** M-067: the arm pull: this part of the pair of clips (his hand is on the arm from 1 s to 1.7), then it stays there and fades. */
const PULL = { from: .6, to: 1.7, in: .3, out: .3 } as const, PULL_OUT = { ...FLING.clip, in: .06, out: .3 } as const;
/** His scratch: sooner over than recorded. */
const SCRATCH = { rate: 1.5, in: .12, out: .25 } as const;
const SLIP = { rate: 5.2 / (ITEMS.slipTicks / HZ), in: .12, out: .3 } as const;
/** M-126: the dance; broken off, it goes out as softly. */
const DANCE = { in: .4, out: .45 } as const;
const HOLD = STRIKE.ticks / HZ;
/** In, full, and out from `until` seconds on. */
const fades = (t: number, into: number, until: number, out: number) => Math.min(smooth(t / into), 1 - smooth((t - until) / out));
/** A whole-body clip that stands on a place of its own, wherever its body really is. */
function standing(clip: SlapClip, t: number, weight: number, on: Intent, at: Intent): SlapPose {
  return { clip, t, weight, x: (on.x - at.x) * weight, z: (on.z - at.z) * weight, turn: wrap(on.yaw - at.yaw) * weight, whole: true };
}
/** M-067: his attack from 16 °C on, `t` seconds after the catch. */
export function strikePoses(strike: Strike, victim: Character, t: number, left: number, sebi: Intent, you: Intent | undefined, clip: (who: Catcher, name: string) => SlapClip | undefined): Catching | undefined {
  if (strike.kind === 'scratch') {
    const his = clip('sebi', SCRATCH_CLIP), weight = fades(t, SCRATCH.in, HOLD - .1, SCRATCH.out) * left;
    return his && weight > 0 ? { victim, free: 1, sebi: { clip: his, t: t * SCRATCH.rate, weight, x: 0, z: 0, turn: 0, whole: true } } : undefined;
  }
  const his = clip('sebi', pullClip(victim)), theirs = clip(victim, PULLED_CLIP), part = strike.out ? PULL_OUT : { ...PULL, rate: 1 }, weight = fades(t, part.in, (part.to - part.from) / part.rate, part.out) * left;
  if (!his || !theirs || !you || weight <= 0) return undefined;
  const at = Math.min(part.to, part.from + t * part.rate);
  return { victim, sebi: standing(his, at, weight, strike, sebi), caught: standing(theirs, at, weight, strike, you) };
}
export function createCatching(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let it: { victim: Character; tick: number; since: number; cut?: number; strike?: Strike; line?: ReturnType<typeof lineUpCatch>; at?: number; his?: number; theirs?: number } | undefined;
  let fell: { tick: number; since: number } | undefined;
  let jig: (NonNullable<NonNullable<Snapshot['sebi']>['dance']> & { since: number; cut?: number }) | undefined;
  /** The turn to `want`, the shortest way at first and then on round the same side, whichever way they really turn meanwhile. */
  const round = (was: number | undefined, want: number, real: number) => was === undefined ? wrap(want - real) : was + wrap(want - real - was);
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const slap = state.phase === 'playing' ? state.sebi?.slap : undefined, { sebi } = state;
    if (slap && (it?.tick !== slap.tick || it.victim !== slap.victim)) it = { ...slap, since: now - (state.tick - slap.tick) * TICK_MS };
    // M-067: on the oil.
    const slip = state.phase === 'playing' ? sebi?.slip : undefined;
    if (!slip) fell = undefined;
    else if (fell?.tick !== slip.tick) fell = { tick: slip.tick, since: now - (state.tick - slip.tick) * TICK_MS };
    if (slip && sebi && !slap) {
      const t = Math.max(0, (now - fell!.since) / 1000), clips = clip('sebi', SLIP_CLIP), until = ITEMS.slipTicks / HZ, weight = fades(t, SLIP.in, until, SLIP.out);
      return clips && weight > 0 ? { sebi: { ...standing(clips, Math.min(5.2, t * SLIP.rate), weight, slip, sebi), reach: slip.far / SLIP_FAR } } : undefined;
    }
    // M-126: to the saxophone, on the spot he stands on.
    const dance = state.phase === 'playing' ? sebi?.dance : undefined;
    if (dance && jig?.tick !== dance.tick) jig = { ...dance, since: now - (state.tick - dance.tick) * TICK_MS };
    if (jig && !slap && sebi) {
      if (!dance) jig.cut ??= now;
      // M-192: a tune is three dances long: his two by turns, a breath between them.
      const gone = Math.max(0, (now - jig.since) / 1000), part = ITEMS.saxPart / HZ, n = Math.min(Math.ceil(jig.ticks / ITEMS.saxPart) - 1, Math.floor(gone / part));
      const t = gone - n * part, until = Math.min(part, jig.ticks / HZ - n * part), clips = clip('sebi', DANCE_CLIPS[n % 2 ? jig.take === 1 ? 2 : 1 : jig.take]);
      const weight = fades(t, DANCE.in, until - DANCE.out, DANCE.out) * (jig.cut === undefined ? 1 : 1 - smooth((now - jig.cut) / 1000 / DANCE.out));
      if (clips && weight > 0) return { sebi: standing(clips, Math.min(until, t), weight, jig, sebi) };
      if (!dance) jig = undefined;
    } else if (!dance) jig = undefined;
    if (!it) return undefined;
    if (!slap) it.cut ??= now;
    const t = Math.max(0, (now - it.since) / 1000), left = it.cut === undefined ? 1 : 1 - (now - it.cut) / 1000 / BREAK, you = at(it.victim);
    if (it.strike) {
      const poses = sebi && left > 0 ? strikePoses(it.strike, it.victim, t, left, sebi, you, clip) : undefined;
      if (!poses && !slap) it = undefined;
      return poses;
    }
    const give = clip('sebi', catchClip(it.victim)), take = clip(it.victim, CAUGHT_CLIP);
    if (t >= end || left <= 0 || !sebi || !you || !give || !take) { if (!slap) it = undefined; return undefined; }
    // Once it is over they walk off: he is let go from where he was drawn last.
    // (A door that shuts or opens beside them meanwhile moves him: not in one picture.)
    if (!it.line || t < OVER) {
      const to = lineUpCatch(it.victim, sebi, you, state.closed), was = it.line, k = was ? 1 - Math.exp(-Math.max(0, t - (it.at ?? t)) / EASE) : 1;
      it.line = was ? { x: was.x + (to.x - was.x) * k, z: was.z + (to.z - was.z) * k, yaw: was.yaw + wrap(to.yaw - was.yaw) * k } : to;
      it.at = t;
    }
    it.his = round(it.his, it.line.yaw, sebi.yaw);
    it.theirs = round(it.theirs, it.line.yaw, you.yaw);
    const weight = Math.min(1, t / FADE_IN, (end - t) / (end - OVER)) * left, k = placed(t) * left;
    return {
      victim: it.victim, free: 1 - k,
      sebi: { clip: give, t, weight, x: it.line.x * k, z: it.line.z * k, turn: it.his * k, whole: true },
      caught: { clip: take, t, weight, x: 0, z: 0, turn: it.theirs * k, whole: true },
    };
  };
}
/** A friend's slap that is just fading out, and his over it; M-072: the walk by the ear, and the slap or the pull that led to it over that. */
export const over = (under: SlapPose | undefined, top: SlapPose): SlapPose => !under ? top
  : { ...under, x: under.x + top.x, z: under.z + top.z, turn: under.turn + top.turn, whole: true, over: under.over ? over(under.over, top) : top };
/** M-115a: the pose in it that has hands to put somewhere, if any. */
export const working = (pose: SlapPose | undefined): SlapPose | undefined => { for (let it = pose; it; it = it.over) if (it.work) return it; return undefined; };
