// M-125: when Marică's PC comes on by itself, once a round, and behind whom the figure stands. It waits for somebody to sit down there;
// after `waitTicks`, or as soon as the way to the thermostat is open, it comes without them. Always before the thermostat is torn away,
// never after it. The picture is a pure function of `since` (shared/arcade/scare.ts).
import { HZ, type Character } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { SCARE } from '../shared/arcade/scare.ts';
import type { HauntedView } from '../shared/protocol.ts';

/** Starting values. `apartTicks`: after anything else that happened to them; shorter than the others' minute, or most rounds of four
 *  would miss it. `breathTicks`: after a chase. `sitTicks`: they have sat there this long. */
export const HAUNTED = { apartTicks: 45 * HZ, breathTicks: 15 * HZ, waitTicks: 20 * HZ, sitTicks: 2 * HZ, showTicks: Math.ceil(SCARE.end * HZ) } as const;
export interface Around {
  /** From 16 °C on, in the flat, scares not switched off. */
  ready: boolean;
  /** Somebody held or with their hands full, a film, a vote: not now, and this time does not count. */
  busy: boolean;
  /** Long enough after anything else that happened to them (server/moments.ts); left out: yes. */
  apart?: boolean;
  /** He is after one of them, now. */
  hunted?: boolean;
  /** The thermostat is within reach: no more waiting. */
  soon?: boolean;
  /** It has been torn away: from here on it is the ending's. */
  ending?: boolean;
  /** Who sits at the PC. */
  sitter?: Character;
  /** Who is in the flat: not in the red room. */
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
  /** Not right after a chase. */
  private breath = -Infinity;
  private waited = 0;
  private sat = 0;

  /** Somebody has warmed the little flat to 16°. True: now their glass goes and they see the fingers. */
  won(ready: boolean) {
    if (ready || this.cracked || this.over || this.view) return false;
    return this.cracked = true;
  }

  /** On from a death (M-123): what has broken stays broken. `flat`: from 16 °C again, so what never came still may. */
  again(flat: boolean) {
    const next = new Haunted(), been = !!this.view || this.over && !this.missed;
    next.cracked = this.cracked;
    next.over = been || !flat;
    next.missed = !been && !flat;
    return next;
  }

  tick(now: number, { ready, busy, apart = true, hunted, soon, ending, sitter, living }: Around) {
    if (this.view) {
      // Broken from the crack on: a page whose picture ends a moment before the word of it never shows a whole monitor.
      if (now - this.view.since >= SCARE.crack * HZ) this.over = true;
      if (now - this.view.since >= HAUNTED.showTicks) this.view = undefined;
      return;
    }
    if (hunted) this.breath = now + HAUNTED.breathTicks;
    if (ending && !this.over) this.over = this.missed = true;
    if (this.over || !ready || busy || !living.length) { this.sat = 0; return; }
    this.waited++;
    const there = living.some((it) => it.character === sitter) ? sitter : undefined;
    this.sat = there ? this.sat + 1 : 0;
    if (!apart || now < this.breath) return;
    const victim = this.sat >= HAUNTED.sitTicks ? there : soon || this.waited >= HAUNTED.waitTicks ? there ?? loneliest(living) : undefined;
    if (victim) this.view = { since: now, victim, ...(this.cracked ? { cracked: true } : {}) };
  }
}
