// M-128: slow motion in the chases, as in Until Dawn: while a ring closes, the picture's time runs down to a quarter and never stops; at the
// press it is back at once. The same while somebody is asked to hold and does not. The ring itself, the server and everything outside the scene keep the real time. It is worked out from the
// snapshot alone, so every page shows the same picture. A part asks for it with `slow: true` (shared/chases.ts); how a scene uses it, and what
// it has to bring: docs/cards/M-128-slow-motion.md.
import { CHASE, CHASES, type ChaseView, type Part } from './chases.ts';
import { TICK_MS } from './constants.ts';
import { chaseOf, type MomentView } from './moment.ts';
import { lagBehind } from './pause.ts';

export const SLOW = {
  /** The picture's speed while the ring closes. */
  rate: .25,
  /** Ticks it takes to get there from the ring's first moment, and to be back once the press is known. */
  in: 6, out: 3,
} as const;
type Marks = NonNullable<ChaseView['marks']>;
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };

/** How slow it is at `tick`: 0 real time, 1 all of it. */
export const slowness = (marks: Marks, tick: number) => marks.reduce((most, { at, said, slow }) =>
  !slow ? most : Math.max(most, Math.min(smooth((tick - at + CHASE.lead) / SLOW.in), said === undefined ? 1 : 1 - smooth((tick - said) / SLOW.out))), 0);
/** Ticks the picture falls behind the clock from `from` to `to`. (Whole steps first, so that it only ever grows, and without a jump.) */
export function lostIn(marks: Marks, from: number, to: number) {
  let sum = 0, was = slowness(marks, from);
  for (let t = from; t < to;) { const next = Math.min(to, t + .5), is = slowness(marks, next); sum += (was + is) / 2 * (next - t); t = next; was = is; }
  return sum * (1 - SLOW.rate);
}

/** A stretch of a part that only runs (`slow: [from, till]`), as the ring that would make it just as slow. Nobody sees or presses it. */
export const stretch = (part: Part | undefined, at: number): Marks => part?.do === 'watch' && part.slow ? [{ at: at + part.slow[0] + CHASE.lead, said: at + part.slow[1], slow: true }] : [];
/** The same for the times they were asked to hold and did not. */
export const asked = (asks: ChaseView['asks']): Marks => (asks ?? []).map(({ from, to }) => ({ at: from + CHASE.lead, ...to === undefined ? {} : { said: to }, slow: true }));
/** Ticks a held part's picture is behind at `tick`, for what goes by the picture (its sounds, and the ring of a `whole` one). */
export const behind = (it: ChaseView, tick: number) => it.asks ? lostIn(asked(it.asks), it.at, tick) : 0;

/** The moment on the picture's time, for bodies, cameras and everything else that is drawn. Rings and rules take the real one. */
function warped(it: ChaseView, tick: number): { it: ChaseView; tick: number; lag: number; rate: number } | undefined {
  // (The last press of the part before is still on its way back to full speed.)
  const first = it.lost ?? 0, before = it.before ?? [], asks = asked(it.asks), marks = [...before, ...asks, ...it.marks ?? [], ...stretch(CHASES[it.id].parts[it.part], it.at)];
  if (!first && !marks.some((mark) => mark.slow)) return undefined;
  const lag = (t: number) => first + (t > it.at ? lostIn(marks, it.at, t) : -lostIn([...before, ...asks], t, it.at)), film = (t: number) => t - lag(t);
  const on = (list: Marks) => list.map((mark) => ({ ...mark, at: film(mark.at), from: film(mark.at - CHASE.lead), ...mark.said === undefined ? {} : { said: film(mark.said) } }));
  return { tick: film(tick), lag: lag(tick), rate: 1 - (1 - SLOW.rate) * slowness(marks, tick),
    it: { ...it, at: film(it.at), ...it.marks ? { marks: on(it.marks) } : {}, ...it.before ? { before: on(before) } : {}, ...it.began === undefined ? {} : { began: film(it.began) }, asks: undefined, ...it.end ? { end: { ...it.end, tick: film(it.end.tick) } } : {} } };
}
/** `tick`: the picture's, between two snapshots too (`flowing`). `state`: to draw by, the same one where nothing is slow. */
export function onFilm<T extends { tick: number; phase: string; moment?: MomentView | ChaseView }>(state: T, tick: number): { state: T; tick: number; rate: number; lag: number } {
  const chase = state.phase === 'playing' ? chaseOf(state.moment) : undefined, slow = chase && warped(chase, tick);
  if (!slow) return { state, tick, rate: 1, lag: 0 };
  return { state: { ...state, tick: slow.tick, moment: state.moment === chase ? slow.it : { ...state.moment, chase: slow.it } }, tick: slow.tick, rate: slow.rate, lag: slow.lag };
}
/** A page draws its world by the scene's time: its clock (roundNow) goes with it, so that cloth, hair, dust and lamps are slow too. Only while
 *  it draws: sounds, rings and how late the network is are all by the real one. */
export function drawSlow(lag: number, draw: () => void) {
  lagBehind(lag * TICK_MS);
  try { draw(); } finally { lagBehind(0); }
}
