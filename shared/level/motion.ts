import type { UseKind } from '../protocol.ts';
import { EYE_HEIGHT, HEAT, HIDE, ITEMS, LAMP, LECTURE, LURE, REDROOM, ROUND, SANTAS, SEBI_TV, STAIRS } from '../constants.ts';
import { ANOMALIES, atHome, CELLAR, DRUNKARD, TOP, VISITORS } from './stairs.ts';
import { downstairs, isBelow, STREET } from '../santas/story.ts';
import { LIFT, LIFT_SCENE, talkPoint } from '../adita/story.ts';
import { ANVIL, FINALE } from '../finale.ts';
import { BALCONY, CASE_DOWN, CURTAIN_TORN, SHOVED, TABLE_SHOVED, CLOTHES_FROM, DOOR_ROOMS, doors, FRONT_OPEN, NO_BALCONY, NO_DOORS, fromRed, FRIDGE_DOWN, FRIDGE_LIES, frontDoor, laneGates, landingWalls, wellWalls, onStairs, stairPoints, furniture, heaters, inRed, landmarks, mounts, RED, roomAt, rooms, SEBI_SCREEN, stepHeight, livingScreen, taps, toRed, walls, windows,
  type Point, type Rect, type RoomId } from './apartment.ts';
import { inSweep, openLeaves } from './swing.ts';
import { handlePlace, LAMP_DOOR, lampSpot } from './lamp.ts';
import { nooks, redPoints } from './red.ts';
import { RED_KEY } from '../rhythm.ts';
import type { ItemsView, RedState, StairsView } from '../protocol.ts';
import { onCamera } from './cameras.ts';
import { centreOf, currentLayout, onLayout } from './layout.ts';

export const RADIUS = .18;
const thermostat = furniture.find((piece) => piece.kind === 'thermostat')!.box;
// Rebuilt in place when a furniture layout is applied (the boxes are the furniture's own objects, so a moved piece
// is already where it stands; a hidden one leaves the list).
export const solids: Rect[] = [];
const fillSolids = () => solids.splice(0, solids.length, ...walls.filter((wall) => wall !== frontDoor), ...landingWalls.slice(0, 3), ...wellWalls, ...furniture.filter((piece) => piece.solid && !piece.hidden).map((piece) => piece.box));
fillSolids();
const table = furniture.find((piece) => piece.id === 'coffeeTable')!;
/** M-131: where the coffee table stands once it has been kicked. */
export const shovedTable = (): Rect => ({ ...table.box, x: table.box.x + SHOVED.x, z: table.box.z + SHOVED.z });
const upright = furniture.find((piece) => piece.id === 'gamingBookcase')!;
/** M-145: the gaming room's bookcase stands where its scene was filmed (not so in a flat arranged otherwise: then there is no scene). */
export const caseStands = () => !upright.hidden && Math.abs(upright.box.x - 3) <= .05 && Math.abs(upright.box.z + upright.box.d - 9.13) <= .05;
/** The bookcase on its face: what it covers then. It lies as low as a bench and shuts off the window's side of the
 *  room (wardrobe, bed, radiator), so nobody is stopped by it: they step up on it and down again. */
export const caseLies = (): Rect => { const { x, z, w, d } = upright.box; return { x, z: z + d, w, d: 1.9 }; };
/** All of its height to just past its edge, then down in one step: the foot behind the body is over the shelves till then. Who stands beside it (besideCase) stands on the floor. */
const EDGE = [.06, .28];
/** Metres the floor is higher for somebody at `at`: up in half a step, on its back, down in half a step. */
export function onCase(at: Point, closed: readonly string[]) {
  if (!closed.includes(CASE_DOWN) || upright.hidden) return 0;
  const box = caseLies(), out = distanceTo(at, box);
  if (out > EDGE[1]) return 0;
  const deep = out || -Math.min(at.x - box.x, box.x + box.w - at.x, at.z - box.z, box.z + box.d - at.z), u = clamp((EDGE[1] - deep) / (EDGE[1] - EDGE[0]), 0, 1);
  return u * u * (3 - 2 * u) * (.39 + .07 * clamp(at.z - box.z, 0, box.d));
}
/** The floor under a foot: the steps, and what lies on them. */
export const footing = (at: Point, closed: readonly string[]) => stepHeight(at) + onCase(at, closed);
/** What stood where it falls lies beside it then: the nearest free floor clear of it. */
export function besideCase(at: Point, closed: string[]): Point {
  const { x, z, w, d } = caseLies(), off = RADIUS + .06;
  if (distanceTo(at, caseLies()) >= off) return { x: at.x, z: at.z };
  const ways = [{ x: x - off, z: at.z }, { x: x + w + off, z: at.z }, { x: at.x, z: z - off }, { x: at.x, z: z + d + off }].filter((p) => !blocked(p, closed))
    .sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
  return ways[0] ?? freeNear(at, closed);
}
/** The same with what has moved for good since the round began (FALLEN) where it is now: the table, the bookcase, both. */
let kicked = shovedTable();
const MOVED: Record<'table' | 'case' | 'both', Rect[]> = { table: [], case: [], both: [] };
function fillMoved() {
  kicked = shovedTable();
  const shoved = (boxes: Rect[]) => boxes.map((box) => box === table.box ? kicked : box), open = solids.filter((box) => box !== upright.box);
  for (const [name, boxes] of [['table', shoved(solids)], ['case', open], ['both', shoved(open)]] as const) MOVED[name].splice(0, MOVED[name].length, ...boxes);
}
fillMoved();
export const solidsIn = (closed: readonly string[]) => {
  const down = closed.includes(CASE_DOWN), away = closed.includes(TABLE_SHOVED);
  return down && away ? MOVED.both : down ? MOVED.case : away ? MOVED.table : solids;
};
const clamp = (n: number, a: number, b: number) => Math.min(Math.max(a, n), b);
export function distanceTo({ x, z }: Point, r: Rect) {
  return Math.hypot(x - clamp(x, r.x, r.x + r.w), z - clamp(z, r.z, r.z + r.d));
}

/** In the way only while it is in the round's `closed` list. */
const LYING: readonly { id: string; box: Rect }[] = [...VISITORS, DRUNKARD, CELLAR, { id: FRIDGE_DOWN, box: FRIDGE_LIES }];
/** The red room: its door shut, its balcony's open and only a picture. */
const RED_DOORS = ['sebi', NO_BALCONY];

/** `room`: metres kept from everything. `over`: only what is higher than this (a head goes over a table, not through a wardrobe). */
export function blocked(at: Point, closed: string[], room = RADIUS, over = 0): boolean {
  // The red room: Sebi's room again, with its door shut for good (the way out is USE on that door).
  if (inRed(at)) return roomAt(fromRed(at)) !== 'sebi' || blocked(fromRed(at), RED_DOORS, room, over);
  return solidsIn(closed).some((box) => distanceTo(at, box) < room - 1e-8 && !(over && furniture.some((piece) => piece.box === (box === kicked ? table.box : box) && piece.height <= over)))
    || !closed.includes(FRONT_OPEN) && distanceTo(at, frontDoor) < room - 1e-8
    || laneGates.some(({ id, box }) => !closed.includes(id) && distanceTo(at, box) < room - 1e-8)
    || LYING.some(({ id, box }) => closed.includes(id) && distanceTo(at, box) < room - 1e-8)
    || !closed.includes(NO_DOORS) && doors.some((door) => solidLeaf(door.id, closed) && distanceTo(at, leafBox(door, closed)) < room - 1e-8);
}
const solidLeaf = (id: string, closed: readonly string[]) => id !== BALCONY || !closed.includes(NO_BALCONY);
const balcony = doors.find((door) => door.id === BALCONY)!.box;
/** M-075: is the balcony's door shut between the two? Both its sides are Sebi's room, so "the same room" does not say it. */
export const pastBalcony = (a: Point, b: Point, closed: readonly string[] = []) => closed.includes(BALCONY) && crosses(a, b, balcony);
/** Where a door's leaf stands: in its opening, or beside it when open. */
const leafBox = (door: typeof doors[number], closed: readonly string[]): Rect => closed.includes(door.id) ? door.box : openLeaves.get(door.id)!;

/** Where somebody standing in the way of a door's leaf steps to while it swings: the nearest free floor of the room
 *  out of its reach, in a straight walk. Undefined when there is none (the door cannot shut on them). */
export function stepAside(id: string, at: Point, closed: string[], others: readonly Point[] = []): Point | undefined {
  const free = (p: Point) => !inSweep(id, p, RADIUS) && roomAt(p) === roomAt(at) && !pastBalcony(at, p, closed) && !blocked(p, closed)
    && !solidsIn(closed).some((box) => crosses(at, p, box)) && others.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= 2 * RADIUS);
  for (let r = .05; r <= 1.2; r += .05) {
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 2 * Math.PI, p = { x: at.x + r * Math.cos(a), z: at.z + r * Math.sin(a) };
      if (free(p)) return p;
    }
  }
  return undefined;
}

/** The nearest free floor to `at` (rings of 5 cm, up to 3 m), on the same side of the red-room line; `at` itself
 *  when it is free or nothing is. For a pose a new furniture layout has put inside a piece (M-025 step 0). */
export function freeNear(at: Point, closed: string[]): Point {
  if (!blocked(at, closed)) return { x: at.x, z: at.z };
  for (let ring = 1; ring <= 60; ring++) {
    const r = ring * .05, steps = Math.max(8, Math.round(2 * Math.PI * r / .05));
    for (let i = 0; i < steps; i++) {
      const a = i / steps * 2 * Math.PI;
      const p = { x: Math.round((at.x + r * Math.cos(a)) * 1000) / 1000, z: Math.round((at.z + r * Math.sin(a)) * 1000) / 1000 };
      if (inRed(p) === inRed(at) && onStairs(p) === onStairs(at) && !blocked(p, closed)) return p;
    }
  }
  return { x: at.x, z: at.z };
}

// Upright capsules never jump. Their horizontal section is a circle at every blocking surface.
function slide(point: Point, r: Rect) {
  const x = point.x - clamp(point.x, r.x, r.x + r.w);
  const z = point.z - clamp(point.z, r.z, r.z + r.d);
  const d2 = x * x + z * z;
  if (d2 >= RADIUS * RADIUS || d2 === 0) return;
  const scale = RADIUS / Math.sqrt(d2) - 1;
  point.x += x * scale;
  point.z += z * scale;
}

/** M-067: metres of free floor from `at` in a straight line the way `yaw` looks, `most` of them at most. */
export function freeAlong(at: Point, yaw: number, most: number, closed: string[], room = RADIUS, over = 0) {
  for (let d = .05; d < most + .049; d += .05) {
    if (blocked({ x: at.x - Math.sin(yaw) * Math.min(d, most), z: at.z - Math.cos(yaw) * Math.min(d, most) }, closed, room, over)) return Math.max(0, d - .05);
  }
  return most;
}

export function move(pos: Point, dx: number, dz: number, closed: string[]): Point {
  if (!inRed(pos)) return walk(pos, dx, dz, closed);
  const to = walk(fromRed(pos), dx, dz, RED_DOORS);
  return roomAt(to) === 'sebi' ? toRed(to) : { x: pos.x, z: pos.z };
}

function walk(pos: Point, dx: number, dz: number, closed: string[]): Point {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (RADIUS / 2)));
  let current = { x: pos.x, z: pos.z };
  for (let i = 0; i < steps; i++) {
    const next = { x: current.x + dx / steps, z: current.z + dz / steps };
    for (let pass = 0; pass < 3; pass++) {
      for (const box of solidsIn(closed)) slide(next, box);
      if (!closed.includes(FRONT_OPEN)) slide(next, frontDoor);
      for (const { id, box } of laneGates) if (!closed.includes(id)) slide(next, box);
      for (const { id, box } of LYING) if (closed.includes(id)) slide(next, box);
      if (!closed.includes(NO_DOORS)) for (const door of doors) if (solidLeaf(door.id, closed)) slide(next, leafBox(door, closed));
    }
    if (!blocked(next, closed)) current = next;
  }
  return current;
}

const tub = furniture.find((piece) => piece.id === 'bathtub')!;
/** M-080: behind the shower curtain (its box is the tub's, so it follows the layout) and behind Sebi's curtain south of the balcony door. */
const curtains = [
  { ...tub, id: 'bathCurtain', kind: 'curtain' as const },
  { id: 'sebiCurtain', kind: 'curtain' as const, box: { x: 1, z: 2.4, w: .3, d: .5 }, height: 2.3, solid: false, hidden: false },
];
/** Beds you can crawl under, wardrobes you can climb into, curtains you can stand behind. */
const hideable = () => [...furniture.filter((piece) => (piece.kind === 'bed' || piece.kind === 'wardrobe') && !piece.hidden),
  ...curtains.filter((spot) => spot.id !== 'bathCurtain' || !tub.hidden)];
export const hideSpots = [...hideable()];
/** It still covers somebody: a curtain he has torn down does not. */
export const covers = (id: string, closed: readonly string[] = []) => id !== 'sebiCurtain' || !closed.includes(CURTAIN_TORN);

/** Where to aim at the tub: at its taps for the water, at the curtain's half to hide (metres along it from its middle). */
const AIM = { tap: -.75, curtain: .3 } as const;
function onTub(along: number): Point {
  const at = centreOf(tub.box), turn = (currentLayout()?.pieces.find((piece) => piece.id === tub.id)?.rot ?? 0) * Math.PI / 180;
  return { x: at.x + along * Math.cos(turn), z: at.z - along * Math.sin(turn) };
}

// Only from the same room and with no wall in between (rooms share walls; the hall has a wall inside it).
export const spotRoom = new Map<string, RoomId>();
const fillSpotRooms = () => {
  spotRoom.clear();
  for (const spot of hideSpots) spotRoom.set(spot.id, roomAt({ x: spot.box.x + spot.box.w / 2, z: spot.box.z + spot.box.d / 2 }));
};
fillSpotRooms();
onLayout(() => {
  fillSolids();
  fillMoved();
  hideSpots.splice(0, hideSpots.length, ...hideable());
  fillSpotRooms();
});

export function canHide(pos: Point, id: string) {
  const spot = hideSpots.find((piece) => piece.id === id);
  if (!spot || distanceTo(pos, spot.box) > HIDE.reach || spotRoom.get(id) !== roomAt(pos)) return false;
  // One room can have a wall inside it (the hall's dividing wall runs beside the built-in wardrobe).
  return !throughWall(pos, spot.box) && !behindIt(id, pos);
}
/** The balcony belongs to Sebi's room: his curtain is hung, entered and left on the room's side only. */
const behindIt = (id: string, at: Point) => id === 'sebiCurtain' && at.x < balcony.x + balcony.w;

/** Where a player comes out of a hiding spot (M-021): the spot they crawled in from when it is still free, else the
 *  nearest free floor in reach of the spot, on its side of the walls, clear of everyone else and in the room camera's
 *  picture, so they never come out inside furniture, a closed door, another player or a camera blind spot. */
export function exitSpot(id: string, from: Point, others: readonly Point[], closed: string[]): Point {
  const spot = hideSpots.find((piece) => piece.id === id);
  if (!spot) return from;
  const room = spotRoom.get(id)!;
  const free = (at: Point) => !blocked(at, closed) && roomAt(at) === room && onCamera(room, at)
    && distanceTo(at, spot.box) <= HIDE.reach && !throughWall(at, spot.box) && !behindIt(id, at)
    && others.every((other) => Math.hypot(other.x - at.x, other.z - at.z) >= 2 * RADIUS);
  if (free(from)) return { x: from.x, z: from.z };
  const b = spot.box, step = .05, cells: Point[] = [];
  for (let x = b.x - HIDE.reach; x <= b.x + b.w + HIDE.reach; x += step) {
    for (let z = b.z - HIDE.reach; z <= b.z + b.d + HIDE.reach; z += step) {
      const at = { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 };
      if (free(at)) cells.push(at);
    }
  }
  const near = (at: Point) => Math.hypot(at.x - from.x, at.z - from.z);
  // No free cell at all (the spot boxed in by players): stay put rather than jump through furniture.
  return cells.sort((a, c) => near(a) - near(c))[0] ?? { x: from.x, z: from.z };
}

/** Where Sebi stands to look into a hiding spot: free floor in reach of it, nearest to where he comes from. */
export function standSpot(id: string, from: Point): Point {
  return exitSpot(id, from, [], []);
}

/** What the USE targets depend on besides the pose: the round's state, from the snapshot. */
export interface Scene {
  /** Rooms whose window is open (only an open window can be used: USE closes it). */
  windows?: readonly string[];
  /** Where Sebi stands, when a player may walk up and talk to him ("Ia-l la vorbă"). */
  sebi?: Point;
  /** The doors that are shut. */
  closed?: readonly string[];
  /** M-055: Baia 2 is somebody's prison: no chain on it (M-103). */
  lockup?: { shut?: true };
  /** M-129: somebody has their arm in this piece: nobody else gets at it, nor at what lies in it. */
  busy?: string;
  /** 3 in the horror act: Andrei's door is the red door, and the thermostat is wherever `red` says. */
  act?: number;
  red?: Pick<RedState, 'thermostat' | 'at' | 'hits' | 'searched' | 'hammer' | 'end' | 'broken'> & Partial<Pick<RedState, 'locked' | 'key' | 'burns'>>;
  /** Whose view this is. */
  me?: string;
  /** What this player carries: with clothes in their arms the only action is to throw them down. */
  carrying?: string;
  /** M-026: open radiators (rooms) and the thermostat (on its wall in `room`, unless carried). Without it every
   *  radiator is closed and the thermostat hangs, on, in Sebi's room. */
  heat?: { open: readonly string[]; thermostat?: { room: string; on: boolean; tape?: number; carried?: boolean; loose?: true; by?: string; at?: Point } };
  /** M-027: furniture, items and builds (shared/level/items.ts adds their targets), and the item picked on the
   *  bottom bar (build spots are targets only with one picked). */
  items?: ItemsView;
  /** M-027: the bag is full (no pick targets). */
  full?: boolean;
  /** M-032: the climb, from the front door opening until the thermostat hangs at home. */
  stairs?: Pick<StairsView, 'floor' | 'gate'> & Partial<Pick<StairsView, 'odd' | 'shut' | 'done' | 'adita' | 'puzzle' | 'lift' | 'walk' | 'santas'>>;
  selected?: string;
  /** M-091: how far up the phone looks (radians); without it the resting tilt. */
  pitch?: number;
  /** M-091: Sebi is after this player. */
  chased?: boolean;
}

/** The thermostat's wall mount in `room` is within reach from pos (same room, no wall in between). */
export function mountInReach(pos: Point, room: string) {
  const mount = mounts[room as RoomId];
  return !!mount && !inRed(pos) && roomAt(pos) === room && distanceTo(pos, mount.box) <= ROUND.reach && !throughWall(pos, mount.box);
}

/** Where Sebi (or a test) stands to reach the thermostat on its wall in `room`: free floor in front of the mount. */
export function mountStand(room: string): Point {
  if (room === 'sebi') return landmarks.thermostat;
  const mount = mounts[room as RoomId];
  return freeNear(approach(mount.box, room as RoomId), []);
}

/** This room's radiator, when it is within reach from pos (a radiator can stand behind a bench: the reach is
 *  generous). */
export function heaterInReach(pos: Point) {
  const id = roomAt(pos);
  if (inRed(pos)) return undefined;
  return heaters.find((h) => h.room === id && distanceTo(pos, h.box) < ('reach' in h ? h.reach : HEAT.reach) && !throughWall(pos, h.box));
}

/** Where to stand at a fixture: 0.4 m off its edge, on the side of the room's middle. */
export function approach(box: Rect, room: RoomId): Point {
  const middle = landmarks.patrol[room];
  const edge = { x: clamp(middle.x, box.x, box.x + box.w), z: clamp(middle.z, box.z, box.z + box.d) };
  const dx = middle.x - edge.x, dz = middle.z - edge.z, k = .4 / (Math.hypot(dx, dz) || 1);
  return { x: edge.x + dx * k, z: edge.z + dz * k };
}

/** The room a piece of furniture stands in. */
export const pieceRoom = (box: Rect) => roomAt({ x: box.x + box.w / 2, z: box.z + box.d / 2 });

/** Sinks and showers within reach, from inside their room. (M-027: Sebi's dresser opens like other furniture; his
 *  clothes are an item in it.) */
export function fixturesInReach(pos: Point) {
  const id = roomAt(pos);
  return furniture.filter((piece) => taps.includes(piece)
    && distanceTo(pos, piece.box) < LURE.reach && pieceRoom(piece.box) === id && !throughWall(pos, piece.box));
}
// The kitchen's window is behind the table and the corner bench: 1.75 m from the nearest free floor.
const WINDOW_REACH = 2.3;
/** Sebi's dresser, under his TV. */
const dresser = furniture.find((piece) => piece.id === CLOTHES_FROM)!, tvUnit = furniture.find((piece) => piece.id === 'livingTvUnit')!;

/** The open window of this room within reach (furniture stands under most windows, so the reach is generous). */
export function windowInReach(pos: Point, open: readonly string[] = []) {
  const id = roomAt(pos);
  return windows.find((w) => w.room === id && open.includes(w.room) && distanceTo(pos, w.box) < WINDOW_REACH);
}

/** Is there a wall between pos and the nearest point of r? */
export function throughWall(pos: Point, r: Rect) {
  const end = { x: clamp(pos.x, r.x, r.x + r.w), z: clamp(pos.z, r.z, r.z + r.d) };
  return walls.some((wall) => crosses(pos, end, wall));
}

/** Does the segment a→b pass through the inside of r? (slab test, edges touching do not count) */
export function crosses(a: Point, b: Point, r: Rect) { return entry(a, b, r) < 1; }
/** Where on the way from a (0) to b (1) that begins; 1 when it does not. */
export function entry(a: Point, b: Point, r: Rect) {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[a.x, b.x - a.x, r.x, r.x + r.w], [a.z, b.z - a.z, r.z, r.z + r.d]]) {
    if (Math.abs(d) < 1e-12) {
      if (p <= lo || p >= hi) return 1;
      continue;
    }
    let u = (lo - p) / d, v = (hi - p) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 >= t1) return 1;
  }
  return t1 - t0 > 1e-6 ? t0 : 1;
}

/** A tiny rect at point p nudged 5 cm toward `from` (out of the wall it is mounted on). */
function spot(p: Point, from: Point): Rect {
  const dx = from.x - p.x, dz = from.z - p.z, k = .05 / (Math.hypot(dx, dz) || 1);
  return { x: p.x + dx * k, z: p.z + dz * k, w: 0, d: 0 };
}

/** Every door within reach from pos (same room or the hall side, no wall in between), nearest first. */
export function doorsInReach(pos: Point) {
  const id = roomAt(pos);
  return doors.filter((d) => DOOR_ROOMS.get(d.id)!.includes(id) && distanceTo(pos, d.box) < .96 && !throughWall(pos, d.box))
    .sort((a, b) => distanceTo(pos, a.box) - distanceTo(pos, b.box));
}

export function nearby(pos: Point) {
  const id = roomAt(pos);
  // Switches sit on a wall face; test the line to a point 5 cm off the wall so the wall it hangs on does not count.
  const light = rooms.find((room) => room.id === id &&
    Math.hypot(pos.x - room.switch.x, pos.z - room.switch.z) < 1.25 && !throughWall(pos, spot(room.switch, pos)));
  const door = doorsInReach(pos)[0];
  return { light: light?.id, door: door?.id,
    thermostat: id === 'sebi' && distanceTo(pos, thermostat) <= ROUND.reach && !throughWall(pos, thermostat) };
}

/** Ranking: how far off the facing direction (radians) plus this much per metre of distance. Facing a door picks the
 *  door even with its switch closer; between two objects in the same direction the nearer one wins. */
const PER_METRE = .25;
/** The rank of a target at (x, z) from pos facing yaw (lower is better), or undefined outside the cone. */
export function rank(pos: Point, yaw: number, x: number, z: number, handicap = 0, cone = Math.PI * .29) {
  const dx = x - pos.x, dz = z - pos.z;
  const distance = Math.hypot(dx, dz);
  const forward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  if (forward < distance * Math.cos(cone)) return undefined;
  const angle = distance > 1e-6 ? Math.acos(Math.min(1, forward / distance)) : 0;
  return { distance, off: angle, score: angle + PER_METRE * distance + handicap };
}

// M-091: a dot marks the middle of the picture, and looking up or down counts too: from the resting tilt, where only the
// direction counts (most thumbs never tilt), up to TILT.full beyond it, where the height counts like the direction.
const TILT = { rest: -.13, full: .35 };
/** From the floor: the lowest and the highest point of a target. */
export type Band = readonly [low: number, high: number];
const heightOff = (distance: number, pitch: number, [low, high]: Band) =>
  Math.max(0, Math.atan2(low - EYE_HEIGHT, distance) - pitch, pitch - Math.atan2(high - EYE_HEIGHT, distance));
/** `ranked` with the tilt of the phone counted in. `aside`: how far off the middle of the picture it is, all in all. */
export function tilted(ranked: { distance: number; off: number; score: number }, pitch = TILT.rest, band?: Band) {
  const up = band ? heightOff(ranked.distance, pitch, band) : 0;
  const counted = up * Math.min(1, Math.abs(pitch - TILT.rest) / TILT.full);
  return { ...ranked, aside: Math.hypot(ranked.off, up), score: ranked.score + Math.hypot(ranked.off, counted) - ranked.off };
}

export interface Target { kind: UseKind; id: string; distance: number; score: number; off?: number; aside?: number; /** Only to be read. */ idle?: boolean }
/** M-091: small things, which lose to a door beside them by its size alone. */
const SMALL: ReadonlySet<UseKind> = new Set(['light', 'lamp', 'handle', 'pick', 'page', 'paper', 'thermostat', 'take', 'hang']);
/** `within`: this near to the middle a small thing goes before a door, unless the door is the one looked at: `times` nearer to the
 *  middle. (Measured over all rooms, logs/m091/measure.ts.) `sure`: with the dot on the small thing itself, always. */
const SMALL_FIRST = { within: 25 * Math.PI / 180, times: 3, sure: 8 * Math.PI / 180 };
/** Best first. With an item in the hand a door still goes before its switch or the thermostat, or USE would throw the item; with Sebi after them
 *  nothing small gets in the way of a door. */
export function bestFirst(all: Target[], { selected: picked, chased }: Pick<Scene, 'selected' | 'chased'>): Target[] {
  const inFront = chased ? [] : all.filter((t) => t.kind === 'door' || t.kind === 'red');
  for (const small of inFront.length ? all : []) {
    // The thermostat that only says that it works is nothing to use.
    if (!SMALL.has(small.kind) || small.idle || picked && (small.kind === 'light' || small.kind === 'thermostat') || small.off === undefined || small.off > SMALL_FIRST.within) continue;
    for (const door of inFront) {
      if (small.off < SMALL_FIRST.times * (door.off ?? 0) || (small.aside ?? Infinity) < SMALL_FIRST.sure) small.score = Math.min(small.score, door.score - 1e-6);
    }
  }
  return all.sort((a, b) => a.score - b.score);
}

/** M-038: the player a phone outlines: the best one within a step, in front, on this side of the walls. Nothing can be
 *  done to them; the outline only says who it is. */
export const PERSON_REACH = 1;
export function personInView<P extends Point>(pos: Point, yaw: number, people: readonly P[]): P | undefined {
  let best: P | undefined, score = Infinity;
  for (const person of people) {
    const ranked = rank(pos, yaw, person.x, person.z);
    if (!ranked || ranked.distance > PERSON_REACH || ranked.score >= score) continue;
    if (throughWall(pos, { x: person.x, z: person.z, w: 0, d: 0 })) continue;
    best = person;
    score = ranked.score;
  }
  return best;
}

/** The heights of what hangs in the same place everywhere. */
const SWITCH_BAND: Band = [1.16, 1.24], ON_WALL: Band = [1.3, 1.53], DOOR_BAND: Band = [0, 2.05], RADIATOR_BAND: Band = [.1, .8];
/** M-092, M-121: Sebi's TV on his dresser, the living room's on its unit; `behind`: its handicap for who stands right at the piece `under` it. */
const tvs = () => [
  { id: 'sebi', at: SEBI_SCREEN, band: [.87, 1.6] as Band, under: dresser, behind: .35 },
  { id: 'living', at: livingScreen(), band: [.55, 1.1] as Band, under: tvUnit, behind: .2 },
];

// The USE target: the nearest usable object in front of the character, within reach and on this side of the
// walls, ranked by how straight ahead it is, then by distance. The tilt (M-091) only changes the order, never what is in
// the list: the server takes any target of it that the phone names.
export function targetInView(pos: Point, yaw: number, scene: Scene = {}) {
  return targetsInView(pos, yaw, scene)[0];
}

/** Every usable object in front, best first (see targetInView). */
export function targetsInView(pos: Point, yaw: number, scene: Scene = {}) {
  // M-102: between two floors there is nothing to do but walk.
  if (scene.stairs?.walk) return [];
  const candidates: Target[] = [];
  if (scene.carrying === 'clothes') return [{ kind: 'drop' as UseKind, id: 'clothes', distance: 0, score: 0 }];
  const place = scene.red?.thermostat ?? 'wall';
  if (inRed(pos)) {
    // M-117. Inside the red room: the places where the hammer may be, the ice and the door back out.
    if (!scene.carrying && place === 'ice') {
      if (!scene.red?.hammer) for (const nook of nooks) {
        if (!scene.red?.searched.includes(nook.id) && Math.hypot(nook.x - pos.x, nook.z - pos.z) <= nook.reach) consider('rummage', nook.id, nook.x, nook.z);
      }
      if (Math.hypot(redPoints.ice.x - pos.x, redPoints.ice.z - pos.z) <= REDROOM.reach) {
        if ((scene.red?.hits ?? 0) >= REDROOM.blows) consider('take', 'thermostat', redPoints.ice.x, redPoints.ice.z);
        else consider('ice', 'ice', redPoints.ice.x, redPoints.ice.z);
      }
    }
    if (Math.hypot(redPoints.exit.x - pos.x, redPoints.exit.z - pos.z) <= REDROOM.reach) consider('exit', 'red', redPoints.exit.x, redPoints.exit.z);
  }
  if (place === 'floor' && scene.red?.at && !scene.carrying && Math.hypot(scene.red.at.x - pos.x, scene.red.at.z - pos.z) <= REDROOM.reach) {
    consider('take', 'thermostat', scene.red.at.x, scene.red.at.z);
  }
  // M-180: the key of the red door.
  const key = scene.red?.key;
  if (key?.x !== undefined && !scene.stairs && roomAt(key) === roomAt(pos) && Math.hypot(key.x - pos.x, key.z - pos.z) <= REDROOM.reach) consider('take', RED_KEY, key.x, key.z, -.1, undefined, [key.y, key.y + .1]);
  // M-115a: from under his hammer.
  if (place === 'table' && !scene.red?.broken && !scene.carrying && Math.hypot(ANVIL.x - pos.x, ANVIL.z - pos.z) <= FINALE.take && roomAt(pos) === 'kitchen') consider('take', 'thermostat', ANVIL.x, ANVIL.z);
  const stairs = scene.stairs;
  // M-051: always there on floors 0 to 3; what is still missing, the phone says. From floor 23 it goes down, once all is found.
  // M-102: free, there is nothing to press: they walk up.
  if (stairs && !stairs.gate && stairs.floor < TOP && onStairs(pos) && Math.hypot(stairPoints.up.x - pos.x, stairPoints.up.z - pos.z) <= STAIRS.reach) {
    // Not free yet: it only tells what is missing, and comes after everything else here, Adiță too.
    consider('up', 'stairs', stairPoints.up.x, stairPoints.up.z, 20);
  }
  if (stairs?.floor === TOP && !stairs.gate && !stairs.shut && !stairs.odd?.length && onStairs(pos) && Math.hypot(stairPoints.top.x - pos.x, stairPoints.top.z - pos.z) <= STAIRS.reach) {
    consider('down', 'stairs', stairPoints.top.x, stairPoints.top.z);
  }
  if (stairs?.floor === TOP && stairs.shut && distanceTo(pos, frontDoor) <= .8) {
    consider('front', 'front', clamp(pos.x, frontDoor.x, frontDoor.x + frontDoor.w), frontDoor.z + frontDoor.d / 2, .05);
  }
  if (downstairs(stairs) && !stairs!.santas && isBelow(pos) && Math.hypot(STREET.x - pos.x, STREET.z - pos.z) <= SANTAS.reach) consider('entrance', 'street', STREET.x, STREET.z);
  // M-052: something is in the lift of the last landing.
  if (stairs?.lift && stairs.lift.from === undefined && onStairs(pos) && Math.hypot(LIFT_SCENE.x - pos.x, LIFT_SCENE.z - pos.z) <= LIFT.reach) {
    consider('lift', 'lift', LIFT_SCENE.x, LIFT_SCENE.z);
  }
  // M-039: a word with Adiță, only when he would answer and there is nothing else to do here: his score is worse than any.
  const drunk = stairs?.adita?.free && onStairs(pos) ? talkPoint(stairs.adita.place) : undefined;
  if (drunk && Math.hypot(drunk.x - pos.x, drunk.z - pos.z) <= STAIRS.reach) consider('adita', 'adita', drunk.x, drunk.z, 10);
  for (const odd of ANOMALIES) if (stairs?.odd?.includes(odd.id) && roomAt(pos) === odd.room && Math.hypot(odd.x - pos.x, odd.z - pos.z) <= odd.reach
    && !throughWall(pos, { x: odd.x + odd.normal.x * .1, z: odd.z + odd.normal.z * .1, w: 0, d: 0 })) consider('anomaly', odd.id, odd.x, odd.z);
  // M-109: the lamp on its shelf, and the handle where it lies.
  if (stairs?.puzzle?.kind === 'lamp' && !stairs.puzzle.open && !scene.carrying && !onStairs(pos)) {
    const { handle } = stairs.puzzle, lamp = lampSpot();
    if (roomAt(pos) === 'hall' && Math.hypot(lamp.x - pos.x, lamp.z - pos.z) <= LAMP.reach) consider('lamp', 'lamp', lamp.x, lamp.z, -.15, undefined, [lamp.y, lamp.y + .4]);
    if (!handle.by && roomAt(pos) === roomAt(handle) && Math.hypot(handle.x - pos.x, handle.z - pos.z) <= LAMP.handleReach && !throughWall(pos, { x: handle.x, z: handle.z, w: 0, d: 0 })) consider('handle', 'handle', handle.x, handle.z, -.15, undefined, [0, .1]);
  }
  const near = nearby(pos);
  // The thermostat on its wall (M-026: wherever Sebi last taped it): a target while it is off or taped; the empty
  // mount in Sebi's room for whoever carries it back from the red room.
  const stat: NonNullable<NonNullable<Scene['heat']>['thermostat']> = scene.heat?.thermostat ?? { room: 'sebi', on: true };
  const mounted = (place === 'wall' || place === 'hung') && !stat.carried && !stat.by && !stat.at;
  // M-191: on the floor before 16 °C.
  if (place === 'wall' && stat.at && !scene.carrying && roomAt(stat.at) === roomAt(pos) && Math.hypot(stat.at.x - pos.x, stat.at.z - pos.z) <= REDROOM.reach) consider('take', 'thermostat', stat.at.x, stat.at.z);
  const statBox = mounts[stat.room as RoomId]?.box;
  // M-030 step 3: on and untaped it is still a target (a read-only label, ranked behind anything usable next to it, Sebi's "talk" (.6) too).
  if (mounted && statBox && mountInReach(pos, stat.room)) {
    if (stat.loose) { if (!scene.carrying) consider('take', 'thermostat', statBox.x + statBox.w / 2, statBox.z + statBox.d / 2, 0, undefined, ON_WALL); } else
    consider('thermostat', stat.room, statBox.x + statBox.w / 2, statBox.z + statBox.d / 2, !stat.on || stat.tape ? 0 : .7, undefined, ON_WALL, stat.on && !stat.tape);
  }
  const mount = near.thermostat && scene.carrying === 'thermostat' && (!stairs || stairs.floor > TOP) && scene.red?.end !== 'low' ? 'hang' : undefined;
  // M-051: on floor 23 it hangs on Sebi's wall (it does not come off before the last wrong thing is gone).
  if (place === 'hidden' && stairs?.floor === TOP && near.thermostat && !scene.carrying) consider('take', 'thermostat', thermostat.x + thermostat.w / 2, thermostat.z + thermostat.d / 2);
  function consider(kind: UseKind, id: string, x: number, z: number, handicap = 0, cone = Math.PI * .29, band?: Band, idle = false) {
    if (id !== BALCONY && pastBalcony(pos, { x, z }, scene.closed)) return;
    const ranked = rank(pos, yaw, x, z, handicap, cone);
    if (ranked) candidates.push({ kind, id, ...tilted(ranked, scene.pitch, band), ...(idle ? { idle } : {}) });
  }
  if (mount) consider(mount, 'sebi', thermostat.x + thermostat.w / 2, thermostat.z + thermostat.d / 2, 0, undefined, ON_WALL);
  // Every door in reach, not only the nearest: a nearer door off to the side must not hide the one ahead.
  for (const door of doorsInReach(pos)) {
    // In the horror act Andrei's door is the red door: it does not open, it takes you through.
    const red = scene.act === 3 && door.id === RED.door;
    // Shut until he has set the thermostat in the ice and come back out.
    // (M-188: locked it can be tried from the blackout on.)
    if (red && (!!stairs?.floor || roomAt(pos) !== 'hall' || (place === 'wall' || place === 'sebi') && !scene.red?.locked || scene.red?.end)) continue;
    if (door.id === LAMP_DOOR && stairs?.puzzle?.kind === 'lamp') {
      const { puzzle } = stairs, at = handlePlace();
      // M-051: once open, floor 1's bathroom stays open: nothing to do there.
      if (puzzle.open) continue;
      // M-109: the handle goes on it, and only the red light shows where.
      if (puzzle.colour === 'red' && scene.me && puzzle.handle.by === scene.me && !scene.carrying && roomAt(pos) === 'hall' && Math.hypot(at.x - pos.x, at.z - pos.z) <= LAMP.fitReach) { consider('fit', LAMP_DOOR, at.x, at.z, -.2, undefined, [.6, 1.4]); continue; }
    }
    consider(red ? 'red' : 'door', door.id, door.box.x + door.box.w / 2, door.box.z + door.box.d / 2, 0, undefined, DOOR_BAND);
  }
  // M-091: from the flip the power is out: a switch does nothing (the server's rule too).
  if (near.light && (scene.act ?? 1) < 3) {
    const point = rooms.find((room) => room.id === near.light)!.switch;
    consider('light', near.light, point.x, point.z, 0, undefined, SWITCH_BAND);
  }
  for (const piece of fixturesInReach(pos)) {
    const b = piece.box;
    // M-080: the tub is two things: the taps at one end, the curtain at the other.
    const at = piece === tub ? onTub(AIM.tap) : { x: clamp(pos.x, b.x, b.x + b.w), z: clamp(pos.z, b.z, b.z + b.d) };
    consider(piece.id === CLOTHES_FROM ? 'clothes' : 'tap', piece.id, at.x, at.z, 0, undefined, [Math.min(.5, piece.height), piece.height + .3]);
  }
  // M-092, M-121: the flat's two TVs, at home, in every act. From a step back: right at the furniture its drawers and the
  // clothes come first, unless the phone is tilted to the screen (M-091).
  if (atHome(stairs?.floor, pos) && !inRed(pos) && !scene.carrying) for (const { id, at, band, under, behind } of tvs()) {
    if (roomAt(pos) !== id || Math.hypot(at.x - pos.x, at.z - pos.z) > SEBI_TV.reach) continue;
    consider('tv', id, at.x, at.z, distanceTo(pos, under.box) <= ITEMS.reach ? behind : 0, undefined, band);
  }
  if (scene.sebi && Math.hypot(scene.sebi.x - pos.x, scene.sebi.z - pos.z) <= LECTURE.talk && !throughWall(pos, { ...scene.sebi, w: 0, d: 0 })) {
    // Only when looking straight at him, and anything else in front wins: nobody asks for a lecture by accident
    // while reaching for the door or the thermostat behind him.
    consider('talk', 'sebi', scene.sebi.x, scene.sebi.z, .6, Math.PI * .12);
  }
  const open = windowInReach(pos, scene.windows);
  // M-104: only our own flat's radiators count; on the neighbours' floors they are furniture.
  const heater = atHome(stairs?.floor, pos) ? heaterInReach(pos) : undefined;
  if (heater && !scene.carrying && !scene.heat?.open.includes(heater.room)) {
    const b = heater.box;
    // An open window wins over the radiator under it (they share the wall, so their scores tie, and a tap on a
    // radiator does nothing): the radiator steps back only then, so nothing else changes rank.
    consider('radiator', heater.room, clamp(pos.x, b.x, b.x + b.w), clamp(pos.z, b.z, b.z + b.d), open ? .15 : 0, undefined, RADIATOR_BAND);
  }
  if (open) consider('window', open.room, clamp(pos.x, open.box.x, open.box.x + open.box.w), clamp(pos.z, open.box.z, open.box.z + open.box.d), 0, undefined, [open.sill, open.top]);
  for (const spot of hideSpots) {
    const b = spot.box;
    if (!canHide(pos, spot.id) || !covers(spot.id, scene.closed)) continue;
    // Aim at a point half a metre in from the nearest edge: under the mattress, or the wardrobe doors.
    const nx = clamp(pos.x, b.x, b.x + b.w), nz = clamp(pos.z, b.z, b.z + b.d);
    const cx = b.x + b.w / 2 - nx, cz = b.z + b.d / 2 - nz;
    const inward = Math.min(.5, Math.hypot(cx, cz)) / (Math.hypot(cx, cz) || 1);
    const at = spot.id === 'bathCurtain' ? onTub(AIM.curtain) : { x: nx + cx * inward, z: nz + cz * inward };
    // M-051: on floor 23 something is wrong at both curtains: that comes first.
    const odd = stairs?.odd?.some((o) => o === (spot.id === 'bathCurtain' ? 'tub' : spot.id === 'sebiCurtain' ? 'feet' : undefined));
    consider('hide', spot.id, at.x, at.z, odd ? 1 : 0, undefined, [0, 'height' in spot ? spot.height : 2]);
  }
  return bestFirst(candidates, scene);
}
