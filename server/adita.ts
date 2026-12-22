// M-039: Adiță on the server: which place, which line since which tick, and the evening's four endings. He is nobody's
// body: no collider, not in the gate, unseen and unheard by Sebi.
import { HZ } from '../shared/constants.ts';
import type { AditaView } from '../shared/protocol.ts';
import type { AditaSound } from '../shared/adita/lines.ts';
import { ENDINGS, lineTicks, POOLS, sliding, type AditaPlace, type Ending } from '../shared/adita/story.ts';

/** Ticks. `first`: he notices them soon after they come; `gap`: between two lines of his own; `rest`: after an answer. */
export const DRUNK = { first: [2 * HZ, 5 * HZ], hello: HZ, gap: [20 * HZ, 35 * HZ], rest: 6 * HZ } as const;

export class Drunk {
  private place?: AditaPlace;
  private since = 0;
  private line?: { id: AditaSound; n: number; tick: number; until: number };
  private n = 0;
  private last?: AditaSound;
  /** Until his next line of his own; counts only while someone living is on the landing. */
  private wait = 0;
  private restUntil = 0;
  /** A07 waits for the next slide. */
  private due = false;
  private greeted = false;
  private busy = false;
  private readonly random: () => number;
  constructor(random: () => number = Math.random) { this.random = random; }

  private span([from, to]: readonly [number, number]) { return Math.round(from + this.random() * (to - from)); }

  /** `place` undefined: he is nowhere. */
  move(place: AditaPlace | undefined, now: number) {
    this.place = place;
    this.since = now;
    this.line = undefined;
    this.due = this.greeted = false;
    this.restUntil = 0;
    this.wait = place === 'floor' ? DRUNK.hello : this.span(DRUNK.first);
  }

  say(id: AditaSound, now: number) {
    this.line = { id, n: ++this.n, tick: now, until: now + lineTicks(id) };
    this.last = id;
    this.wait = lineTicks(id) + this.span(DRUNK.gap);
  }

  /** The next thing he would say here, never the last one again. */
  private pick(own: boolean, now: number): AditaSound | undefined {
    if (!this.greeted && this.place === 'floor') return 'A01';
    if (this.place === 'above') return this.greeted || !own ? undefined : 'A11';
    if (!this.place) return undefined;
    const slides = this.place === 'steps' && sliding((now - this.since) / HZ);
    const pool = POOLS[this.place].filter((id) => id !== this.last && (id !== 'A07' || own || slides));
    return pool[Math.floor(this.random() * pool.length)];
  }

  /** `seen`: someone living is on the landing. `busy`: Sebi is speaking, or somebody is in a lecture: he is quiet then. */
  tick(now: number, seen: boolean, busy: boolean) {
    this.busy = busy;
    if (this.line && (busy || now > this.line.until + HZ / 4)) this.line = undefined;
    if (!this.place || !seen) return;
    if (this.wait > 0) this.wait--;
    if (this.wait > 0 || busy || this.line) return;
    if (this.due) {
      if (!sliding((now - this.since) / HZ)) return;
      this.due = false;
      this.say('A07', now);
      return;
    }
    const id = this.pick(true, now);
    if (!id) return;
    this.greeted = true;
    if (id === 'A07' && !sliding((now - this.since) / HZ)) this.due = true;
    else this.say(id, now);
  }

  private free(now: number) {
    return !this.busy && !this.line && now >= this.restUntil && !!this.place && POOLS[this.place].length > 0;
  }
  /** USE on him. */
  use(now: number) {
    const id = this.free(now) ? this.pick(false, now) : undefined;
    if (!id) return false;
    this.greeted = true;
    this.due = false;
    this.say(id, now);
    this.restUntil = now + lineTicks(id) + DRUNK.rest;
    return true;
  }

  view(now: number): AditaView | undefined {
    if (!this.place) return undefined;
    const { line } = this;
    return { place: this.place, ...(line ? { line: { id: line.id, n: line.n, tick: line.tick } } : {}), ...(this.free(now) ? { free: true } : {}) };
  }
}

/** The evening's endings (one per room, kept from round to round): A first, none again before all four were seen. */
export class Endings {
  private seen = new Set<Ending>();
  private drawn?: Ending = 'A';
  private last?: Ending;
  private readonly random: () => number;
  constructor(random: () => number = Math.random) { this.random = random; }

  /** The ending this climb gets; the same one until it was used. */
  draw(): Ending {
    if (!this.drawn) {
      // A new set does not start with the one they have just seen.
      const left = ENDINGS.filter((e) => !this.seen.has(e) && (this.seen.size || e !== this.last));
      this.drawn = left[Math.floor(this.random() * left.length)];
    }
    return this.drawn;
  }
  /** They saw `ending`. One that was not the drawn one (a quiet ending because of Sebi) leaves the drawn one waiting. */
  used(ending: Ending) {
    this.seen.add(ending);
    this.last = ending;
    if (ending === this.drawn) this.drawn = undefined;
    if (this.seen.size === ENDINGS.length) this.seen.clear();
  }
}

/** After the hit: one of these two, never the same twice in a row. */
export function excuse(last: AditaSound | undefined, random: () => number = Math.random): AditaSound {
  return last === 'A15' ? 'A16' : last === 'A16' ? 'A15' : random() < .5 ? 'A15' : 'A16';
}
