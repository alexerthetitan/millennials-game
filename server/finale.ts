// M-115a: what the ending keeps between ticks. The Room (room.ts) moves the thermostat, Sebi (sebi.ts) goes after it.
import type { Character } from '../shared/constants.ts';
import { FINALE, type FinaleView, type Flight } from '../shared/finale.ts';

export class Finale {
  phase: FinaleView['phase'] = 'rush';
  since: number;
  air?: Flight;
  next?: number;
  blows = 0;
  /** The blow that broke it. */
  broke?: number;
  /** How often he kept it from whoever grabbed it. */
  kept = 0;
  /** When he was pushed over. */
  fell?: number;
  /** The only one left: they carry it at a full walk. */
  alone = false;
  ask?: FinaleView['ask'];
  /** M-180: from 21 °C until something cold was on it. */
  burns = false;
  /** M-185: in his room it gets no warmer, as long as the last scene is still to come. */
  stays = false;
  /** How often he was pushed over. */
  pushed = 0;
  get rest() { return FINALE.graceTicks + Math.min(FINALE.tiredMost, Math.max(0, this.pushed - 1) * FINALE.tiredTicks); }
  private hands = new Map<Character, number>();
  constructor(now: number) { this.since = now; }

  /** The part of a degree this tick adds. `held`: it is in somebody's hand. */
  warmth(held: boolean, late = false) { return this.phase === 'rush' ? 1 / FINALE.rushTicks : held ? 1 / (late ? FINALE.lateTicks : this.alone ? FINALE.soloHoldTicks : FINALE.holdTicks) : 0; }

  /** A tick of hands. `burns`: there is somebody to throw it to. Returns whose hand lets go. */
  heat(holder: Character | undefined, burns: boolean): Character | undefined {
    for (const [who, ticks] of this.hands) if (who !== holder) { if (ticks > 1) this.hands.set(who, ticks - 1); else this.hands.delete(who); }
    if (!holder || !burns) return;
    const ticks = Math.min(FINALE.burnTicks, (this.hands.get(holder) ?? 0) + 1);
    this.hands.set(holder, ticks);
    return ticks >= FINALE.burnTicks ? holder : undefined;
  }
  /** 0 to 1: how near this hand is to letting go. */
  hot(who: Character) { return (this.hands.get(who) ?? 0) / FINALE.burnTicks; }

  view(now: number): FinaleView {
    return { phase: this.phase, since: this.since, blows: this.blows, ...(this.alone ? { alone: true as const } : {}), ...(this.next !== undefined ? { next: this.next } : {}), ...(this.fell !== undefined ? { fell: this.fell } : {}),
      ...(this.ask && now - this.ask.tick < FINALE.askTicks ? { ask: this.ask } : {}), ...(this.stays ? { stays: true as const } : {}), ...(this.air ? { air: this.air } : {}) };
  }
}
