// M-125: when Marică's PC comes on by itself, once a round, and behind whom the figure stands. It waits for somebody to sit down there;
// after `waitTicks`, or as soon as the way to the thermostat is open, it comes without them. Always before the thermostat is torn away, never after it. The picture is a pure function of `since` (shared/arcade/scare.ts).
import { HZ, type Character } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { SCARE } from '../shared/arcade/scare.ts';
import type { HauntedView } from '../shared/protocol.ts';

/** Starting values. `apartTicks`: so long after anything else that happened to them (Scares.lastMoment), the flip too. `sitTicks`: they
 *  have sat there this long. */
export const HAUNTED = { apartTicks: 60 * HZ, waitTicks: 20 * HZ, sitTicks: 2 * HZ, showTicks: Math.ceil(SCARE.end * HZ) } as const;
export interface Around {
  /** From 16 °C on, in the flat, scares not switched off. */
  ready: boolean;
  /** A chase, somebody held or in the red room, a film: not now, and this time does not count. */
  busy: boolean;
  /** When anything else last happened to them. */
  last?: number;
  /** The thermostat is within reach: no more waiting. */
  soon?: boolean;
  /** It has been torn away: from here on it is the ending's. */
  ending?: boolean;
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
  /** It has been: the PC is broken. Or it will not come any more. */
  over = false;
  /** The thermostat was torn away first: it never came, and the PC is whole. */
  missed = false;
  /** The little game was won before 16 °C: the glass has gone once, nobody plays on it any more. The scare still comes, on the same screen. */
  cracked = false;
  private waited = 0;
  private sat = 0;

  /** Somebody has warmed the little flat to 16°. True: now their glass goes and they see the fingers. */
  won(ready: boolean) {
    if (ready || this.cracked || this.over || this.view) return false;
    return this.cracked = true;
  }

  tick(now: number, { ready, busy, last = -Infinity, soon, ending, sitter, living }: Around) {
    if (this.view) {
      if (now - this.view.since >= HAUNTED.showTicks) { this.view = undefined; this.over = true; }
      return;
    }
    if (ending && !this.over) this.over = this.missed = true;
    if (this.over || !ready || busy || !living.length) { this.sat = 0; return; }
    this.waited++;
    const there = living.some((it) => it.character === sitter) ? sitter : undefined;
    this.sat = there ? this.sat + 1 : 0;
    if (now - last < HAUNTED.apartTicks) return;
    const victim = this.sat >= HAUNTED.sitTicks ? there : soon || this.waited >= HAUNTED.waitTicks ? there ?? loneliest(living) : undefined;
    if (victim) this.view = { since: now, victim, ...(this.cracked ? { cracked: true } : {}) };
  }
}
