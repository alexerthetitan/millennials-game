// A moment on the server (shared/moment.ts): the bar, who taps, and when it is decided. The Room says what it means.
import { HZ, type Character } from '../shared/constants.ts';
import { MOMENT, type MomentKind, type MomentView } from '../shared/moment.ts';

export class Moment {
  bar: number = MOMENT.start;
  end?: MomentView['end'];
  private thrust?: number;
  /** Who has tapped, when last, and the taps they have left. */
  private readonly hands = new Map<Character, { left: number; at: number }>();
  /** `strength`: how hard he pulls: 1 as in MOMENT, less is easier. */
  readonly kind: Exclude<MomentKind, 'door'>;
  readonly since: number;
  readonly who?: Character;
  private readonly strength: number;
  constructor(kind: Exclude<MomentKind, 'door'>, since: number, who?: Character, strength = 1) { this.kind = kind; this.since = since; this.who = who; this.strength = strength; }

  tap(who: Character, now: number) {
    if (this.end) return;
    let hand = this.hands.get(who);
    if (!hand) this.hands.set(who, hand = { left: MOMENT.burst, at: now });
    hand.left = Math.min(MOMENT.burst, hand.left + (now - hand.at) * MOMENT.most / HZ);
    hand.at = now;
    if (hand.left < 1) return;
    hand.left--;
    const pulling = [...this.hands.values()].filter((h) => now - h.at <= MOMENT.idleTicks).length;
    this.bar = Math.min(1, this.bar + MOMENT.tap / pulling);
  }

  /** Every tick; true once: it has just been decided. */
  tick(now: number) {
    if (this.end) return false;
    const his = this.strength, t = now - this.since;
    if (this.bar < 1) {
      this.bar -= MOMENT.pull * his / HZ;
      if (t > 0 && t % MOMENT.thrustTicks === 0) { this.bar -= MOMENT.thrust * his; this.thrust = now; }
    }
    const won = this.bar >= 1;
    if (!won && this.bar > 0 && t < MOMENT.ticks) return false;
    this.bar = won ? 1 : Math.max(0, this.bar);
    this.end = { tick: now, won };
    return true;
  }
  over(now: number) { return !!this.end && now >= this.end.tick + (this.end.won ? MOMENT.afterTicks : MOMENT.lostTicks); }

  view(): MomentView {
    return { kind: this.kind, since: this.since, bar: Math.round(this.bar * 100) / 100, ...(this.who ? { who: this.who } : {}),
      ...(this.thrust !== undefined ? { thrust: this.thrust } : {}), ...(this.end ? { end: this.end } : {}) };
  }
}
