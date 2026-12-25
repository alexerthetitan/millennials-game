// One common place that remembers when the round's last scare or strange moment was (the audit, 2026-12-25: act 3 is crowded). Lives in the
// room, new every round. Who wants to show something asks `free` first and calls `note` when it was seen; `by` says whose it was.
import { HZ } from '../shared/constants.ts';

/** Ticks between two moments: at least a minute. */
export const APART = 60 * HZ;

export class Moments {
  private last = -Infinity;
  by?: string;
  note(now: number, by: string) { if (now >= this.last) { this.last = now; this.by = by; } }
  /** Nothing for `apart` ticks. */
  free(now: number, apart = APART) { return now - this.last >= apart; }
}
