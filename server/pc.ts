// M-073: Marică's PC. Three hints a round for the whole team: where one of the items goes and what it does, as pictures (client/pc.ts).
import { PC } from '../shared/constants.ts';
import { TIPS, type ItemKind, type TipId } from '../shared/level/items.ts';

export class Computer {
  /** The hints the team has seen, in their order. */
  readonly open: TipId[] = [];

  /** The one the next hint shows: not seen yet, its item not used up; first what somebody carries. */
  next(spent: ReadonlySet<ItemKind>, bags: readonly (readonly ItemKind[])[]): TipId | undefined {
    if (this.open.length >= PC.hints) return undefined;
    const left = TIPS.filter((id) => !this.open.includes(id) && !spent.has(id)), have = new Set(bags.flat());
    return left.find((id) => have.has(id)) ?? left[0];
  }

  /** M-096: every hint there is has been opened (none for what is used up already): the glass is on its last. */
  spent(spent: ReadonlySet<ItemKind>) { return this.open.length > 0 && !this.next(spent, []); }
  /** Whoever read the last hint has put it off: it never comes on again. */
  broken = false;
  leave(spent: ReadonlySet<ItemKind>) { if (this.spent(spent)) this.broken = true; }

  hint(spent: ReadonlySet<ItemKind>, bags: readonly (readonly ItemKind[])[]) {
    const id = this.next(spent, bags);
    if (id) this.open.push(id);
    return id;
  }
}
