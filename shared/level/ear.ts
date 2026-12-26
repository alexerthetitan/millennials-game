// M-072: where the two of the walk by the ear are, and how they fit between the walls: for the screens (shared/players/earwalk.ts) and for
// the server, which turns him so that the ear is in his hand (server/grab.ts).
import { HZ, type Character } from '../constants.ts';
import type { Intent } from '../protocol.ts';
import { blocked } from './motion.ts';

/** M-140, ticks: he steps and turns to where the ear is in his hand; he stands and pulls at it, on the whole TV page and else; so much of the
 *  way out is still seen; the TV cuts to it a little before the hand is there; and he says his own after theirs, at the soonest then. */
export const GRAB = { reach: 10, stand: Math.round(1.7 * HZ), holds: Math.round(.9 * HZ), leaves: Math.round(.4 * HZ), cut: 7, says: Math.round(.8 * HZ) } as const;

/** Where their hips are in the clips: metres to his right and behind him. */
const HIPS: Record<Character, readonly [right: number, back: number]> = { klax: [.72, .6], alex: [.72, .67], rada: [.72, .68], marica: [.71, .74] };
/** In a narrow place he goes through at an angle, right shoulder back (radians), so they come behind him with the ear still in his hand,
 *  and over to the left (metres); only where neither is enough is the ear let go. What each costs against a freer place: */
export const TWIST = [0, .26, .52, .79], ASIDE = [0, .1, .2], TWISTED = .12, WENT = .2;
/** Looked at this far ahead too (metres). */
const AHEAD = [.2, .4];

export type Space = { share: number; aside: number; twist: number };
export const worth = (it: Space) => it.share - it.twist * TWISTED - it.aside * WENT;

/** The way they fit best with him at `sebi`, now and a little ahead: turned, aside, and how much of the way from their own place to his
 *  hand is free floor (0 to 1). Their own place always is free: they follow his footsteps. */
export function room(who: Character, sebi: Intent, you: { x: number; z: number }, yaw: number, closed: string[]): Space {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const free = (aside: number, twist: number, ahead: number) => {
    const at = { x: sebi.x - rx * aside + fx * ahead, z: sebi.z - rz * aside + fz * ahead };
    if (blocked(at, closed)) return -1;
    const to = hips(who, at, yaw - twist, 1), start = { x: you.x + fx * ahead, z: you.z + fz * ahead };
    let share = 0;
    for (let i = 1; i <= 10; i++) {
      const k = i / 10;
      if (blocked({ x: start.x + (to.x - start.x) * k, z: start.z + (to.z - start.z) * k }, closed)) break;
      share = k;
    }
    return share;
  };
  let best: Space = { share: 0, aside: 0, twist: 0 };
  for (const twist of TWIST) for (const aside of ASIDE) {
    if (worth({ share: 1, aside, twist }) <= worth(best)) continue;
    let share = Math.max(0, free(aside, twist, 0));
    for (const ahead of AHEAD) {
      const soon = share > 0 ? free(aside, twist, ahead) : 0;
      // A wall ahead of himself: he turns before it.
      if (soon < 0) break;
      share = Math.min(share, soon);
    }
    const it = { share, aside, twist };
    if (share > 0 && worth(it) > worth(best) + .001) best = it;
  }
  return best;
}

/** Where their hips are drawn, with the pair at `at` turned to `yaw`. */
export function hips(who: Character, at: { x: number; z: number }, yaw: number, weight: number) {
  const [right, back] = HIPS[who];
  return { x: at.x + (Math.cos(yaw) * right + Math.sin(yaw) * back) * weight, z: at.z + (Math.cos(yaw) * back - Math.sin(yaw) * right) * weight };
}
