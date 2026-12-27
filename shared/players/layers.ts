// M-130: filmed clips laid over each other on a body during a chase (bathing.ts, slippers.ts).
import type { ChaseView } from '../chases.ts';
import { HZ } from '../constants.ts';
import type { Point } from '../level/apartment.ts';
import type { Intent } from '../protocol.ts';
import type { SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

export const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** One clip for a body: where in the world it stands and looks (without: where the server has it), how much of it. */
export interface Act { clip?: SlapClip; t: number; weight: number; on?: Point & { yaw: number }; work?: SlapPose['work']; mouth?: SlapPose['mouth']; /** Chest, arms and head only: the legs walk. */ top?: true }
const upper = new WeakMap<SlapClip, SlapClip>();
function halved(clip: SlapClip) {
  let half = upper.get(clip);
  if (!half) upper.set(clip, half = clip.filter(({ bone }) => !/^Hips$|Leg$|Foot$|Toes$/.test(bone)));
  return half;
}
/** Several on top of each other, the last one uppermost. */
export function pose(acts: Act[], body: Intent): SlapPose | undefined {
  let out: SlapPose | undefined, x = 0, z = 0, turn = 0;
  for (const act of acts) if (act.weight > .001) {
    x = mix(x, act.on ? act.on.x - body.x : 0, act.weight); z = mix(z, act.on ? act.on.z - body.z : 0, act.weight);
    turn += wrap((act.on ? wrap(act.on.yaw - body.yaw) : 0) - turn) * act.weight;
  }
  for (const act of [...acts].reverse()) if (act.clip && act.weight > .001) out = { clip: act.top ? halved(act.clip) : act.clip, t: act.t, weight: act.weight, x, z, turn, ...(act.top ? {} : { whole: true as const }), ...(act.work ? { work: act.work } : {}), ...(act.mouth ?? out?.mouth ? { mouth: act.mouth ?? out?.mouth } : {}), ...(out ? { over: out } : {}) };
  // Only moved, no film over them: any clip, at nothing.
  const none = !out && Math.hypot(x, z) + Math.abs(turn) > .001 && acts.find((act) => act.clip);
  return none ? { clip: none.clip!, t: none.t, weight: 0, x, z, turn } : out;
}

/** The one whose handwork is done: the lowest that is there at all. */
export const leads = (acts: Act[]) => acts.find((act) => act.clip && act.weight > .001);
/** `acts` with the handwork of `from` going over into that of `to` (`left`: how much of `from` still is): else it would change at once as the lowest of them goes. */
export function handed(acts: Act[], from: Act | undefined, to: Act | undefined, left: number): Act[] {
  const low = leads(acts), a = from?.work, b = to?.work;
  if (!low || !a && !b) return acts;
  // (What is worked out for the whole of the lowest one, which itself may be there only in part.)
  const was = left * (from?.weight ?? 0) / Math.max(.05, low.weight), is = (1 - left) * (to?.weight ?? 0) / Math.max(.05, low.weight);
  const hand = (side: 'Left' | 'Right') => {
    const x = a?.hands[side], y = b?.hands[side];
    if (!x && !y) return undefined;
    return { ...(y ?? x)!, share: 1, shift: [0, 1, 2].map((i) => (x?.shift?.[i] ?? 0) * Math.min(1, x?.share ?? 0) * was + (y?.shift?.[i] ?? 0) * Math.min(1, y?.share ?? 0) * is) as [number, number, number] };
  };
  const Left = hand('Left'), Right = hand('Right'), look = b?.look ?? a?.look;
  const work: NonNullable<Act['work']> = { ...(b ?? a)!, upright: (a?.upright ?? 0) * was + (b?.upright ?? 0) * is, hands: { ...(Left && { Left }), ...(Right && { Right }) }, ...(look && { look: { at: look.at, share: (a?.look?.share ?? 0) * was + (b?.look?.share ?? 0) * is } }) };
  return acts.map((act) => act === low ? { ...act, work } : act);
}

/** Seconds since each press that went wrong. */
export const missed = (it: ChaseView, t: number) => (it.marks ?? []).flatMap((mark) => { const s = t - ((mark.said ?? mark.at) - it.at) / HZ; return mark.hit === false && s >= 0 ? [s] : []; });
/** In within `into` seconds, out again over `out` from `until` on. */
export const swell = (s: number, into: number, until: number, out: number) => smooth(s / into) * (1 - smooth((s - until) / out));
