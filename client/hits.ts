import type { SlapSide } from '../shared/players/slap/table.ts';

// M-055: the two moments of the horror act M-033 puts its blow on, one call each from client/play.ts.
/** Sebi has just got this player, from 16 °C on. */
export function onCaught() { /* M-033 B */ }
/** This player has just become a ghost. */
export function onGhost() { /* M-033 B */ }

const DEG = Math.PI / 180;
/** M-058, M-061: a slap on this phone's picture, in degrees and ms. The look itself (what USE aims at) does not move, nor the HUD.
 *  `gave`: whoever slaps a friend nods a little. `got`: from a friend, `caught`: from Sebi: the horizon tilts away from the hand and
 *  the look drops, there in `up`, held for `hold`, back in `back`, `past` of it to the other side on the way. */
export const TILT = {
  gave: { ms: 250, pitch: 1 },
  got: { roll: 10, pitch: 4, up: 70, hold: 0, back: 350, past: 0 },
  caught: { roll: 18, pitch: 12, up: 70, hold: 80, back: 500, past: 3 / 18 },
  /** With the calm setting: 3 degrees in all from a friend, and never past level. */
  calm: { got: { roll: 2.6, pitch: 1.5 }, caught: { roll: 4, pitch: 3 } },
} as const;
type Blow = { roll: number; pitch: number; up: number; hold: number; back: number; past: number };
const STILL = { pitch: 0, roll: 0 };
const swing = (u: number) => .5 - .5 * Math.cos(Math.PI * u);
/** 0 to 1 and back to exactly 0. */
function curve({ up, hold, back, past }: Blow, ms: number) {
  if (!(ms > 0) || ms >= up + hold + back) return 0;
  if (ms < up) return Math.sin(ms / up * Math.PI / 2);
  if (ms < up + hold) return 1;
  const u = (ms - up - hold) / back;
  if (!past) return 1 - swing(u);
  return u < .6 ? 1 - (1 + past) * swing(u / .6) : -past * (1 - swing((u - .6) / .4));
}
export function createTilt() {
  let since = -Infinity, blow: Blow | undefined, side = 1;
  return {
    gave(calm: boolean, now = performance.now()) { if (!calm) { since = now; blow = undefined; } },
    /** From behind a right hand comes from the right: the head goes left. Across the face it comes from their left. */
    got(from: SlapSide, calm: boolean, now = performance.now()) { since = now; side = from === 'back' ? 1 : -1; blow = { ...TILT.got, ...calm ? TILT.calm.got : {} }; },
    caught(calm: boolean, now = performance.now()) { since = now; side = 1; blow = { ...TILT.caught, ...calm ? { ...TILT.calm.caught, past: 0 } : {} }; },
    /** Radians on top of the look: `roll` over to the left, `pitch` up. */
    at(now: number) {
      const ms = now - since;
      if (blow) {
        const k = curve(blow, ms);
        return k ? { pitch: -blow.pitch * DEG * k, roll: side * blow.roll * DEG * k } : STILL;
      }
      const u = ms / TILT.gave.ms;
      if (!(u >= 0 && u < 1)) return STILL;
      // There in the first quarter, back in the rest.
      return { pitch: -TILT.gave.pitch * DEG * (u < .25 ? Math.sin(u * 2 * Math.PI) : 1 - swing((u - .25) / .75)), roll: 0 };
    },
  };
}
