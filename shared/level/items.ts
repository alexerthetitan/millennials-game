// M-027: openable furniture and the items in it (M-110: twelve, one job each).
// Pure data and geometry, shared by the server (what is where), the pages (what to draw, what USE does) and tests.
import { ITEMS, LOCKUP, NOTEBOOK } from '../constants.ts';
import type { ItemsView, SebiSnapshot, UseKind } from '../protocol.ts';
import { BALCONY, doors, furniture, inRed, landmarks, onStairs, RED, roomAt, type Point, type Rect, type RoomId } from './apartment.ts';
import { onLayout } from './layout.ts';
import { blocked, distanceTo, pastBalcony, pieceRoom, bestFirst, doorsInReach, heaterInReach, rank, targetsInView, throughWall, tilted, type Band, type Scene, type Target } from './motion.ts';
import { atHome, floorOf, PADLOCK, SEARCHED, TOP } from './stairs.ts';

/** M-110: twelve items with one job each (and Bunica's remote, until M-119): one item, one effect, seen at once where a player
 *  would try it. No recipes. These lie in the flat. */
export const ITEM_KINDS = ['zara', 'haine', 'siguranta', 'ceai', 'cheie', 'ulei'] as const;
/** M-032: brought home from a floor of the climb. */
export const FLOOR_ITEMS = ['bunica'] as const;
/** M-054: what lies in the cupboards of floors 1 to 3 (stairs.ts): of use there and at home, once. */
export const FINDS = ['sclipici', 'facalet', 'spray', 'lant'] as const;
export type ItemKind = typeof ITEM_KINDS[number] | typeof FLOOR_ITEMS[number] | typeof FINDS[number];

/** The small icon on the bottom bar and over the item in the flat. */
export const ICONS: Record<ItemKind, string> = {
  zara: '📰', haine: '👕', siguranta: '🔌', ceai: '🍵', cheie: '🔧', ulei: '🫗',
  bunica: '📟', sclipici: '✨', facalet: '🥖', spray: '🧴', lant: '⛓️',
};

/** How a piece opens: doors swing on a hinge, a drawer slides out, a box's lid lifts. */
export type Style = 'doors' | 'drawer' | 'box';
export interface Container {
  id: string;
  style: Style;
  /** Its footprint (the toolbox is not a furniture piece: it sits on the hall's cube shelf). */
  box: Rect;
  /** Height of the opening's bottom and top above the floor. */
  low: number; high: number;
  room: RoomId;
  /** The side it opens towards (unit, into the room). */
  front: Point;
  /** The part of that side with free floor in front (0..1 along it): what is inside shows there (a long counter
   *  has stools and a table in front of its middle). */
  span: [number, number];
}

/** M-075: the balcony's stack: its top carton is taped until somebody opens it. */
export const CARTON = 'balconyBoxes';
const OPENABLE: { id: string; style: Style; low: number; high: number; front?: Point }[] = [
  { id: 'fridge', style: 'doors', low: .9, high: 1.6 },
  { id: 'kitchenCounter', style: 'drawer', low: .62, high: .82 },
  { id: 'washingMachine', style: 'doors', low: .2, high: .6 },
  { id: 'shoeCabinet', style: 'doors', low: .2, high: .9 },
  { id: 'shoeCabinet2', style: 'doors', low: .2, high: .9 },
  { id: 'sebiDresser', style: 'drawer', low: .5, high: .72 },
  { id: 'sebiNightstand', style: 'drawer', low: .3, high: .45 },
  { id: 'livingDesk', style: 'drawer', low: .55, high: .7 },
  { id: 'livingTvUnit', style: 'drawer', low: .15, high: .4 },
  { id: 'gamingDesk', style: 'drawer', low: .55, high: .7 },
  // Their east side faces the balcony wall: opened from the north end, the way in.
  { id: CARTON, style: 'box', low: .9, high: 1.15, front: { x: 0, z: -1 } },
];
/** The toolbox on the hall's shoe cabinet. */
export const TOOLBOX = 'toolbox';

/** The side of `box` with free floor in front of it (the one nearest the room's middle among the free ones). */
function frontOf(box: Rect, room: RoomId): Point {
  const middle = landmarks.patrol[room];
  const c = { x: box.x + box.w / 2, z: box.z + box.d / 2 };
  const sides: Point[] = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];
  // A long piece opens on a long side (a desk's drawer is not in its end).
  const long = Math.max(box.w, box.d) > 1.5 * Math.min(box.w, box.d);
  const score = (n: Point) => {
    const free = spanOf(box, n, room);
    const at = { x: c.x + n.x * (box.w / 2 + .45), z: c.z + n.z * (box.d / 2 + .45) };
    const short = long && (n.x !== 0 ? box.w > box.d : box.d > box.w);
    return (free ? 0 : 100) + (short ? 5 : 0) + Math.hypot(middle.x - at.x, middle.z - at.z);
  };
  return sides.sort((a, b) => score(a) - score(b))[0];
}

/** The stretch of side `n` of `box` with free floor 0.45 m in front, as fractions along it; undefined if none. */
function spanOf(box: Rect, n: Point, room: RoomId): [number, number] | undefined {
  const along = n.x !== 0;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i <= 10; i++) {
    const t = .05 + .9 * i / 10;
    const at = along
      ? { x: box.x + box.w / 2 + n.x * (box.w / 2 + .45), z: box.z + box.d * t }
      : { x: box.x + box.w * t, z: box.z + box.d / 2 + n.z * (box.d / 2 + .45) };
    if (blocked(at, []) || roomAt(at) !== room) continue;
    lo = Math.min(lo, t); hi = Math.max(hi, t);
  }
  return lo <= hi ? [lo, hi] : undefined;
}

export const containers: Container[] = [];
function fillContainers() {
  containers.length = 0;
  for (const entry of OPENABLE) {
    const piece = furniture.find((f) => f.id === entry.id);
    if (!piece || piece.hidden) continue;
    const room = pieceRoom(piece.box);
    const front = entry.front ?? frontOf(piece.box, room);
    containers.push({ ...entry, box: piece.box, room, front, span: spanOf(piece.box, front, room) ?? [0, 1] });
  }
  // On top of the hall shoe cabinet, at its far end from the fuse box (the cube shelf's top is full of decor: the reed
  // sticks went through it, tester M-027).
  const shelf = furniture.find((f) => f.id === 'shoeCabinet');
  if (shelf && !shelf.hidden) {
    const s = shelf.box, room = pieceRoom(s), front = frontOf(s, room);
    const wide = s.w >= s.d;
    const box = wide ? { x: s.x + s.w - .4, z: s.z + s.d / 2 - .08, w: .32, d: .16 } : { x: s.x + s.w / 2 - .08, z: s.z + s.d - .4, w: .16, d: .32 };
    containers.push({ id: TOOLBOX, style: 'box', box, low: shelf.height, high: shelf.height + .18, room, front, span: [0, 1] });
  }
}
fillContainers();
onLayout(fillContainers);

export const containerById = (id: string) => containers.find((c) => c.id === id);

/** A point on a container's front face, `t` of the way along it (the middle of its free stretch by default). */
export function frontPoint(c: Container, t = (c.span[0] + c.span[1]) / 2): Point {
  const { box: b, front: n } = c;
  return n.x !== 0
    ? { x: b.x + b.w / 2 + n.x * b.w / 2, z: b.z + b.d * t }
    : { x: b.x + b.w * t, z: b.z + b.d / 2 + n.z * b.d / 2 };
}

/** Where the `index`-th of `count` items shows inside an open container (on its front, spread along it). */
export function slotIn(c: Container, index: number, count: number): Point & { y: number } {
  const { front: n } = c;
  // Spread over the free stretch right of its middle (at most 0.75 m of it): left of the middle is where USE aims to
  // shut it again (shutPoint), so an item never stands in the way of shutting (tester M-027).
  const [a, b] = c.span, length = n.x !== 0 ? c.box.d : c.box.w;
  const half = Math.min((b - a) / 2, .75 / length), mid = (a + b) / 2;
  const t = mid + .06 / length + ((index + 1) / (count + 1)) * (half - .06 / length);
  const f = frontPoint(c, t);
  // A hand's breadth in from the front, so it sits in the opening.
  return { x: f.x - n.x * .12, z: f.z - n.z * .12, y: (c.low + c.high) / 2 };
}

/** M-044: where a notebook page shows in an open container: at the far right end of the stretch its items spread over,
 *  past the last of them, so no item moves for it. */
export function pageSlot(c: Container): Point & { y: number } { return slotIn(c, 1, 1); }

/** M-044: the pieces a page can lie in: not the small toolbox, nor a room the red door will seal. */
export const pagePlaces = () => containers.filter((c) => c.id !== TOOLBOX && c.room !== RED.door);

/** Where USE aims to shut an open piece: 0.35 m to one side of its middle (seen from the front: right; its items lie
 *  left of it, tester-2 M-027), within its span. */
export function shutPoint(c: Container): Point {
  const [a, b] = c.span, length = c.front.x !== 0 ? c.box.d : c.box.w;
  const mid = (a + b) / 2;
  return frontPoint(c, Math.max(a, mid - .35 / length));
}

/** Where items lie loose at the start (on top of a piece, not inside). */
const ON_TOP: Record<string, { piece: string; y: number }> = {
  coffeeTable: { piece: 'coffeeTable', y: .47 },
  livingSofa: { piece: 'livingSofa', y: .5 },
};

/** Each item's places: one is picked per round (the little shuffle), the first is the usual one. A place is a
 *  container id, or a piece the item lies on top of. */
export const SPAWNS: Record<typeof ITEM_KINDS[number], readonly string[]> = {
  zara: ['coffeeTable', 'livingSofa', 'sebiNightstand'],
  haine: ['sebiDresser', 'washingMachine'],
  siguranta: ['shoeCabinet', 'livingDesk'],
  ceai: ['kitchenCounter', 'fridge', 'gamingDesk'],
  cheie: [TOOLBOX, 'livingTvUnit'],
  ulei: ['kitchenCounter', CARTON, 'fridge'],
};
/** M-110: the items whose place Marică's PC shows, in this order. */
export const TIPS = ['cheie', 'ulei', 'siguranta'] as const satisfies readonly ItemKind[];
export type TipId = typeof TIPS[number];
/** M-110: how many of an item lie in the flat, where it is not one: each in another of its places. The wrench stays one: it
 *  heats twice for the whole round. */
export function countsFor(players: number): Partial<Record<ItemKind, number>> {
  return players > 3 ? { zara: 3, ceai: 3, ulei: 3, haine: 2, siguranta: 2 } : players > 2 ? { zara: 2, ceai: 2, ulei: 2 } : {};
}

/** A loose spot on top of a piece, for the `index`-th item lying there. */
export function onTop(place: string, index: number): (Point & { y: number }) | undefined {
  const top = ON_TOP[place];
  const piece = top && furniture.find((f) => f.id === top.piece);
  if (!piece) return undefined;
  const b = piece.box;
  const wide = b.w >= b.d;
  const t = .3 + .4 * (index % 2);
  return { x: b.x + (wide ? b.w * t : b.w / 2), z: b.z + (wide ? b.d / 2 : b.d * t), y: top.y };
}
export const isTop = (place: string) => place in ON_TOP;

// ── Places an item is put on ────────────────────────────────────────────────────────────────────────────────────
/** A `place` target names what goes there and where: 'chain:kitchen', 'wrench:living'. */
export const placeOf = (id: string) => { const [what, where] = id.split(':'); return { what: what as 'chain' | 'wrench', where }; };
/** Not Andrei's from 16 °C on (the red door), and never the balcony's: it is not on the hall. */
export const canBoard = (door: string, act: number | undefined) => door !== BALCONY && doors.some((d) => d.id === door) && !(act === 3 && door === RED.door);
/** Does the chain hold this door shut right now? */
export const chainOn = (items: Pick<ItemsView, 'chain'> | undefined, door: string) => items?.chain?.door === door;
/** The bicycle chain: on any door, from the hall or from its room (M-103: one that stands open shuts first). On the climb only on floors 1 to 3; not on the red door, nor on
 *  Bunica's, which has a lock of its own, nor on a bathroom the unicorn keeps locked. */
export function canChain(door: string, scene: Pick<Scene, 'act' | 'stairs' | 'items' | 'lockup'>) {
  const floor = scene.stairs?.floor, puzzle = scene.stairs?.puzzle;
  return canBoard(door, scene.act) && !(door === LOCKUP.room && scene.lockup?.shut) && !chainOn(scene.items, door) && floor !== 0 && floor !== TOP
    && !(door === 'living' && floor !== undefined && floorOf(floor)?.id === 'bunica') && !(door === 'bath' && puzzle?.kind === 'rainbow');
}
const doorPoint = (id: string): Point => { const { x, z, w, d } = doors.find((o) => o.id === id)!.box; return { x: x + w / 2, z: z + d / 2 }; };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ── USE targets ─────────────────────────────────────────────────────────────────────────────────────────────────
/** Furniture to open or shut, items to pick up and (with one picked on the bottom bar) where it goes. */
export function itemTargets(pos: Point, yaw: number, scene: Scene): Target[] {
  const view = scene.items;
  // On the climb the thermostat's carrier searches too (a solo player has nobody else to do it).
  if (!view || scene.carrying && !(scene.stairs && scene.carrying === 'thermostat') || inRed(pos)) return [];
  const out: Target[] = [];
  const room = roomAt(pos);
  const consider = (kind: UseKind, id: string, at: Point, handicap = 0, band?: Band) => {
    if (pastBalcony(pos, at, scene.closed)) return;
    const ranked = rank(pos, yaw, at.x, at.z, handicap);
    if (ranked) out.push({ kind, id, ...tilted(ranked, scene.pitch, band) });
  };
  for (const c of containers) {
    if (c.room !== room || distanceTo(pos, c.box) > ITEMS.reach || throughWall(pos, c.box)) continue;
    // Open, it shuts from left of its middle; its items lie right of it (tester M-027: a piece with an item in the
    // middle could not be shut).
    const open = view.open.includes(c.id);
    // M-042: the padlock on it comes first.
    const puzzle = scene.stairs?.puzzle;
    if (c.id === PADLOCK && puzzle?.kind === 'lock' && !puzzle.open) { consider('lock', c.id, frontPoint(c)); continue; }
    // M-051: Bunica's cabinet is full of things: it is searched, not opened.
    if (c.id === SEARCHED && puzzle?.kind === 'adverts' && scene.stairs?.done === undefined) { consider('search', c.id, frontPoint(c)); continue; }
    consider('open', c.id, open ? shutPoint(c) : frontPoint(c), .05, [c.low, c.high]);
  }
  for (const thing of view.things) {
    // A full bag takes nothing more: no pick target (USE then shuts the piece).
    if (scene.full || thing.thrown || thing.in && !view.open.includes(thing.in)) continue;
    const spot = { x: thing.x, z: thing.z, w: 0, d: 0 };
    if (roomAt(thing) !== room || Math.hypot(thing.x - pos.x, thing.z - pos.z) > ITEMS.pickReach || throughWall(pos, spot)) continue;
    // In front of its furniture: it wins over shutting the doors again.
    consider('pick', String(thing.id), thing, -.1, [thing.y, thing.y + .1]);
  }
  // M-044: a page needs no room in the bag. In a narrow piece it lies on an item's spot: then the item goes first, as if
  // there were no page (with a full bag there is nothing to pick, and the page is free).
  for (const page of view.pages ?? []) {
    if (!view.open.includes(page.in) || roomAt(page) !== room || Math.hypot(page.x - pos.x, page.z - pos.z) > ITEMS.pickReach
      || throughWall(pos, { x: page.x, z: page.z, w: 0, d: 0 })) continue;
    const crowded = !scene.full && view.things.some((t) => t.in === page.in && !t.thrown && Math.hypot(t.x - page.x, t.z - page.z) < NOTEBOOK.beside);
    consider('page', String(page.id), page, crowded ? 0 : -.1, [page.y, page.y + .05]);
  }
  const part = scene.selected as ItemKind | undefined;
  // M-110: the wrench, on any radiator of our own flat, open or shut: it goes before the valve and the window above it.
  if (part === 'cheie' && !view.hot && atHome(scene.stairs?.floor, pos)) {
    const heater = heaterInReach(pos);
    if (heater) { const { x, z, w, d } = heater.box; consider('place', 'wrench:' + heater.room, { x: clamp(pos.x, x, x + w), z: clamp(pos.z, z, z + d) }, -1); }
  }
  // M-103: wherever USE would reach the door itself: with the chain in the hand it never just opens or shuts it.
  if (part === 'lant' && !onStairs(pos)) for (const { id } of doorsInReach(pos)) {
    if (canChain(id, scene)) consider('place', 'chain:' + id, doorPoint(id), -1);
  }
  return out;
}

/** M-110: this near to the middle of the picture (radians) a door or a drawer goes before the item in the hand. */
export const STRAIGHT = 10 * Math.PI / 180;
/** Every USE target in front, best first: the flat's own (motion.ts) and M-027's. */
export function allTargets(pos: Point, yaw: number, scene: Scene = {}) {
  const base = targetsInView(pos, yaw, scene);
  if (scene.carrying === 'clothes' || scene.stairs?.walk) return base;
  const all = bestFirst([...base, ...itemTargets(pos, yaw, scene)], scene);
  // M-110: the wrench gives way to a door or a drawer they look at straight, and straighter than at the radiator.
  const [top] = all;
  if (top?.kind !== 'place' || !top.id.startsWith('wrench:')) return all;
  const leaf = all.find((t) => (t.kind === 'door' || t.kind === 'open') && (t.off ?? Infinity) <= Math.min(STRAIGHT, top.off ?? 0));
  return leaf ? [leaf, ...all.filter((t) => t !== leaf)] : all;
}
export const targetWithItems = (pos: Point, yaw: number, scene: Scene = {}) => allTargets(pos, yaw, scene)[0];

/** The fuse box: on the hall wall above the shoe cabinet (where the fuse is kept). `y`: its height. */
export function fusePoint(): Point & { y: number } {
  const b = furniture.find((f) => f.id === 'shoeCabinet')!.box;
  // Above the coats on the hooks (at 1.6 m it was hidden among them).
  return { x: b.x + .03, z: b.z + b.d / 2, y: 2.1 };
}

/** Magazine or mug: what Sebi has in his hands now, as the snapshot has it. */
export function inHands(sebi: SebiSnapshot | undefined, speed: number): 'zara' | 'ceai' | undefined {
  if (!sebi || sebi.away || inRed(sebi)) return undefined;
  if (sebi.state === 'Tea') return 'ceai';
  return sebi.state === 'Distracted' && sebi.lure?.kind === 'zara' && speed < .25 ? 'zara' : undefined;
}
