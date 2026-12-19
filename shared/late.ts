import { HZ } from './constants.ts';

/** How late a snapshot is being handled, in ms, measured against the best arrival this page has seen. A page that
 *  froze for a while (a phone that slept, a tab the browser paused) gets its queued snapshots all at once: their
 *  sounds and lines are old news and must not be played. */
export function lateness() {
  let best = Infinity, last = -1;
  return (tick: number, now = performance.now()) => {
    // A tick that goes back is a new count (a rematch, a server restart): start over.
    if (tick < last) best = Infinity;
    last = tick;
    const offset = now - tick * 1000 / HZ;
    best = Math.min(best, offset);
    return offset - best;
  };
}
