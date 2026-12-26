// M-072: where the two of the walk by the ear are, and how they fit between the walls: for the screens (shared/players/earwalk.ts) and for
// the server, which turns him so that the ear is in his hand (server/grab.ts).
import { HZ, type Character } from '../constants.ts';
import type { Intent } from '../protocol.ts';
import { furniture, walls } from './apartment.ts';
import { blocked } from './motion.ts';

/** M-140, ticks: he steps and turns to where the ear is in his hand; he stands and pulls at it, on the whole TV page and else; the TV cuts to it as the hand is there (before that their body still slides); and he says his own after theirs, at the soonest then. */
export const GRAB = { reach: 12, stand: 2 * HZ, holds: Math.round(.9 * HZ), cut: 12, says: Math.round(.8 * HZ) } as const;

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

/** M-140: his arm to their ear as he walks: elbow, middle of the forearm, hand (metres to his right and behind him), and round each of them. */
const ARM = [[.29, .165], [.41, .15], [.53, .13]] as const, ROUND = .08, OFF = .3;
/** How far he has to keep off a wall or a cupboard with that arm, `share` of it up (metres). Between two walls: only as far as there is room. */
export function offWall(at: { x: number; z: number }, yaw: number, share: number, closed: string[]) {
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let x = 0, z = 0;
  const solid = (b: { x: number; z: number; w: number; d: number }) => {
    // From which side of it he comes: along that he goes back.
    const sx = at.x < b.x ? -1 : at.x > b.x + b.w ? 1 : 0, sz = at.z < b.z ? -1 : at.z > b.z + b.d ? 1 : 0;
    if (!sx && !sz) return;
    for (const [right, back] of ARM) {
      const px = at.x + (rx * right - rz * back) * share, pz = at.z + (rz * right + rx * back) * share;
      if (px <= b.x - ROUND || px >= b.x + b.w + ROUND || pz <= b.z - ROUND || pz >= b.z + b.d + ROUND) continue;
      const dx = !sx ? Infinity : sx < 0 ? px - b.x + ROUND : b.x + b.w + ROUND - px, dz = !sz ? Infinity : sz < 0 ? pz - b.z + ROUND : b.z + b.d + ROUND - pz;
      if (dx <= dz) x = Math.abs(dx) > Math.abs(x) ? sx * dx : x; else z = Math.abs(dz) > Math.abs(z) ? sz * dz : z;
    }
  };
  walls.forEach(solid);
  for (const f of furniture) if (!f.hidden && f.height > 1) solid(f.box);
  const far = Math.hypot(x, z), most = Math.min(1, OFF / (far || 1));
  for (let k = 1; far && k > 0; k -= .25) { const to = { x: x * most * k, z: z * most * k }; if (!blocked({ x: at.x + to.x, z: at.z + to.z }, closed)) return to; }
  return { x: 0, z: 0 };
}

/** Where their hips are drawn, with the pair at `at` turned to `yaw`. */
export function hips(who: Character, at: { x: number; z: number }, yaw: number, weight: number) {
  const [right, back] = HIPS[who];
  return { x: at.x + (Math.cos(yaw) * right + Math.sin(yaw) * back) * weight, z: at.z + (Math.cos(yaw) * back - Math.sin(yaw) * right) * weight };
}
