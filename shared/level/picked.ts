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
  'up', 'down', 'lift', 'front', 'anomaly', 'clothes', 'drop', 'tv', 'lamp', 'handle', 'fit']);
/** M-103: the spray does nothing to him then (`halt()` in server/sebi.ts): the door goes first. */
const DEAF: ReadonlySet<string> = new Set(['Lecture', 'Stare', 'Carry', 'Relocate', 'Ceiling', 'Stairs', 'Visitor', 'LockUp', 'Flee']);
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
  // M-103: what the item is for, right in front of them, goes before the door or the drawer beside it.
  const sooner = (x: number, z: number) => {
    const it = rank(at, yaw, x, z);
    return !!it && it.score < (target?.score ?? Infinity);
  };
  // M-054: the finds of the floors work there too, not on floor 23. The rolling pin and the chain have moments of their own.
  if ((FINDS as readonly string[]).includes(kind)) {
    // M-121: at a TV Sebi within the spray's reach goes first, however the player aims.
    if (inRed(at) || state.stairs?.floor === TOP) return undefined;
    if (first && kind === 'spray' && sebi && !sebi.away && !DEAF.has(sebi.state) && !inRed(sebi) && Math.hypot(sebi.x - at.x, sebi.z - at.z) <= ITEMS.sprayReach
      && (roomAt(sebi) === roomAt(at) || !throughWall(at, { x: sebi.x, z: sebi.z, w: 0, d: 0 })) && (target?.kind === 'tv' || sooner(sebi.x, sebi.z))) return 'spray';
    if (first) return undefined;
    return kind === 'sclipici' || kind === 'dulceata' ? 'throw' : kind === 'tort' ? 'putDown' : kind === 'spray' ? 'spray' : undefined;
  }
  // M-032: the rest is for home.
  if (inRed(at) || !atHome(state.stairs?.floor, at)) return undefined;
  if (kind === 'siguranta') {
    const box = fusePoint();
    return (!door || sooner(box.x, box.z)) && roomAt(at) === 'hall' && Math.hypot(box.x - at.x, box.z - at.z) <= ITEMS.buildReach ? 'fuse' : undefined;
  }
  if (first) return undefined;
  if (kind === 'papuci') return 'wear';
  if (kind === 'bunica') return state.items?.oldTv ? undefined : 'tvOn';
  if (kind === 'boiler') return state.temperature < ROUND.target ? 'start' : undefined;
  if (kind === 'zara' || kind === 'cupon' || kind === 'haine') return 'throw';
  return undefined;
}
