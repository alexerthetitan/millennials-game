// M-123: deaths last. Who died, in order, and the place in the story each of them can be undone from. The Room says what a place holds
// (room.ts, mark() and resume()); this keeps the list. Every card's deaths go through here: big() when its moment begins, over() when it
// has ended, and the Room's lose() for whoever died.
import type { Character } from '../shared/constants.ts';
import type { ItemKind } from '../shared/level/items.ts';

/** Where a try begins: the power cut at 16 °C, the open front door after the snatch, a floor (1 to TOP), home with the thermostat back. */
export type Place = 'dark' | 'stairs' | 'home' | number;

export interface Mark<Flat> {
  place: Place;
  temperature: number;
  /** Our own flat, whatever floor they are on. */
  flat: Flat;
  bags: Map<Character, ItemKind[]>;
  /** That floor was finished already: the way up is free. */
  searched?: true;
  /** A big moment: whoever dies in it shares one entry. */
  big?: true;
}
interface Entry<Flat> { mark: Mark<Flat>; who: Character[] }

export class Deaths<Flat> {
  private safe?: Mark<Flat>;
  private moment?: Mark<Flat>;
  private list: Entry<Flat>[] = [];

  /** A checkpoint. */
  reach(mark: Mark<Flat>) { this.safe = mark; this.moment = undefined; }
  /** A big moment begins: from here it can still be won. */
  big(mark: Mark<Flat>) { this.moment = { ...mark, big: true }; }
  over() { this.moment = undefined; }

  /** How many there are. */
  get count() { return this.list.length; }

  /** `who` died together. */
  fell(who: Character[]) {
    const mark = this.moment ?? this.safe, last = this.list.at(-1);
    if (!mark || !who.length) return;
    if (mark.big && last?.mark === mark) last.who.push(...who); else this.list.push({ mark, who });
  }

  /** The deaths to choose from, the first one first: only those after which somebody who is `here` would be alive. */
  choices(here: readonly Character[]) {
    return this.list.map(({ who }, n) => ({ n, who: [...who] })).filter(({ n }) => here.some((c) => !this.before(n).includes(c)));
  }
  /** Dead already when the `n`th death came. */
  private before(n: number) { return this.list.slice(0, n).flatMap((entry) => entry.who); }

  /** On from before the `n`th death: it and all later ones have not happened. Returns where, and who stays dead. */
  back(n: number) {
    const { mark } = this.list[n], dead = this.before(n);
    this.list.length = n;
    this.reach(mark);
    return { mark, dead };
  }
}
