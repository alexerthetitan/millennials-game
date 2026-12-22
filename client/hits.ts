import type { SlapSide } from '../shared/players/slap/table.ts';

// M-055: the two moments of the horror act M-033 puts its blow on, one call each from client/play.ts.
/** Sebi has just got this player, from 16 °C on. */
export function onCaught() { /* M-033 B */ }
/** This player has just become a ghost. */
export function onGhost() { /* M-033 B */ }

/** M-058: a slap on this phone's picture: the head goes with it for a quarter of a second, the slapper's a little. The look itself
 *  (what USE aims at) does not move. */
export const NUDGE = { ms: 250, got: 2.8 * Math.PI / 180, gave: 1 * Math.PI / 180 } as const;
const STILL = { pitch: 0, yaw: 0, roll: 0 };
export function createNudge() {
  let since = -Infinity, got = false, side: SlapSide = 'face';
  return {
    hit(mine: boolean, from: SlapSide, now = performance.now()) { since = now; got = mine; side = from; },
    at(now: number) {
      const u = (now - since) / NUDGE.ms;
      if (!(u >= 0 && u < 1)) return STILL;
      // There in the first quarter, back in the rest.
      const k = u < .25 ? Math.sin(u * 2 * Math.PI) : Math.cos((u - .25) / .75 * Math.PI) * .5 + .5;
      if (!got) return { pitch: -NUDGE.gave * k, yaw: 0, roll: 0 };
      // A right hand: across the face the head goes to the right of whoever gets it; from behind it nods.
      return side === 'back' ? { pitch: -NUDGE.got * k, yaw: 0, roll: 0 } : { pitch: 0, yaw: -NUDGE.got * .7 * k, roll: -NUDGE.got * .7 * k };
    },
  };
}
