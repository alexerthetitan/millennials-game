// M-058: how a slap looks, worked out by every screen for itself from the snapshot: which moment of which clip, and how far the
// slapper is drawn from where they really stand, so that the hand meets the head. The players themselves do not move.
import { SLAP, TICK_MS, type Character } from '../constants.ts';
import type { Handwork } from '../characters/arms.ts';
import type { Viseme } from '../characters/face.ts';
import type { Holds } from '../characters/fingers.ts';
import { move } from '../level/motion.ts';
import type { Intent, SlapView, Snapshot } from '../protocol.ts';
import { SLAP_CLIP } from './slap/table.ts';
import { slapClip, type SlapClip } from './slaps.ts';

/** What the rig plays over its own clips. `weight` 0 to 1; `x`, `z` metres in the world and `turn` radians: on top of where they stand. */
export interface SlapPose { clip: SlapClip; t: number; weight: number; x: number; z: number; turn: number;
  /** M-061: they stand still for it: the legs too, whatever they did. */
  whole?: true;
  /** M-131: it comes in slowly, out of a run too: a turn they are in the middle of goes on until it has them. */
  eased?: true;
  /** M-067: how much of the way the clip itself goes there is floor for, 0 to 1. */
  reach?: number;
  /** M-115a: metres the hips are kept higher: halfway from one stance to another the legs would be too long. */
  rise?: number;
  /** M-164: outside, over nothing: no shadow on a floor. */
  aloft?: true;
  /** M-115a: and the hands on something in the world. */
  work?: Handwork;
  /** M-130: what the mouth does meanwhile. */
  mouth?: Viseme;
  /** M-115a: Sebi's hate, 0 to 1: the eyes redder still, the teeth bare and grinding. */
  fury?: number;
  /** M-115a: hit when he does not expect it, 0 to 1: the mouth open, the eyes wide. */
  shock?: number;
  /** And how far the jaw has slipped to the other side, 0 to 1. */
  jaw?: number;
  /** M-174: an acted face for this moment: the weights of its shapes. */
  face?: Readonly<Record<string, number>>;
  /** M-061: another one on top (its place and turn are in this one's already). */
  over?: SlapPose; /** M-166: the floor's height there, for the shadow, where it is not the group's own (stairs). */ floor?: (x: number, z: number) => number; /** M-166: what his hands close on. */ holds?: Holds }
const { start, hit, end } = SLAP_CLIP;
/** Seconds: in, out, and gone when it is broken off (or missed). */
const FADE_IN = .12, FADE_OUT = .25, BREAK = .1;
/** They stand right this long before the hit, and stay a moment after it. */
const EARLY = .15, REST = .12;
/** The slapper turns this far at most from where they look. */
const TWIST = 1.3;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };

/** `a` within `most`, and gone by the time it is half a turn: round the back it would jump from one side to the other. */
const ease = (a: number, most: number, over = .8) => clamp(a, most) * smooth((Math.PI - Math.abs(a)) / over);

/** 0 to 1: how much of the slide and the turns there is at `t` (clip seconds). */
export const lean = (t: number) => t < hit ? smooth((t - start) / (hit - EARLY - start)) : 1 - smooth((t - hit - REST) / (end - hit - REST));

/** Where both are drawn at the hit: the slapper's slide and turn, the turn of whoever gets it. */
export function lineUp(slap: Pick<SlapView, 'by' | 'to' | 'side'>, by: Intent, to: Intent, closed: string[]) {
  const away = slap.side === 'back' ? Math.PI : 0, toward = Math.atan2(-(by.x - to.x), -(by.z - to.z));
  const turned = ease(wrap(toward + away - to.yaw), SLAP.turn);
  // The middle of that side; somebody who has turned right round is not walked round (nor through): only nearer or further.
  const faces = toward + ease(wrap(to.yaw + turned + away - toward), Math.PI, 1.8);
  const far = SLAP_CLIP.distance[slap.side][slap.by][slap.to] ?? .65;
  let dx = to.x - Math.sin(faces) * far - by.x, dz = to.z - Math.cos(faces) * far - by.z;
  const k = Math.min(1, SLAP.slide / (Math.hypot(dx, dz) || 1));
  // Like their own steps: along a wall or a table, never into it.
  const at = move(by, dx * k, dz * k, closed);
  dx = at.x - by.x; dz = at.z - by.z;
  return { x: dx, z: dz, turn: ease(wrap(Math.atan2(-(to.x - at.x), -(to.z - at.z)) - by.yaw), TWIST), turned };
}

export function createSlapping(clip: (who: Character, name: string) => SlapClip | undefined) {
  interface Playing { slap: SlapView; since: number; cut?: number; missed?: number }
  const playing = new Map<string, Playing>();
  const poses = new Map<Character, SlapPose>();
  return {
    /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
    update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): ReadonlyMap<Character, SlapPose> {
      poses.clear();
      if (!state.slaps && !playing.size) return poses;
      const live = new Set<string>();
      for (const slap of state.slaps ?? []) {
        const key = slap.tick + slap.by, it = playing.get(key);
        live.add(key);
        if (it) it.slap = slap; else playing.set(key, { slap, since: now - (state.tick - slap.tick) * TICK_MS });
      }
      for (const [key, it] of playing) {
        const { slap } = it, t = start + (now - it.since) / 1000, by = at(slap.by), to = at(slap.to);
        if (!live.has(key)) it.cut ??= now;
        if (slap.hit === false) it.missed ??= now;
        const left = (from: number | undefined) => from === undefined ? 1 : 1 - (now - from) / 1000 / BREAK, broken = left(it.cut);
        if (t >= end || broken <= 0 || !by || !to) { if (!live.has(key)) playing.delete(key); continue; }
        const weight = Math.max(0, Math.min(1, (t - start) / FADE_IN, (end - t) / FADE_OUT)) * broken, k = lean(t) * broken;
        const line = lineUp(slap, by, to, state.closed);
        const give = clip(slap.by, slapClip(slap.side, slap.to)), take = clip(slap.to, slapClip(slap.side));
        // Without both there is no slap to see.
        if (!give || !take) continue;
        poses.set(slap.by, { clip: give, t, weight, x: line.x * k, z: line.z * k, turn: line.turn * k });
        const met = Math.max(0, left(it.missed));
        poses.set(slap.to, { clip: take, t, weight: weight * met, x: 0, z: 0, turn: line.turned * k * met });
      }
      return poses;
    },
  };
}
