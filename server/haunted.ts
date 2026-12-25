// M-125: when Marică's PC comes on by itself, once a round, and behind whom the figure stands. It waits for somebody to sit down there;
// after `waitTicks` it comes without them, so that everybody has seen it. The picture is a pure function of `since` (shared/arcade/scare.ts).
import { HZ, type Character } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { SCARE } from '../shared/arcade/scare.ts';

/** Starting values. `sitTicks`: they have sat there this long. */
export const HAUNTED = { waitTicks: 45 * HZ, sitTicks: 2 * HZ, showTicks: Math.ceil(SCARE.end * HZ) } as const;
export interface HauntedView { since: number; victim: Character }
export interface Around {
  /** From 16 °C on, in the flat, scares not switched off. */
  ready: boolean;
  /** A chase, somebody held or in the red room, a film: not now, and this time does not count. */
  busy: boolean;
  /** Who sits at the PC. */
  sitter?: Character;
  living: readonly (Point & { character: Character })[];
}

/** Whoever is furthest from the friend nearest to them; the first of them when it is even. */
export function loneliest(living: Around['living']): Character | undefined {
  let best: Character | undefined, most = -1;
  for (const one of living) {
    const near = Math.min(...living.filter((it) => it !== one).map((it) => Math.hypot(it.x - one.x, it.z - one.z)));
    if (near > most) { most = near; best = one.character; }
  }
  return best;
}

export class Haunted {
  view?: HauntedView;
  /** It has been: the PC is broken. */
  over = false;
  private waited = 0;
  private sat = 0;

  tick(now: number, { ready, busy, sitter, living }: Around) {
    if (this.view) {
      if (now - this.view.since >= HAUNTED.showTicks) { this.view = undefined; this.over = true; }
      return;
    }
    if (this.over || !ready || busy || !living.length) { this.sat = 0; return; }
    this.waited++;
    const there = living.some((it) => it.character === sitter) ? sitter : undefined;
    this.sat = there ? this.sat + 1 : 0;
    const victim = this.sat >= HAUNTED.sitTicks ? there : this.waited >= HAUNTED.waitTicks ? there ?? loneliest(living) : undefined;
    if (victim) this.view = { since: now, victim };
  }
}
