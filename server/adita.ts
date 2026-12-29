// M-039: Adiță on the server: which place, which line since which tick. He is nobody's
// body: no collider, not in the gate, unseen and unheard by Sebi.
import { HZ } from '../shared/constants.ts';
import type { AditaView } from '../shared/protocol.ts';
import type { AditaSound } from '../shared/adita/lines.ts';
import { JAM, lineTicks, POOLS, sliding, type AditaPlace } from '../shared/adita/story.ts';

/** Ticks. `first`: he notices them soon after they come; `gap`: between two lines of his own; `rest`: after an answer. */
export const DRUNK = { first: [2 * HZ, 5 * HZ], hello: HZ, gap: [20 * HZ, 35 * HZ], rest: 6 * HZ,
  /** After Sebi has run off from the Santas: until his first word about them, and between the three. */
  jam: 1.5 * HZ, more: [7 * HZ, 11 * HZ] } as const;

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
  /** On the ground floor he sets off from the building's door when the first of them comes out. */
  private waiting = false;
  /** Further up he is a flight behind them: he comes round the turn of the stairs while nobody looks down there. */
  private hiding = false;
  /** M-192: what he has not yet said about the Santas; undefined: they are alive, or he is on another floor. */
  private jam?: AditaSound[];
  private readonly random: () => number;
  constructor(random: () => number = Math.random) { this.random = random; }

  private span([from, to]: readonly [number, number]) { return Math.round(from + this.random() * (to - from)); }

  /** `place` undefined: he is nowhere. */
  move(place: AditaPlace | undefined, now: number) {
    this.place = place;
    this.since = now;
    this.line = undefined;
    this.due = this.greeted = false;
    this.jam = undefined;
    this.restUntil = 0;
    this.waiting = place === 'floor';
    this.hiding = place === 'steps';
    this.wait = place === 'floor' ? DRUNK.hello : this.span(DRUNK.first);
  }

  /** The Santas lie dead on the landing and Sebi is gone: from now on he speaks of nothing else here. */
  sees() {
    if (this.jam || this.place !== 'floor') return;
    this.jam = [...JAM];
    this.greeted = true;
    this.wait = DRUNK.jam;
    this.restUntil = 0;
  }

  say(id: AditaSound, now: number) {
    this.line = { id, n: ++this.n, tick: now, until: now + lineTicks(id) };
    this.last = id;
    if (this.jam) this.jam = this.jam.filter((other) => other !== id);
    this.wait = lineTicks(id) + this.span(this.jam?.length ? DRUNK.more : DRUNK.gap);
  }

  /** M-166: cut off in the middle of it. */
  hush() { this.line = undefined; }

  /** The next thing he would say here, never the last one again. */
  private pick(own: boolean, now: number): AditaSound | undefined {
    if (!this.greeted && this.place === 'floor') return 'A01';
    if (this.place === 'above') return this.greeted || !own ? undefined : 'A11';
    if (!this.place) return undefined;
    if (this.jam?.length) return this.jam[0];
    const slides = this.place === 'steps' && sliding((now - this.since) / HZ);
    const pool = (this.jam ? JAM : POOLS[this.place]).filter((id) => id !== this.last && (id !== 'A07' || own || slides));
    return pool[Math.floor(this.random() * pool.length)];
  }

  /** `seen`: someone living is on the landing. `watched`: and looks at the flight below, or walks on the stairs. `busy`: Sebi is speaking, or somebody is in a lecture: he is quiet then. */
  tick(now: number, seen: boolean, busy: boolean, watched = false) {
    this.busy = busy;
    if (this.line && (busy || now > this.line.until + HZ / 4)) this.line = undefined;
    if (this.waiting) { this.since = now; this.waiting = !seen; }
    if (this.hiding) {
      if (watched) return;
      this.hiding = false;
      this.since = now;
    }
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
    return !this.hiding && !this.busy && !this.line && now >= this.restUntil && !!this.place && POOLS[this.place].length > 0;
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
    if (!this.place || this.hiding) return undefined;
    const { line } = this;
    return { place: this.place, since: this.since, ...(line ? { line: { id: line.id, n: line.n, tick: line.tick } } : {}), ...(this.free(now) ? { free: true } : {}) };
  }
}
