// M-076: the opening scene's one timetable, for the server (when it is over), the TV (what it shows) and the phones (when Sebi's
// message comes). The whole scene is 30.5 s with all four; every shot is a whole number of the song's beats, so the shots of
// whoever does not play can be left out and the cuts stay on the beat.
import type { Character } from './constants.ts';

/** The song: 91 beats a minute, the first one here. */
export const BEAT = 60 / 91, LEAD = .08;
const SOFA: readonly Character[] = ['klax', 'alex'], TABLE: readonly Character[] = ['rada'], CHAIR: readonly Character[] = ['marica'];
/** In order: how many beats, and who is in it (one of them is enough; none: always there). */
const SHOTS = [
  { id: 'sofa', beats: 5, who: SOFA }, { id: 'coffee', beats: 4, who: TABLE }, { id: 'screen', beats: 4, who: CHAIR },
  { id: 'dial', beats: 5 }, { id: 'zero', beats: 3 },
  { id: 'sofaCold', beats: 2, who: SOFA }, { id: 'coffeeCold', beats: 2, who: TABLE }, { id: 'screenCold', beats: 2, who: CHAIR },
  { id: 'buzz', beats: 2 }, { id: 'message', beats: 3 },
  { id: 'sofaHears', beats: 2, who: SOFA }, { id: 'coffeeHears', beats: 2, who: TABLE }, { id: 'smile', beats: 6 },
] as const satisfies readonly { id: string; beats: number; who?: readonly Character[] }[];
export type OpeningShot = typeof SHOTS[number]['id'];
/** The logo after the last shot, seconds. */
const LOGO = 30.5 - LEAD - 42 * BEAT;
/** The message's two parts: when they start in the whole scene, and where they are in phone_message.m4a. */
export const MESSAGE = [{ at: 19.35, from: 0, to: 2.75 }, { at: 24.15, from: 4.8, to: 6.65 }] as const;

export interface Cut {
  id: OpeningShot;
  /** Seconds: from and to in this evening's scene; `whole`: where the shot starts in the whole one. */
  from: number; to: number; whole: number;
}
export interface OpeningPlan {
  cuts: Cut[];
  /** The cold hits here; the logo comes here; it is over here. */
  cold: number; logo: number; seconds: number;
  /** When each part of the message starts. */
  lines: [number, number];
}

export function openingPlan(cast: readonly Character[]): OpeningPlan {
  const cuts: Cut[] = [];
  let whole = 0, now = 0, cold = 0;
  const heard = [...SOFA, ...TABLE].some((who) => cast.includes(who));
  for (const shot of SHOTS) {
    const first = !cuts.length, start = whole ? LEAD + whole * BEAT : 0;
    whole += shot.beats;
    if (shot.id === 'sofaCold') cold = LEAD + now * BEAT;
    if ('who' in shot && !shot.who.some((who) => cast.includes(who))) continue;
    // Nobody to cut to while he talks: his second line would come over the first, so he stays longer.
    const beats = shot.id === 'message' && !heard ? shot.beats + 2 : shot.beats;
    // The first one shown also has the moment before the first beat.
    cuts.push({ id: shot.id, from: first ? 0 : LEAD + now * BEAT, to: LEAD + (now += beats) * BEAT, whole: first && start ? start - LEAD : start });
  }
  const logo = LEAD + now * BEAT;
  const line = (id: OpeningShot, at: number) => { const cut = cuts.find((it) => it.id === id)!; return cut.from + at - cut.whole; };
  return { cuts, cold, logo, seconds: logo + LOGO, lines: [line('message', MESSAGE[0].at), line('smile', MESSAGE[1].at)] };
}
/** The shot at `t` (the last one stays under the logo) and what time it is in the whole scene. */
export function openingAt(plan: OpeningPlan, t: number) {
  const cut = plan.cuts.findLast(({ from }) => from <= t) ?? plan.cuts[0];
  return { cut, whole: cut.whole + Math.min(t, plan.logo) - cut.from };
}
/** The server waits this much longer than the scene for the TV to say that it is over. */
export const OPENING_SPARE_MS = 5000;
/** M-159: a TV that is still loading the scene when everybody is READY gets this long to begin it, ms. */
export const OPENING_WAIT_MS = 30_000;
/** M-114: there is no TV page at all for this long: the players' pages begin without one. */
export const OPENING_ALONE_MS = 4000;
