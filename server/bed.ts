// M-117: one visit to the red room, from its door to its door: where the hammer is, the ice, and the one in the bed. The Room says who
// goes in, and what happens to whoever is caught (caughtInRed).
import { CHARACTERS, HZ, REDROOM, type Character } from '../shared/constants.ts';
import { hideHammer, type NookId } from '../shared/level/red.ts';
import { BED, FILM, slidTo, stageAt, WAKES, type RedVisit } from '../shared/possessed.ts';

export class Bed {
  hits = 0;
  hammer = false;
  readonly place: NookId;
  /** M-182: Sebi; M-117's friend: anybody but the one who goes in. */
  readonly who: Character | 'sebi';
  private readonly searched: NookId[] = [];
  private knocks = 0;
  private ticks = 0;
  /** Ticks its waking is ahead of the clock. */
  private roused = 0;
  private t = 0;
  private swing?: number;
  private shown = 0;
  private rise?: { t: number; tick: number };
  private readonly wakes: boolean;
  constructor(visitor: Character, last?: NookId, random: () => number = Math.random, wakes: boolean = WAKES) {
    this.wakes = wakes;
    const others = CHARACTERS.filter((c) => c !== visitor);
    this.who = wakes ? others[Math.floor(random() * others.length)] : 'sebi';
    this.place = hideHammer(last, random);
  }

  get broken() { return this.hits >= REDROOM.blows; }

  /** True: it was there. */
  search(id: NookId) {
    if (this.hammer || this.searched.includes(id)) return false;
    this.searched.push(id);
    if (!this.wakes) this.roused += BED.search * HZ;
    return this.hammer = id === this.place;
  }

  /** USE on the ice. False: the arm is still on its way. */
  strike() {
    if (this.broken || this.swing !== undefined && this.ticks < this.swing + REDROOM.blowTicks) return false;
    this.swing = this.ticks;
    if (!this.hammer) { this.knocks++; this.roused += BED.knock * HZ; }
    return true;
  }

  /** A ghost shows the place. */
  show() {
    if (this.hammer) return false;
    this.shown = this.ticks + REDROOM.showTicks;
    return true;
  }

  /** Every tick with somebody in there; true: it has them. */
  tick() {
    this.ticks++;
    // The blow lands a moment after the press, with the arm.
    if (this.hammer && this.swing !== undefined && this.ticks === this.swing + REDROOM.landTicks) { this.hits++; this.roused += BED.blow * HZ; }
    const awake = (this.ticks + this.roused) / HZ;
    if (!this.wakes) { this.t += Math.min(1.5 / HZ, Math.max(0, slidTo(awake) - this.t)); return false; }
    if (!this.rise && (this.broken || awake >= BED.patience)) this.rise = { t: this.t >= FILM.seated ? Math.max(this.t, FILM.lean) : this.t, tick: this.ticks };
    if (this.rise) {
      const share = (this.ticks - this.rise.tick) / BED.riseTicks;
      this.t = this.rise.t + (FILM.up - this.rise.t) * Math.min(1, share);
      return share >= 1;
    }
    const to = stageAt(awake);
    // Behind by more than one stage, it hurries.
    if (this.t < to) this.t = Math.min(to, this.t + (to - this.t > 6 ? 1.5 : 1) / HZ);
    return false;
  }

  view(): RedVisit {
    const glint = !this.hammer && (this.ticks >= REDROOM.glintTicks || this.ticks < this.shown);
    return { hits: this.hits, knocks: this.knocks, searched: [...this.searched], ...(this.hammer ? { hammer: true as const } : {}), ...(glint ? { glint: this.place } : {}),
      bed: { who: this.who, t: Math.round(this.t * 100) / 100, ...(this.rise ? { up: true as const } : {}) } };
  }
}
