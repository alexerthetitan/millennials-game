// M-108: when Sebi comes, and by which door (what he then does: server/sebi.ts). Not by a clock: something he heard, a step the
// players made, or too much quiet. The tension meter (M-111) belongs in here: `stir()` brings him sooner, `rest` keeps him away.
import { HAUNT } from '../shared/constants.ts';
import { WAYS, type Way } from '../shared/haunt.ts';
import type { RoomId } from '../shared/level/apartment.ts';

export type Why = 'noise' | 'quest' | 'quiet';

export class Visits {
  /** Why the next sign begins. */
  why: Why = 'quiet';
  private soonest = 0;
  private due = Infinity;
  private rest = 0;
  private where?: RoomId;
  private last?: Way;
  private readonly random: () => number;
  private readonly solo: boolean;
  constructor(random: () => number, solo: boolean) { this.random = random; this.solo = solo; }

  span([min, max]: readonly [number, number]) { return Math.round(min + (max - min) * this.random()); }

  /** The door has shut behind him. */
  left(now: number) {
    this.soonest = now + this.span(this.solo ? HAUNT.leastSoloTicks : HAUNT.leastTicks);
    // The sign is part of the time he is away.
    this.due = now + this.span(this.solo ? HAUNT.awaySoloTicks : HAUNT.awayTicks) - HAUNT.signTicks[1];
    this.why = 'quiet';
    this.where = undefined;
  }

  /** He was after somebody until now. */
  chased(now: number) { this.rest = now + HAUNT.restTicks; }

  /** Something that brings him sooner; never right after he left, nor after a chase. */
  stir(why: Why, now: number, where?: RoomId) {
    const at = Math.max(now + this.span(HAUNT.stirTicks), this.least);
    if (at >= this.due) return;
    this.due = at;
    this.why = why;
    this.where = where;
  }

  /** M-180: the story wants him now. */
  now(at: number) { this.due = at; this.soonest = this.rest = 0; this.why = 'quest'; }

  /** The soonest a sign may begin, whatever happens. */
  private get least() { return Math.max(this.soonest, this.rest); }
  rested(now: number) { return now >= this.least; }
  ready(now: number) { return now >= this.due && this.rested(now); }

  /** One of the `open` doors: a way past the noise he heard, else another one than the last time. */
  way(open: readonly Way[]): Way {
    const past = open.filter((way) => this.where && WAYS[way].rooms.includes(this.where)), other = open.filter((way) => way !== this.last);
    const from = past.length ? past : other.length ? other : open;
    return this.last = from[Math.floor(this.random() * from.length)];
  }
}
