import { TUB, tubLevel } from '../shared/fx/level.ts';
import type { Snapshot } from '../shared/protocol.ts';

/** The taps left running (furniture id → the tick it was opened). M-176: also keeps when the bathtub's tap last changed and
 *  how full the tub was then, so that every screen works out the same level. `clear` empties the tub at once. */
export class Taps extends Map<string, number> {
  private last: Snapshot['tub'];
  private now: () => number;

  constructor(now: () => number) { super(); this.now = now; }

  private turn(id: string) {
    if (id === TUB) this.last = { at: this.now(), level: this.level() };
  }

  private level() { return tubLevel({ tick: this.now(), tub: this.last, water: [...this.keys()] }); }

  override set(id: string, tick: number) {
    if (!this.has(id)) this.turn(id);
    return super.set(id, tick);
  }

  override delete(id: string) {
    if (this.has(id)) this.turn(id);
    return super.delete(id);
  }

  override clear() {
    super.clear();
    this.last = undefined;
  }

  /** For the snapshot: nothing while the tub is dry. */
  view(): Pick<Snapshot, 'tub'> { return this.last && (this.has(TUB) || this.level() > 0) ? { tub: { ...this.last } } : {}; }
}
