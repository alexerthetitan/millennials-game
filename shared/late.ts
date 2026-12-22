import { HZ } from './constants.ts';
import { roundNow } from './pause.ts';

/** How late a snapshot is being handled, in ms, measured against the best arrival this page has seen. A page that
 *  froze for a while (a phone that slept, a tab the browser paused) gets its queued snapshots all at once: their
 *  sounds and lines are old news and must not be played. The server's 50 ms interval drifts (about 1 ms a tick),
 *  so the best arrival creeps up by CREEP ms on every snapshot: a slow drift is forgiven, a sudden freeze is not. */
export const CREEP = 5;
/** Snapshots that keep coming, all equally late, for this long are on time again (ms): the page missed the start of a
 *  pause (its phone was away), so its clock ran on while the server's stood still (M-046). A gap this long starts over. */
const STEADY = 2000, GAP = 500;
/** On the round's clock: a pause makes nothing late (M-046). */
export function lateness() {
  let best = Infinity, last = -1, from = 0, seen = -Infinity;
  let recent: { now: number; offset: number }[] = [];
  return (tick: number, now = roundNow()) => {
    // A tick that goes back is a new count (a rematch, a server restart): start over.
    if (tick < last) { best = Infinity; recent = []; }
    last = tick;
    const offset = now - tick * 1000 / HZ;
    best = Math.min(best + CREEP, offset);
    if (!recent.length || now - seen > GAP) { recent = []; from = now; }
    seen = now;
    recent.push({ now, offset });
    while (now - recent[0].now > STEADY) recent.shift();
    // Never the queue itself: it comes all at once, and what follows it is on time.
    if (now - from >= STEADY) best = Math.max(best, Math.min(...recent.map((r) => r.offset)));
    return offset - best;
  };
}
