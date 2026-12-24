// M-073: Marică's PC. Three hints a round for the whole team: how one of the builds is made, as pictures (client/pc.ts).
import { BUILDS, RECIPES, type BuildId, type ItemKind } from '../shared/level/items.ts';
import { PC } from '../shared/constants.ts';

/** With as many parts found, this one first. */
const ORDER: readonly BuildId[] = ['barricade', 'jam', 'bleed', 'trap'];
if (ORDER.length !== BUILDS.length) throw new Error('a build without a place in ORDER');
type Built = Pick<ReadonlyMap<BuildId, { n: number; done?: boolean; until?: number }>, 'get'>;

export class Computer {
  /** The builds the team has seen, in their order. */
  readonly open: BuildId[] = [];
  /** M-089: the builds whose parts lie in this round's flat. */
  private readonly makeable: readonly BuildId[];
  constructor(makeable: readonly BuildId[] = BUILDS) { this.makeable = makeable; }

  /** The one the next hint shows: still to be made, not seen yet, the most parts found (in a bag, or already in its place). */
  next(builds: Built, bags: readonly (readonly ItemKind[])[]): BuildId | undefined {
    if (this.open.length >= PC.hints) return undefined;
    const have = new Set(bags.flat());
    let best: BuildId | undefined, most = -1;
    for (const id of ORDER) {
      const build = builds.get(id);
      if (!build || build.done || build.until !== undefined || this.open.includes(id) || !this.makeable.includes(id)) continue;
      const found = RECIPES[id].filter((kind, i) => i < build.n || have.has(kind)).length;
      if (found > most) { best = id; most = found; }
    }
    return best;
  }

  /** M-096: every hint there is has been opened (none for what is made already): the glass is on its last. */
  spent(builds: Built) { return this.open.length > 0 && (this.open.length >= PC.hints || this.makeable.every((id) => this.open.includes(id) || builds.get(id)?.done)); }
  /** Whoever read the last hint has put it off: it never comes on again. */
  broken = false;
  leave(builds: Built) { if (this.spent(builds)) this.broken = true; }

  hint(builds: Built, bags: readonly (readonly ItemKind[])[]) {
    const id = this.next(builds, bags);
    if (id) this.open.push(id);
    return id;
  }
}
