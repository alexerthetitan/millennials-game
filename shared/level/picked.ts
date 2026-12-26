// M-054: what USE does with the item picked on the bottom bar. The phone labels its button with it, the tests check it;
// the server decides again on its own (server/room.ts).
import { ITEMS } from '../constants.ts';
import { approachable } from '../highlight.ts';
import type { Snapshot, UseKind } from '../protocol.ts';
import { inRed, onStairs, roomAt, type Point } from './apartment.ts';
import { digitSpot } from './digits.ts';
import { fusePoint, STRAIGHT, type ItemKind } from './items.ts';
import { rank, throughWall } from './motion.ts';
import { atHome, TOP } from './stairs.ts';

/** A hiding place, a thing to pick up… go before the item in the hand. A radiator, a switch or a tap does not:
 *  "the magazine can be thrown by the radiator". M-110: a door or a drawer only when the player looks straight at it. */
const FIRST: ReadonlySet<UseKind> = new Set(['pick', 'page', 'hide', 'red', 'exit', 'rummage', 'ice', 'take', 'hang', 'lock', 'search', 'aerial', 'string',
  'up', 'down', 'lift', 'front', 'anomaly', 'clothes', 'drop', 'tv', 'lamp', 'handle', 'fit', 'entrance']);
/** M-103: the spray does nothing to him then (`halt()` in server/sebi.ts): the door goes first. */
const DEAF: ReadonlySet<string> = new Set(['Lecture', 'Stare', 'Carry', 'Relocate', 'Ceiling', 'Stairs', 'Visitor', 'LockUp', 'Flee']);
type State = Partial<Pick<Snapshot, 'stairs' | 'items' | 'sebi'>>;
export type Picked = 'spray' | 'place' | 'throw' | 'pour' | 'fuse' | 'give' | 'play';

/** `target`: what USE would act on without the item. Undefined: USE works on that, as with nothing picked. */
export function pickedUse(kind: ItemKind, target: { kind: UseKind; score?: number; off?: number } | undefined, at: Point, yaw: number, state: State): Picked | undefined {
  if (target?.kind === 'place') return kind === 'lant' || kind === 'cheie' ? 'place' : undefined;
  const leaf = target?.kind === 'door' || target?.kind === 'open', straight = leaf && (target.off ?? 0) <= STRAIGHT;
  const first = !!target && FIRST.has(target.kind);
  const sebi = state.sebi;
  // M-103: what the item is for, more in front of them than the door or the drawer they look at, goes before it.
  const sooner = (to: Point) => {
    const it = rank(at, yaw, to.x, to.z);
    return !!it && it.score < (target?.score ?? Infinity);
  };
  const near = (to: Point, reach: number) => Math.hypot(to.x - at.x, to.z - at.z) <= reach && (roomAt(to) === roomAt(at) || !throughWall(at, { x: to.x, z: to.z, w: 0, d: 0 }));
  // The tea: he is right there.
  if (kind === 'ceai') return sebi && approachable(sebi) && !inRed(sebi) && near(sebi, ITEMS.giveReach) && (!straight || sooner(sebi)) ? 'give' : undefined;
  if (inRed(at)) return undefined;
  // M-054: the finds of the floors, and the oil, work on the floors too, not on floor 23.
  if (kind === 'spray') {
    if (state.stairs?.floor === TOP) return undefined;
    if (!target || !first && !leaf) return 'spray';
    const him = !!sebi && !sebi.away && !DEAF.has(sebi.state) && !inRed(sebi) && near(sebi, ITEMS.sprayReach);
    // M-121: at a TV Sebi within the spray's reach goes first, however the player aims.
    if (him && (target.kind === 'tv' || leaf && !straight || sooner(sebi))) return 'spray';
    if (first) return undefined;
    const puzzle = state.stairs?.puzzle, digit = puzzle?.kind === 'lock' && !puzzle.open && !onStairs(at) ? puzzle.digits.find((d) => d.room === roomAt(at)) : undefined;
    const wall = digit && digitSpot(digit);
    return wall && near(wall, ITEMS.sprayReach) && (!straight || sooner(wall)) ? 'spray' : undefined;
  }
  if (kind === 'sclipici' || kind === 'ulei') return first || straight || state.stairs?.floor === TOP ? undefined : kind === 'ulei' ? 'pour' : 'throw';
  // M-126: the saxophone, wherever somebody may stand still for a moment.
  if (kind === 'saxofon') return first || straight || state.stairs?.floor === TOP ? undefined : 'play';
  // M-032: the rest is for home. (The rolling pin and the chain have moments of their own.)
  if (!atHome(state.stairs?.floor, at)) return undefined;
  if (kind === 'siguranta') {
    // One at a time: the next waits until the light is out.
    if (state.items?.fuse) return undefined;
    const box = fusePoint();
    return (target?.kind !== 'door' || !straight || sooner(box)) && roomAt(at) === 'hall' && Math.hypot(box.x - at.x, box.z - at.z) <= ITEMS.placeReach ? 'fuse' : undefined;
  }
  if (first || straight) return undefined;
  return kind === 'zara' || kind === 'haine' ? 'throw' : undefined;
}
