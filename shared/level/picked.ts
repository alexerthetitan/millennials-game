// M-054: what USE does with the item picked on the bottom bar. The phone labels its button with it, the tests check it;
// the server decides again on its own (server/room.ts).
import { ITEMS, ROUND } from '../constants.ts';
import { approachable } from '../highlight.ts';
import type { Snapshot, UseKind } from '../protocol.ts';
import { inRed, roomAt, type Point } from './apartment.ts';
import { FINDS, fusePoint, isPart, type ItemKind } from './items.ts';
import { rank, throughWall } from './motion.ts';
import { atHome, TOP } from './stairs.ts';

/** A door to open, a drawer, a hiding place… go before the item in the hand. A radiator, a switch or a tap does not:
 *  "the magazine can be thrown by the radiator". */
const FIRST: ReadonlySet<UseKind> = new Set(['door', 'open', 'pick', 'page', 'hide', 'red', 'exit', 'clue', 'take', 'hang', 'lock', 'search',
  'up', 'down', 'lift', 'front', 'anomaly', 'clothes', 'drop', 'tv']);
type State = Pick<Snapshot, 'temperature'> & Partial<Pick<Snapshot, 'stairs' | 'items' | 'sebi'>>;
export type Picked = 'spray' | 'putDown' | 'place' | 'throw' | 'wear' | 'tvOn' | 'start' | 'fuse' | 'give';

/** `target`: what USE would act on without the item. Undefined: USE works on that, as with nothing picked. */
export function pickedUse(kind: ItemKind, target: { kind: UseKind; score?: number } | undefined, at: Point, yaw: number, state: State): Picked | undefined {
  if (target?.kind === 'place') return isPart(kind) || kind === 'lant' ? 'place' : undefined;
  const first = !!target && FIRST.has(target.kind), door = target?.kind === 'door';
  const sebi = state.sebi;
  // The tea: he is right there. With a door in front as well, whichever of the two is more in front.
  if (kind === 'ceai') {
    if (!sebi || !approachable(sebi) || inRed(sebi) || Math.hypot(sebi.x - at.x, sebi.z - at.z) > ITEMS.giveReach
      || roomAt(sebi) !== roomAt(at) && throughWall(at, { x: sebi.x, z: sebi.z, w: 0, d: 0 })) return undefined;
    const his = rank(at, yaw, sebi.x, sebi.z);
    return door && !(his && his.score < (target.score ?? Infinity)) ? undefined : 'give';
  }
  // M-054: the finds of the floors work there too, not on floor 23. The rolling pin and the chain have moments of their own.
  if ((FINDS as readonly string[]).includes(kind)) {
    // M-121: Sebi at a TV, within the spray's reach: he is sprayed, the TV stays as it is.
    const him = kind === 'spray' && target?.kind === 'tv' && !!sebi && Math.hypot(sebi.x - at.x, sebi.z - at.z) <= ITEMS.sprayReach;
    if (first && !him || inRed(at) || state.stairs?.floor === TOP) return undefined;
    return kind === 'sclipici' || kind === 'dulceata' ? 'throw' : kind === 'tort' ? 'putDown' : kind === 'spray' ? 'spray' : undefined;
  }
  // M-032: the rest is for home.
  if (inRed(at) || !atHome(state.stairs?.floor, at)) return undefined;
  if (kind === 'siguranta') {
    const box = fusePoint();
    return !door && roomAt(at) === 'hall' && Math.hypot(box.x - at.x, box.z - at.z) <= ITEMS.buildReach ? 'fuse' : undefined;
  }
  if (first) return undefined;
  if (kind === 'papuci') return 'wear';
  if (kind === 'bunica') return state.items?.oldTv ? undefined : 'tvOn';
  if (kind === 'boiler') return state.temperature < ROUND.target ? 'start' : undefined;
  if (kind === 'zara' || kind === 'cupon' || kind === 'haine') return 'throw';
  return undefined;
}
