// M-115a: the moment under his hammer: whoever comes for the thermostat chooses, a hand on it or a push at him (shared/chases.ts, `hammer`).
// The chase's own rules run it; the Room says what a blow and a won push mean.
import type { Character } from '../shared/constants.ts';
import { CHASE, DANGER, type ChaseAct } from '../shared/chases.ts';
import type { MomentView } from '../shared/moment.ts';
import { Chase } from './chase.ts';

/** Ticks before a choice counts. */
const SETTLES = 8;

export class Hammer {
  readonly kind = 'hammer';
  readonly who: Character;
  private readonly since: number;
  private readonly chase: Chase;
  private readonly eased: number;
  private chose?: 0 | 1;
  /** Decided: he is on his way down, or the hammer is. */
  end?: MomentView['end'];
  /** How it was lost. */
  private how?: MomentView['how'];
  private done = false;
  /** `kept`: how often he has kept it from them already: a press may be a little further off each time, and comes at another moment. */
  constructor(now: number, who: Character, kept = 0) {
    this.who = who; this.since = now; this.eased = Math.min(kept, CHASE.eased);
    this.chase = new Chase('hammer', who, now, { nth: kept, danger: { ...DANGER.hammer, window: DANGER.hammer.window + this.eased } });
  }

  /** (Everybody's taps are for the moments with a bar.) */
  tap() {}
  act(what: ChaseAct, now: number) {
    // The second tap of a double TAKE chooses nothing.
    if (now - this.since < SETTLES || this.chase.view().picked !== undefined && this.chase.view().part === 'choose') return;
    this.chase.act(what, now);
    this.chose = this.chase.view().picked ?? this.chose;
  }

  /** Every tick; true once: it has just been decided. */
  tick(now: number) {
    if (this.done) return false;
    this.done = this.chase.tick(now, true);
    const { part } = this.chase.view();
    if (this.end || part !== 'fall' && part !== 'hand') return false;
    this.end = { tick: now, won: part === 'fall' };
    if (!this.end.won) this.how = this.chose === undefined ? 'late' : this.chose ? 'take' : 'missed';
    return true;
  }
  over() { return this.done; }

  view(): MomentView {
    const { picked, ...chase } = this.chase.view();
    // Nothing chosen is not a hand on it: they stand there.
    return { kind: this.kind, since: this.since, who: this.who, bar: 0, chase: { ...chase, ...(picked !== undefined && this.chose !== undefined ? { picked } : {}), ...(this.eased ? { eased: this.eased } : {}) },
      ...(this.how ? { how: this.how } : {}), ...(this.end ? { end: this.end } : {}) };
  }
}
