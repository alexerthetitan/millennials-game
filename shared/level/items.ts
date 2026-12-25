// M-027: openable furniture, the items in it, and the co-op build spots (design "Fun pass" §6–§7, Task 27).
// Pure data and geometry, shared by the server (what is where), the pages (what to draw, what USE does) and tests.
import { AERIAL, ITEMS, KEY, LOCKUP, NOTEBOOK } from '../constants.ts';
import { hinges } from './swing.ts';
import type { ItemsView, UseKind } from '../protocol.ts';
import { BALCONY, doors, furniture, heaters, inRed, landmarks, mountPoint, onStairs, RED, roomAt, type Point, type Rect, type RoomId } from './apartment.ts';
import { centreOf, currentLayout, defaultBox, onLayout, pending, placedBox } from './layout.ts';
import { blocked, distanceTo, pastBalcony, pieceRoom, bestFirst, doorsInReach, rank, targetsInView, throughWall, tilted, type Band, type Scene, type Target } from './motion.ts';
import { floorOf, GRANNY, HOME, PADLOCK, SEARCHED, TOP } from './stairs.ts';

export const ITEM_KINDS = ['zara', 'cupon', 'haine', 'siguranta', 'lanterna', 'ceai',
  'scandura', 'cuie', 'ciocan', 'cheie', 'galeata', 'carpa', 'banda', 'moneda', 'guma', 'ciorapi', 'ulei', 'foarfeca'] as const;
/** M-032: one per floor of the climb, used back home. They are not in the flat at the start. */
export const FLOOR_ITEMS = ['papuci', 'boiler'] as const;
/** M-054: what lies in the cupboards of floors 1 to 3 (two of them each, stairs.ts): of use there and at home, once. */
export const FINDS = ['sclipici', 'tort', 'dulceata', 'facalet', 'spray', 'lant'] as const;
export type ItemKind = typeof ITEM_KINDS[number] | typeof FLOOR_ITEMS[number] | typeof FINDS[number];

/** The small icon on the bottom bar and over the item in the flat. */
export const ICONS: Record<ItemKind, string> = {
  zara: '📰', cupon: '🎟️', haine: '👕', siguranta: '🔌', lanterna: '🔦', ceai: '🍵',
  scandura: '🪵', cuie: '📌', ciocan: '🔨', cheie: '🔧', galeata: '🪣', carpa: '🧽', banda: '🩹', moneda: '🪙',
  guma: '🍬', ciorapi: '🧦', ulei: '🫗', foarfeca: '✂️',
  papuci: '🥿', boiler: '🗝️',
  sclipici: '✨', tort: '🎂', dulceata: '🍓', facalet: '🥖', spray: '🧴', lant: '⛓️',
};

/** How a piece opens: doors swing on a hinge, a drawer slides out, a box's lid lifts. */
export type Style = 'doors' | 'drawer' | 'box';
export interface Container {
  id: string;
  /** M-100: the furniture it is part of, where that is not all of it: a bank of drawers of a long unit. */
  piece?: string;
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
  /** M-100: its leaf hangs at the far end of that side (both leaves with a modelled `front` hang on the right): what is inside
   *  keeps to the near end, and USE shuts it by the leaf. */
  flip?: true;
}

/** M-075: the balcony's stack: its top carton is taped until somebody opens it. */
export const CARTON = 'balconyBoxes';
/** M-100: `cut`: the part of the piece that really opens (its drawers, as modelled, where the piece stands without a layout):
 *  USE, the outline and what lies inside keep to it. */
/** `front`: as modelled; it turns with the piece. */
const OPENABLE: { id: string; piece?: string; style: Style; low: number; high: number; front?: Point; cut?: Rect }[] = [
  { id: 'fridge', style: 'doors', low: .9, high: 1.6, front: { x: 0, z: 1 } },
  { id: 'kitchenCounter', piece: 'kitchenCounter', style: 'drawer', low: .62, high: .82, cut: { x: 10.135, z: 6.667, w: .6, d: .485 } },
  // Its own front: it stands with more than one side free, and the door swung into it (M-100).
  { id: 'washingMachine', style: 'doors', low: .2, high: .6, front: { x: 0, z: 1 } },
  { id: 'shoeCabinet', style: 'doors', low: .2, high: .9 },
  { id: 'shoeCabinet2', style: 'doors', low: .2, high: .9 },
  { id: 'sebiDresser', style: 'drawer', low: .5, high: .72 },
  { id: 'sebiNightstand', style: 'drawer', low: .3, high: .45 },
  // The compartment over the PC: its front stands back from the desk's top (props.ts builds the drawer, the model has none).
  { id: 'livingDesk', piece: 'livingDesk', style: 'drawer', low: .52, high: .72, cut: { x: 8.285, z: .121, w: .404, d: .495 } },
  { id: 'livingTvUnit', piece: 'livingTvUnit', style: 'drawer', low: .15, high: .4, cut: { x: 9.115, z: 4.288, w: .59, d: .394 } },
  { id: 'livingTvUnitRight', piece: 'livingTvUnit', style: 'drawer', low: .15, high: .4, cut: { x: 10.325, z: 4.288, w: .59, d: .394 } },
  { id: 'gamingDesk', piece: 'gamingDesk', style: 'drawer', low: .55, high: .7, cut: { x: 4.606, z: 10.85, w: .591, d: .42 } },
  // Their east side faces the balcony wall: opened from the north end, the way in.
  { id: CARTON, style: 'box', low: .9, high: 1.15, front: { x: 0, z: -1 } },
];
/** M-100: these two take turns: the fridge is open only while this door is shut. */
export const FRIDGE = 'fridge', FRIDGE_DOOR = 'kitchen';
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

/** How far the layout turned a piece, degrees. */
function turnOf(id: string) {
  const entry = currentLayout()?.pieces.find((piece) => piece.id === id);
  return entry && pending(entry, centreOf(defaultBox(id)!)) ? entry.rot : 0;
}
/** A modelled front, turned with its piece, to the nearest side. */
function turned(front: Point, id: string): Point {
  const a = turnOf(id) * Math.PI / 180, x = front.x * Math.cos(a) + front.z * Math.sin(a), z = front.z * Math.cos(a) - front.x * Math.sin(a);
  return Math.abs(x) > Math.abs(z) ? { x: Math.sign(x), z: 0 } : { x: 0, z: Math.sign(z) };
}
/** Where `cut` of a piece is now: moved and turned with it. */
function cutOf(id: string, box: Rect, cut: Rect): Rect {
  const was = defaultBox(id)!, rot = turnOf(id), a = rot * Math.PI / 180;
  const from = centreOf(was), now = centreOf(box), at = centreOf(cut), dx = at.x - from.x, dz = at.z - from.z;
  return placedBox(cut, { x: now.x + dx * Math.cos(a) + dz * Math.sin(a), z: now.z - dx * Math.sin(a) + dz * Math.cos(a) }, rot);
}

export const containers: Container[] = [];
function fillContainers() {
  containers.length = 0;
  for (const { cut, ...entry } of OPENABLE) {
    const piece = furniture.find((f) => f.id === (entry.piece ?? entry.id));
    if (!piece || piece.hidden) continue;
    const room = pieceRoom(piece.box);
    // In the flat without Xer's layout the cube shelf stands before the washing machine: then any free side.
    const own = entry.front && turned(entry.front, piece.id);
    const front = own && (entry.style === 'box' || spanOf(piece.box, own, room)) ? own : frontOf(piece.box, room);
    const box = cut ? cutOf(piece.id, piece.box, cut) : piece.box;
    containers.push({ ...entry, box, room, front, span: spanOf(box, front, room) ?? [0, 1], ...(entry.style === 'doors' && front === own && front.z - front.x > 0 ? { flip: true as const } : {}) });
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
/** M-100: the fridge's leaf, for who stands in its way: hinged on the right edge of its front. */
function hangFridge() {
  const c = containers.find((it) => it.id === FRIDGE);
  if (!c) { hinges.delete(FRIDGE); return; }
  const { front: out, box } = c, along = { x: -out.z, z: out.x }, half = { x: box.w / 2, z: box.d / 2 };
  hinges.set(FRIDGE, { x: box.x + half.x + (out.x - along.x) * half.x, z: box.z + half.z + (out.z - along.z) * half.z, along, out, length: along.x ? box.w : box.d, max: 110 * Math.PI / 180, tuck: 0 });
}
const refill = () => { fillContainers(); hangFridge(); };
refill();
onLayout(refill);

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
  if (c.piece) {
    // M-100: one bank of drawers: over all of it but the end where USE shuts it, every other one further in.
    const f = frontPoint(c, .24 + .7 * (index + .5) / count), deep = index % 2 ? .24 : .12;
    return { x: f.x - n.x * deep, z: f.z - n.z * deep, y: (c.low + c.high) / 2 };
  }
  // Spread over the free stretch right of its middle (at most 0.75 m of it): left of the middle is where USE aims to
  // shut it again (shutPoint), so an item never stands in the way of shutting (tester M-027).
  const [a, b] = c.span, length = n.x !== 0 ? c.box.d : c.box.w;
  const half = Math.min((b - a) / 2, .75 / length), mid = (a + b) / 2;
  const t = mid + .06 / length + ((index + 1) / (count + 1)) * (half - .06 / length);
  // Beside a leaf: from the middle on, clear of it (a porthole is narrow).
  const f = frontPoint(c, c.flip ? mid - (.03 + (length < .6 ? .09 : .3) * index / count) / length : t);
  // A hand's breadth in from the front, so it sits in the opening.
  return { x: f.x - n.x * .12, z: f.z - n.z * .12, y: (c.low + c.high) / 2 };
}

/** M-044: where a notebook page shows in an open container: at the far right end of the stretch its items spread over,
 *  past the last of them, so no item moves for it. */
export function pageSlot(c: Container): Point & { y: number } {
  if (!c.piece) return slotIn(c, 1, 1);
  const f = frontPoint(c, .8);
  return { x: f.x - c.front.x * .12, z: f.z - c.front.z * .12, y: (c.low + c.high) / 2 };
}

/** M-044: the pieces a page can lie in: not the small toolbox, nor a room the red door will seal. */
export const pagePlaces = () => containers.filter((c) => c.id !== TOOLBOX && c.room !== RED.door);

/** Where USE aims to shut an open piece: 0.35 m to one side of its middle (seen from the front: right; its items lie
 *  left of it, tester-2 M-027), within its span. */
export function shutPoint(c: Container): Point {
  if (c.piece) return frontPoint(c, .05);
  const [a, b] = c.span, length = c.front.x !== 0 ? c.box.d : c.box.w;
  const mid = (a + b) / 2;
  return frontPoint(c, c.flip ? Math.min(b, mid + .35 / length) : Math.max(a, mid - .35 / length));
}

/** Where items lie loose at the start (on top of a piece, not inside). */
const ON_TOP: Record<string, { piece: string; y: number }> = {
  coffeeTable: { piece: 'coffeeTable', y: .47 },
  livingSofa: { piece: 'livingSofa', y: .5 },
  // M-042: only for a floor of the climb (the unicorns' slippers).
  bathToilet: { piece: 'bathToilet', y: .44 },
};

/** Each item's places: one is picked per round (the little shuffle), the first is the usual one. A place is a
 *  container id, or a piece the item lies on top of. Every build's parts sit in different rooms. */
export const SPAWNS: Record<typeof ITEM_KINDS[number], readonly string[]> = {
  zara: ['coffeeTable', 'livingSofa'],
  cupon: ['gamingDesk', 'livingDesk'],
  haine: ['sebiDresser'],
  siguranta: ['shoeCabinet'],
  lanterna: ['gamingDesk', 'shoeCabinet'],
  ceai: ['kitchenCounter', 'fridge'],
  scandura: ['balconyBoxes'],
  cuie: ['livingDesk', 'livingTvUnit'],
  ciocan: [TOOLBOX],
  cheie: ['livingDesk', 'livingTvUnit'],
  galeata: ['balconyBoxes'],
  carpa: ['washingMachine'],
  banda: ['kitchenCounter', 'fridge'],
  moneda: ['livingTvUnitRight', 'livingTvUnit'],
  guma: ['sebiNightstand'],
  ciorapi: ['sebiDresser', 'sebiNightstand'],
  ulei: ['kitchenCounter', 'fridge'],
  foarfeca: ['kitchenCounter', 'livingTvUnitRight'],
};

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

// ── Co-op builds ────────────────────────────────────────────────────────────────────────────────────────────────
export type BuildId = 'barricade' | 'bleed' | 'jam' | 'trap';
/** The parts in order. The spot only ever shows how many are in ("1/3"), never what comes next. */
export const RECIPES: Record<BuildId, readonly (typeof ITEM_KINDS[number])[]> = {
  barricade: ['scandura', 'cuie', 'ciocan'],
  bleed: ['cheie', 'galeata', 'carpa'],
  jam: ['moneda', 'guma', 'banda'],
  trap: ['ciorapi', 'ulei'],
};
export const BUILDS = Object.keys(RECIPES) as BuildId[];
/** M-054: only a build's parts get PLACE; `fits`: this build's recipe holds it. */
export const fits = (build: BuildId, kind: ItemKind) => (RECIPES[build] as readonly ItemKind[]).includes(kind);
export const isPart = (kind: ItemKind) => BUILDS.some((id) => fits(id, kind));
/** M-054: a barricade goes on any door of the flat, from the hall. Its USE target names the door: 'barricade:kitchen'. */
export const placeId = (build: BuildId, door?: string) => door ? build + ':' + door : build;
export const placeOf = (id: string) => { const [build, door] = id.split(':'); return { build: build as BuildId | 'chain', door }; };
/** Not Andrei's from 16 °C on (the red door), and never the balcony's: it is not on the hall. */
export const canBoard = (door: string, act: number | undefined) => door !== BALCONY && doors.some((d) => d.id === door) && !(act === 3 && door === RED.door);
/** What holds this door shut right now. */
export function shutBy(items: Pick<ItemsView, 'builds' | 'chain'> | undefined, door: string): 'boards' | 'chain' | undefined {
  if (items?.chain?.door === door) return 'chain';
  return items?.builds.some((b) => b.id === 'barricade' && b.door === door && b.until !== undefined && !b.done) ? 'boards' : undefined;
}
/** The bicycle chain: on any door, from the hall or from its room (M-103: one that stands open shuts first). On the climb only on floors 1 to 3; not on the red door, nor on
 *  Bunica's, which has a lock of its own, nor on a bathroom the unicorn keeps locked. */
export function canChain(door: string, scene: Pick<Scene, 'act' | 'stairs' | 'items' | 'lockup'>) {
  const floor = scene.stairs?.floor, puzzle = scene.stairs?.puzzle;
  return canBoard(door, scene.act) && !(door === LOCKUP.room && scene.lockup?.shut) && !shutBy(scene.items, door) && floor !== 0 && floor !== TOP
    && !(door === 'living' && floor !== undefined && floorOf(floor)?.id === 'bunica') && !(door === 'bath' && puzzle?.kind === 'lamp');
}
/** The radiator a bleed works on. */
export const BLEED_ROOM: RoomId = 'living';
/** The window the trap goes under. */
export const TRAP_ROOM: RoomId = 'living';

/** Where a build spot is; a barricade is at its `door`. The jam follows the thermostat (its wall `statRoom`). */
export function buildPoint(id: BuildId, statRoom: string = 'sebi', mount?: (room: RoomId) => Point, door = 'gaming'): Point {
  if (id === 'barricade') {
    const d = doors.find((other) => other.id === door)!.box;
    return { x: d.x + d.w / 2, z: d.z + d.d / 2 };
  }
  if (id === 'bleed') {
    const h = heaters.find((r) => r.room === BLEED_ROOM)!;
    // M-054: at its far end, where the valve is: at least 0.8 m from the trap under the window's middle.
    const c = { x: h.box.x + h.box.w / 2, z: h.box.z + h.box.d / 2 };
    const end = h.normal.x ? { x: c.x, z: h.box.z + h.box.d - .04 } : { x: h.box.x + h.box.w - .04, z: c.z };
    return { x: end.x + h.normal.x * .1, z: end.z + h.normal.z * .1 };
  }
  if (id === 'trap') return { x: landmarks.airLiving.x, z: landmarks.airLiving.z };
  return mount ? mount(statRoom as RoomId) : landmarks.thermostat;
}
/** Height of the "N/3" label over a spot. */
export const BUILD_HEIGHT: Record<BuildId, number> = { barricade: 1.3, bleed: .9, jam: 1.75, trap: .35 };

// ── USE targets ─────────────────────────────────────────────────────────────────────────────────────────────────
/** M-119: near enough to the aerial to hold it; which way they look does not matter once they have it. */
export const AERIAL_ID = GRANNY.aerial;
export function atAerial(pos: Point, more = 0) {
  const { set } = GRANNY;
  return distanceTo(pos, set.box) <= AERIAL.reach + more && (pos.x - set.x) * Math.sin(set.yaw) + (pos.z - set.z) * Math.cos(set.yaw) < .4 + more;
}
/** Furniture to open or shut, items to pick up and (with an item picked on the bottom bar) build spots. */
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
  // M-051: Bunica's cabinet is full of things: it is searched, not opened, anywhere along it.
  const searching = scene.stairs?.puzzle?.kind === 'adverts' && scene.stairs.done === undefined ? containerById(SEARCHED) : undefined;
  if (searching?.room === room) {
    const { box } = furniture.find((f) => f.id === searching.piece)!, n = searching.front;
    const at = n.x !== 0 ? { x: box.x + (n.x > 0 ? box.w : 0), z: Math.max(box.z + .1, Math.min(box.z + box.d - .1, pos.z)) }
      : { x: Math.max(box.x + .1, Math.min(box.x + box.w - .1, pos.x)), z: box.z + (n.z > 0 ? box.d : 0) };
    if (distanceTo(pos, box) <= ITEMS.reach && !throughWall(pos, box)) consider('search', searching.id, at);
  }
  for (const c of containers) {
    if (searching && c.piece === searching.piece) continue;
    if (c.room !== room || distanceTo(pos, c.box) > ITEMS.reach || throughWall(pos, c.box)) continue;
    // Open, it shuts from left of its middle; its items lie right of it (tester M-027: a piece with an item in the
    // middle could not be shut).
    const open = view.open.includes(c.id);
    // M-042: the padlock on it comes first.
    const puzzle = scene.stairs?.puzzle;
    if (c.id === PADLOCK && puzzle?.kind === 'lock' && !puzzle.open) { consider('lock', c.id, frontPoint(c)); continue; }
    // M-051, M-119: Bunica's cabinet is locked: its key is on the string.
    if (c.id === SEARCHED && puzzle?.kind === 'adverts' && scene.stairs?.done === undefined) { consider('search', c.id, frontPoint(c)); continue; }
    consider('open', c.id, open ? shutPoint(c) : frontPoint(c), .05, [c.low, c.high]);
  }
  // M-119: the aerial, from beside or behind the set (in front they would stand in her picture), and the string on the arm of her chair.
  const show = scene.stairs?.puzzle;
  if (room === 'living' && show?.kind === 'adverts' && show.tv === 'show' && scene.stairs!.done === undefined && show.granny.act === 'sit') {
    const { set, string } = GRANNY;
    if (atAerial(pos)) consider('aerial', AERIAL_ID, set, -.1);
    if (show.key.out === undefined && Math.hypot(string.arm.x - pos.x, string.arm.z - pos.z) <= KEY.reach) consider('string', string.id, string.arm, -.15);
  }
  // M-100: the fridge's leaf sends whoever opens it a step back: what is inside is in reach wherever the fridge itself is.
  const inReach = (at: Point, within?: string) => Math.hypot(at.x - pos.x, at.z - pos.z) <= ITEMS.pickReach
    || within === FRIDGE && distanceTo(pos, containerById(FRIDGE)!.box) <= ITEMS.reach;
  for (const thing of view.things) {
    // A full bag takes nothing more: no pick target (USE then shuts the piece).
    if (scene.full || thing.thrown || thing.in && !view.open.includes(thing.in)) continue;
    const spot = { x: thing.x, z: thing.z, w: 0, d: 0 };
    if (roomAt(thing) !== room || !inReach(thing, thing.in) || throughWall(pos, spot)) continue;
    // In front of its furniture: it wins over shutting the doors again.
    consider('pick', String(thing.id), thing, -.1, [thing.y, thing.y + .1]);
  }
  // M-044: a page needs no room in the bag. In a narrow piece it lies on an item's spot: then the item goes first, as if
  // there were no page (with a full bag there is nothing to pick, and the page is free).
  for (const page of view.pages ?? []) {
    if (!view.open.includes(page.in) || roomAt(page) !== room || !inReach(page, page.in)
      || throughWall(pos, { x: page.x, z: page.z, w: 0, d: 0 })) continue;
    const crowded = !scene.full && view.things.some((t) => t.in === page.in && !t.thrown && Math.hypot(t.x - page.x, t.z - page.z) < NOTEBOOK.beside);
    consider('page', String(page.id), page, crowded ? 0 : -.1, [page.y, page.y + .05]);
  }
  // M-032: the build spots are at home, not on the floors.
  // M-054: only a part gets PLACE, and the spot whose recipe holds it goes first, however near another one is.
  const part = scene.selected as ItemKind | undefined;
  if (part && isPart(part) && !(scene.stairs && scene.stairs.floor < HOME)) {
    const spots: { id: string; build: BuildId; at: Point }[] = [];
    const reach = (id: string, build: BuildId, at: Point) => {
      if (Math.hypot(at.x - pos.x, at.z - pos.z) <= ITEMS.buildReach && !throughWall(pos, { x: at.x, z: at.z, w: 0, d: 0 })) spots.push({ id, build, at });
    };
    for (const build of view.builds) {
      // Done, or working right now (a barricade holding, a jam running, a trap set): nothing more goes in.
      if (build.done || build.until !== undefined) continue;
      if (build.id === 'barricade') {
        // On the hall side only. One of its parts: at every door (the first one picks it; after that the others say so).
        // Any other part only fails where the boards already are.
        if (room === 'hall') for (const { id } of doors) if (canBoard(id, scene.act) && (fits('barricade', part) || build.door === id)) reach(placeId('barricade', id), 'barricade', buildPoint('barricade', undefined, undefined, id));
        continue;
      }
      const at = buildPoint(build.id, scene.heat?.thermostat?.room, mountPoint);
      if (roomAt(at) === room || build.id === 'jam') reach(build.id, build.id, at);
    }
    const placed = spots.flatMap(({ id, build, at }) => {
      const mine = fits(build, part);
      const ranked = rank(pos, yaw, at.x, at.z, mine ? -1 : -.2);
      return ranked ? [{ mine, target: { kind: 'place' as const, id, ...ranked } }] : [];
    });
    const mine = placed.filter((p) => p.mine);
    out.push(...(mine.length ? mine : placed).map((p) => p.target));
  }
  // M-103: wherever USE would reach the door itself: with the chain in the hand it never just opens or shuts it.
  if (part === 'lant' && !onStairs(pos)) for (const { id } of doorsInReach(pos)) {
    if (canChain(id, scene)) consider('place', 'chain:' + id, buildPoint('barricade', undefined, undefined, id), -1);
  }
  return out;
}

/** Every USE target in front, best first: the flat's own (motion.ts) and M-027's. */
export function allTargets(pos: Point, yaw: number, scene: Scene = {}) {
  const base = targetsInView(pos, yaw, scene);
  if (scene.carrying === 'clothes' || scene.stairs?.walk) return base;
  return bestFirst([...base, ...itemTargets(pos, yaw, scene)], scene);
}
export const targetWithItems = (pos: Point, yaw: number, scene: Scene = {}) => allTargets(pos, yaw, scene)[0];

/** The fuse box: on the hall wall above the shoe cabinet (where the fuse is kept). `y`: its height. */
export function fusePoint(): Point & { y: number } {
  const b = furniture.find((f) => f.id === 'shoeCabinet')!.box;
  // Above the coats on the hooks (at 1.6 m it was hidden among them).
  return { x: b.x + .03, z: b.z + b.d / 2, y: 2.1 };
}
