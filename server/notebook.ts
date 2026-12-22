// M-044: the pages of Sebi's notebook this room has found. They belong to the room, not to a round: they go on over
// "Joacă din nou" and start again once all six were found. Where a round's pages lie is in Items.
import { NOTEBOOK, type Character } from '../shared/constants.ts';
import type { PagesFound, PageView } from '../shared/protocol.ts';
import { notebookPages } from '../shared/strings.ro.ts';

export class Notebook {
  /** Found so far: always the first ones, so the story comes in order. */
  private found = 0;
  /** How many everyone may read again: the ones found up to the last recap. */
  private shelf = 0;
  private last?: PagesFound['last'];

  /** A new round: how many pages lie in it (never more than are left to find). */
  begin() {
    this.shelf = Math.max(this.shelf, this.found);
    if (this.found >= NOTEBOOK.pages) this.found = 0;
    this.last = undefined;
    return Math.min(NOTEBOOK.perRound, NOTEBOOK.pages - this.found);
  }

  /** Someone took a page: the next one of the story, whichever piece it lay in. */
  take(character: Character, at: { x: number; z: number }, tick: number): PageView {
    this.found = Math.min(NOTEBOOK.pages, this.found + 1);
    this.last = { character, x: at.x, z: at.z, tick };
    return { n: this.found, total: NOTEBOOK.pages, text: notebookPages[this.found - 1] };
  }

  /** For every screen: how many, and who found the last one. Never what it says. */
  view(): PagesFound { return { found: this.found, total: NOTEBOOK.pages, ...(this.last ? { last: this.last } : {}) }; }

  /** The "?" menu's pages. While a round runs, only those of the rounds before it. */
  readable(playing: boolean): string[] { return notebookPages.slice(0, playing ? this.shelf : Math.max(this.shelf, this.found)); }
}
