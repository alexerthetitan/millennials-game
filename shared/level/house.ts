// M-112: the house's own events, as far as every page and the server agree on them. Each comes once a round, at its own moment of the
// story (server/house.ts), and everybody sees the same one. The first is the eyes: two dull lights low in a dark room, as of something
// that sits there. They blink, and each time they open again they are higher, until they look down on you. Come near, and nothing is there.
import { HZ } from '../constants.ts';
import { SHADE_SPOTS, type ShadeSpot } from './shades.ts';

/** Seconds, metres. All of them are starting values. */
export const EYES = {
  /** Eyes at these heights, one after the other; `blinks`: when they shut on their way to the next one. */
  heights: [.42, 1.15, 1.96], blinks: [3.2, 6.4],
  /** Shutting, staying shut, opening. */
  shut: .09, dark: .55, open: .16,
  /** They go when somebody is this near (before the torch reaches the room behind them), or after so long, then never before they stand. */
  near: 4.2, stay: 15,
  /** Nobody has to see them at once: a player this near and this far sees them at all. */
  from: 4.7, far: 10,
  /** This far off the middle of the picture (radians) of whoever they come for: there as they turn, never popping up before their eyes. */
  aside: .3, edge: 1.3,
} as const;

export interface EyesView { spot: string; since: number; /** They have gone out, at this tick. */ out?: number }
export interface HouseView { eyes?: EyesView }

/** Where they are: in the living room's doorway at the end of the long hall, the one place that stays black in the torch (the kitchen does
 *  not: there they hang before a lit wall). One of the silhouette's free places. */
export const EYE_SPOTS: readonly ShadeSpot[] = SHADE_SPOTS.filter((s) => s.id === 'living-door');

/** How high they are and how far open (0 to 1), `t` seconds after they came; `gone`: seconds since they went out. */
export function eyesAt(t: number, gone?: number): { height: number; open: number } {
  const { heights, blinks, shut, dark, open } = EYES;
  if (gone !== undefined && gone >= 0) return { height: heights[blinks.filter((b) => t - gone >= b + shut).length], open: Math.max(0, 1 - gone / shut) };
  let height = 0, lid = Math.min(1, Math.max(0, t) / .5);
  blinks.forEach((b, i) => {
    if (t < b) return;
    if (t >= b + shut) height = i + 1;
    if (t < b + shut) lid = 1 - (t - b) / shut;
    else if (t < b + shut + dark) lid = 0;
    else lid = Math.min(1, (t - b - shut - dark) / open);
  });
  return { height: heights[height], open: lid };
}
/** Ticks until they stand. */
export const RISEN = Math.round((EYES.blinks[EYES.blinks.length - 1] + EYES.shut + EYES.dark + EYES.open) * HZ);
