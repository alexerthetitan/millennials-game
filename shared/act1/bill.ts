// M-130: the bill's chase, tick by tick: when they have the blanket up from the floor, when it leaves their hands and how it lies, and where they
// sit. For the bodies (shared/players/billing.ts), the cloth itself (props.ts), and who walks where (server/act1.ts).
import type { Mood } from '../characters/face.ts';
import type { Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Lie } from './blanket.ts';

type At = Pick<ChaseView, 'part' | 'marks' | 'at'>;
/** Ticks into `cover`: they bend for the pile; their hands are at it; they turn to the radiator with it; they are up. */
export const STOOPS = 4, TAKES = 20, TURNS = 32, UPRIGHT = 38;
/** Ticks after the first mark at which it leaves their hands (a press at its last moment looks the same), and it is in the air. */
export const LETS_GO = 4, FLIGHT = 9;
/** Ticks after the second at which their hands are on it. */
export const PATS = 4;
const soft = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
/** The folded blanket in their arms, `s` ticks into `cover`: how far they have it (0 on the floor, 1 before the belly), and how far their hands have come from its two short sides to under it. */
export const lifted = (s: number) => ({ up: soft((s - TAKES) / (UPRIGHT - TAKES)), under: soft((s - TAKES - 5) / 9) });
/** Metres: before them on the floor and once carried; the height of its underside then, for somebody 1.76 m tall. */
export const CARRIED = { floor: .55, out: .31, high: .98 };
/** Ticks into `sniffs`: he turns away; they jump up from the hot radiator, or shrug. Something went wrong before: he looks at it, and then at
 *  them, for so many ticks longer. */
const LEAVES = 32, JUMPS = 37;
export const STARES = 10;
/** Ticks after he turns away at which whoever sat on it jumps up: he is out of the room by then (tests/m130-act1.test.ts). And how long all of that takes. */
export const CRIES = 56, SITS_ON = LEAVES + STARES + CRIES + 34;
export const leaves = ({ closer }: Pick<ChaseView, 'closer'>) => LEAVES + (closer ? STARES : 0);
export const jumps = (it: Pick<ChaseView, 'closer' | 'stand'>) => it.stand?.chose === 'sit' ? leaves(it) + CRIES : JUMPS + (it.closer ? STARES : 0);
/** Metres before the radiator's front: their feet, and where the film of sitting down has its middle (so far that their back stays before the sill's edge, .13); and how far off they throw it over at most. */
export const SEAT = { feet: .38, hips: .17, throws: .62 };
/** So much further from it for whoever is broader behind than Alex. */
export const BROADER: Partial<Record<Character, number>> = { rada: .045, marica: .06, klax: .06 };
export const seatAt = (hot: Lie, off: number) => ({ x: hot.x + Math.sin(hot.yaw) * off, z: hot.z + Math.cos(hot.yaw) * off });

/** Ticks since it left their hands, negative before that. */
export const released = (it: At, tick: number) => it.part === 'cover' && it.marks?.[0] ? tick - it.marks[0].at - LETS_GO : -1;
/** How crooked it hangs, 0 to 1: never quite straight from a throw, worse after a miss, and right once it has been patted. */
export function crooked(it: At, tick: number) {
  const [first, second] = it.marks ?? [], ease = (from: number, long: number) => { const u = Math.max(0, Math.min(1, (tick - from) / long)); return u * u * (3 - 2 * u); };
  let lop = .4;
  if (first?.hit === false) lop += .35 * ease(Math.max(first.said ?? first.at, first.at + LETS_GO + FLIGHT), 8);
  if (second?.hit) lop *= 1 - ease(Math.max(second.said ?? second.at, second.at + PATS), 8);
  if (second?.hit === false) lop += .3 * ease(Math.max(second.said ?? second.at, second.at + PATS), 7);
  return Math.min(1, lop);
}

/** Ticks they cry out. */
export const HOWLS = 24;
/** How red the face is of whoever sits on it, 0 to 1: slowly, and all of it just before they jump up. */
export function reddens(it: At & Pick<ChaseView, 'stand' | 'closer'>, tick: number) {
  const t = tick - it.at;
  return it.part === 'sit' ? .35 * soft((t - 12) / 90) : it.part === 'sniffs' ? .35 + .65 * soft(t / (jumps(it) - 8)) : 0;
}

/** Their face, where this chase has one of its own. */
export function faceIn(it: At & Pick<ChaseView, 'stand' | 'closer'>, tick: number): { mood: Mood; strength?: number; flush?: number } | undefined {
  const t = tick - it.at, sits = it.stand?.chose === 'sit';
  switch (it.part) {
    case 'comes': return t < 16 ? undefined : { mood: 'surprised' };
    case 'pick': case 'cover': return { mood: 'worried' };
    // Hotter and hotter.
    case 'sit': return { ...t < 28 ? { mood: 'worried', strength: .9 } : { mood: 'winces', strength: .3 + .35 * soft((t - 28) / 60) }, flush: reddens(it, tick) };
    // Sat it out: the teeth together as long as he might hear it.
    case 'sniffs': return sits ? { ...t < jumps(it) ? t < leaves(it) ? { mood: 'winces', strength: .65 } : { mood: 'bears', strength: .75 + .4 * soft((t - leaves(it)) / CRIES) + .1 * Math.sin(t * 1.1) } : t < jumps(it) + HOWLS ? { mood: 'pain', strength: 1.35 } : { mood: 'worried', strength: 1.2 }, flush: reddens(it, tick) } : t < jumps(it) ? { mood: 'worried', strength: .8 } : { mood: 'amused' };
    case 'caught': return { mood: 'scared', ...sits ? { flush: .5 } : {} };
  }
}
