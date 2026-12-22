// M-054: the private hints: which line one phone gets when USE is pressed with an item picked. The Room calls it with what
// happened; the line waits here until that phone's next whisper (server/bind.ts). Never in the snapshot.
import { ITEMS, type Character } from '../shared/constants.ts';
import { RECIPES, type BuildId, type ItemKind } from '../shared/level/items.ts';
import { itemHints } from '../shared/strings.ro.ts';

type Lines = Partial<Record<string, readonly string[]>>;

/** One player's hints. */
export class Hints {
  private line?: string;
  private turns = new Map<string, number>();
  private at = new Map<string, number>();

  /** The next of `lines`: they take turns, by the key of their list. */
  private next(key: string, lines: readonly string[]) {
    const turn = this.turns.get(key) ?? 0;
    this.turns.set(key, turn + 1);
    return lines[turn % lines.length];
  }

  say(text: string | undefined) { if (text) this.line = text; }

  /** The line to send, once. */
  take() { const line = this.line; this.line = undefined; return line; }

  /** True when this item may speak (and clank) again at this place: at most once in ITEMS.hintTicks. */
  fresh(kind: ItemKind, place: string, now: number) {
    const key = kind + '|' + place;
    if (now - (this.at.get(key) ?? -Infinity) < ITEMS.hintTicks) return false;
    this.at.set(key, now);
    return true;
  }

  /** The part does not belong there. */
  no(who: Character) { this.say(this.next('no', [itemHints.no[who], ...itemHints.no.shared])); }

  /** It belongs, but `n` parts are in and this is not the next one: the first missing one, and no more than that. */
  missing(build: BuildId, kind: ItemKind, n: number) {
    const lines = (itemHints.builds[build].missing as Record<string, Lines>)[kind]?.[RECIPES[build][n]];
    if (lines) this.say(this.next(build + kind + n, lines));
  }

  /** It went in. */
  went(build: BuildId, kind: ItemKind, last: boolean) {
    const lines = last ? itemHints.builds[build].done : (itemHints.builds[build].in as Lines)[kind];
    if (lines) this.say(this.next(build + kind, lines));
  }
}
