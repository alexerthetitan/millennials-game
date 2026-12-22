import { HZ } from './constants.ts';
import { roundNow } from './pause.ts';

/** How late a snapshot is being handled, in ms, measured against the best arrival this page has seen. A page that
 *  froze for a while (a phone that slept, a tab the browser paused) gets its queued snapshots all at once: their
 *  sounds and lines are old news and must not be played. The server's 50 ms interval drifts (about 1 ms a tick),
 *  so the best arrival creeps up by CREEP ms on every snapshot: a slow drift is forgiven, a sudden freeze is not. */
export const CREEP = 5;
/** On the round's clock: a pause makes nothing late (M-046). */
export function lateness() {
  let best = Infinity, last = -1;
  return (tick: number, now = roundNow()) => {
    // A tick that goes back is a new count (a rematch, a server restart): start over.
    if (tick < last) best = Infinity;
    last = tick;
    const offset = now - tick * 1000 / HZ;
    best = Math.min(best + CREEP, offset);
    return offset - best;
  };
}
