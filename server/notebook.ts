// M-044: the pages of Sebi's notebook this game has found. M-123: all six can be found in one game: two at home before the power goes, one
// on each themed floor, and the last one by Sebi's bed once the thermostat hangs again. A page that was found stays found when they go on
// from a death. Where a page lies is in Items.
import { NOTEBOOK, type Character } from '../shared/constants.ts';
import type { PagesFound, PageView } from '../shared/protocol.ts';
import { notebookPages } from '../shared/strings.ro.ts';

export class Notebook {
  /** Page numbers. The first five come in the story's order, whichever is found first. */
  private found = new Set<number>();
  /** The ones of earlier games in this room: everyone may read them again. */
  private shelf = new Set<number>();
  /** The places that are empty now. */
  private taken = new Set<string>();
  private last?: PagesFound['last'];

  /** A new game. */
  begin() {
    for (const n of this.found) this.shelf.add(n);
    this.found.clear();
    this.taken.clear();
    this.last = undefined;
  }
  /** Is the page of this place (`floor:id`, or `end`) still to be found? */
  lies(place: string) { return !this.taken.has(place); }

  /** Someone took a page: the next one of the story, whichever piece it lay in; the one at the `end` is always the last. */
  take(character: Character, at: { x: number; z: number }, tick: number, place = ''): PageView {
    let n: number = NOTEBOOK.pages;
    if (place !== 'end') for (n = 1; n < NOTEBOOK.pages - 1 && this.found.has(n);) n++;
    this.found.add(n);
    this.taken.add(place);
    this.last = { character, x: at.x, z: at.z, tick };
    return { n, total: NOTEBOOK.pages, text: notebookPages[n - 1] };
  }

  /** For every screen: how many, and who found the last one. Never what it says. */
  view(): PagesFound { return { found: this.found.size, total: NOTEBOOK.pages, ...(this.last ? { last: this.last } : {}) }; }

  /** The "?" menu's pages. While a game runs, only those of the games before it. */
  readable(playing: boolean): string[] { return notebookPages.filter((_, i) => this.shelf.has(i + 1) || !playing && this.found.has(i + 1)); }
}
