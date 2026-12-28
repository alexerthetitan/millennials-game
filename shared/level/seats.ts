// M-073: where a player can sit: the chairs, the stools and two places on the sofa. Never a bed (that is for hiding). Pure
// geometry, the same for the server and the screens. A seat follows its piece of furniture (Xer's layout): moved, turned, gone.
import { CHAIR_DOWN, FRIDGE_DOWN, FRIDGE_LIES, furniture, inRed, landmarks, onStairs, roomAt, type Point, type RoomId } from './apartment.ts';
import { onCamera } from './cameras.ts';
import { centreOf, currentLayout, defaultBox, onLayout, pending } from './layout.ts';
import { blocked, distanceTo, RADIUS, rank, throughWall } from './motion.ts';
import { HOME } from './stairs.ts';

/** `x`, `z`: from the middle of its piece, as measured (before a layout); `yaw`: the way out of the seat, as a player's. */
interface Place { id: string; piece: string; x: number; z: number; yaw: number }
const deg = Math.PI / 180;
const PLACES: readonly Place[] = [
  { id: 'kitchenStoolWest', piece: 'kitchenStoolWest', x: 0, z: 0, yaw: -90 * deg },
  { id: 'kitchenStoolWest2', piece: 'kitchenStoolWest2', x: 0, z: 0, yaw: -90 * deg },
  { id: 'kitchenStoolSouth', piece: 'kitchenStoolSouth', x: 0, z: 0, yaw: 0 },
  { id: 'andreiChair', piece: 'andreiChair', x: 0, z: 0, yaw: 180 * deg },
  { id: 'gamingChair', piece: 'gamingChair', x: -.02, z: 0, yaw: -100 * deg },
  { id: 'livingSofaWest', piece: 'livingSofa', x: -.47, z: .145, yaw: 185 * deg },
  { id: 'livingSofaEast', piece: 'livingSofa', x: .33, z: .145, yaw: 175 * deg },
];
/** The one in front of Marică's PC. */
export const PC_SEAT = 'gamingChair';
/** M-096: the seats with a screen in front of them, and whose it is. */
export const PCS: Partial<Record<string, 'marica' | 'andrei'>> = { [PC_SEAT]: 'marica', andreiChair: 'andrei' };
export const SEAT = {
  /** From a player's middle to the seat's. */
  reach: 1.05,
  /** Looked at this straight (radians off the middle of the picture), a seat comes before a drawer and a hiding place. */
  straight: .2,
  /** Getting up: this far from the seat at most. */
  out: 1.3,
  /** The stick pushed this far gets up; it must have been let go of since they sat down. */
  push: .25,
  /** A sitting player's eyes, and how long they take to get there. */
  eyes: 1.2, eyesMs: 300,
} as const;

export interface Seat extends Point { id: string; piece: string; yaw: number; room: RoomId; /** Its chair stands pushed in under a table: this far out with somebody on it (world.ts). */ pull?: number }
/** The seats of the flat as it is furnished now. */
export const seats: Seat[] = [];
/** The floor of a room one can walk to from its middle: a gap between a desk and a bed has room for a body, but no way out. */
const floors = new Map<RoomId, Set<string>>(), GRID = .05;
const cell = (at: Point) => Math.round(at.x / GRID) + ',' + Math.round(at.z / GRID);
function walkable(room: RoomId) {
  let floor = floors.get(room);
  if (floor) return floor;
  floors.set(room, floor = new Set());
  const middle = landmarks.patrol[room], next = [[Math.round(middle.x / GRID), Math.round(middle.z / GRID)]];
  while (next.length) {
    const [i, j] = next.pop()!, at = { x: i * GRID, z: j * GRID };
    if (floor.has(cell(at)) || roomAt(at) !== room || blocked(at, [])) continue;
    floor.add(cell(at));
    next.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return floor;
}
/** How far a chair comes out from under a table for the belly of who sits on it. */
function pulled(at: Point, yaw: number) {
  for (let pull = 0; pull < .5; pull += .05) {
    const x = at.x - Math.sin(yaw) * (.18 - pull), z = at.z - Math.cos(yaw) * (.18 - pull);
    if (!furniture.some((it) => it.kind === 'table' && !it.hidden && x > it.box.x && x < it.box.x + it.box.w && z > it.box.z && z < it.box.z + it.box.d)) return pull;
  }
  return 0;
}
function fill() {
  seats.length = 0;
  floors.clear();
  for (const place of PLACES) {
    const piece = furniture.find((it) => it.id === place.piece);
    if (!piece || piece.hidden) continue;
    const entry = currentLayout()?.pieces.find((it) => it.id === place.piece), was = defaultBox(place.piece);
    const rot = entry && was && pending(entry, centreOf(was)) ? entry.rot * deg : 0, c = Math.cos(rot), s = Math.sin(rot), mid = centreOf(piece.box);
    const at = { x: mid.x + place.x * c + place.z * s, z: mid.z - place.x * s + place.z * c }, yaw = place.yaw + rot, room = roomAt(at);
    if (!room) continue;
    const pull = pulled(at, yaw);
    seats.push({ id: place.id, piece: place.piece, x: at.x + Math.sin(yaw) * pull, z: at.z + Math.cos(yaw) * pull, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), room, ...(pull ? { pull } : {}) });
  }
}
fill();
onLayout(fill);
export const seatById = (id: string | undefined) => id === undefined ? undefined : seats.find((seat) => seat.id === id);

/** The flat only: not on another floor of the climb, not in the red room. Nor with something in their arms. */
export function maySit(floor: number | undefined, carrying?: string) {
  return !carrying && (!floor || floor >= HOME);
}
/** M-115a: the chair Sebi may go over. */
export const TOPPLES = 'kitchenStoolSouth';
/** M-169: the ones the fridge comes down on; they are gone under it. */
export const crushed = (closed: readonly string[]) => closed.includes(FRIDGE_DOWN) ? seats.filter((seat) => distanceTo(seat, FRIDGE_LIES) < .1).map((seat) => seat.id) : [];
/** The seats nobody can take now: somebody sits there, or the chair lies on the floor. */
export const takenSeats = (players: readonly { seat?: string }[], closed: readonly string[]) => [...players.map((p) => p.seat), ...closed.includes(CHAIR_DOWN) ? [TOPPLES] : [], ...crushed(closed)];
/** Near enough, on this side of the walls. `slack`: the server's pose is a moment behind the phone's. */
export function canSit(pos: Point, seat: Seat, slack = .2) {
  return !inRed(pos) && !onStairs(pos) && roomAt(pos) === seat.room && Math.hypot(seat.x - pos.x, seat.z - pos.z) <= SEAT.reach + slack
    && !throughWall(pos, { x: seat.x, z: seat.z, w: 0, d: 0 });
}
/** The free seat in front of somebody who has nothing else to do there: whoever asks sees to that. */
export function seatInView(pos: Point, yaw: number, taken: readonly (string | undefined)[]): Seat | undefined {
  let best: Seat | undefined, score = Infinity;
  for (const seat of seats) {
    if (taken.includes(seat.id) || !canSit(pos, seat, 0)) continue;
    const ranked = rank(pos, yaw, seat.x, seat.z);
    if (!ranked || ranked.score >= score) continue;
    best = seat;
    score = ranked.score;
  }
  return best;
}

/** The seat they look straight at, before the drawer or the hiding place USE would have (`other`); nothing else gives way.
 *  `chased`: Sebi is after them, and hiding comes first. */
export function seatBefore(other: string | undefined, pos: Point, yaw: number, taken: readonly (string | undefined)[], chased: boolean) {
  if (chased || other !== 'open' && other !== 'hide') return undefined;
  const seat = seatInView(pos, yaw, taken);
  if (!seat) return undefined;
  const off = Math.atan2(-(seat.x - pos.x), -(seat.z - pos.z)) - yaw;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= SEAT.straight ? seat : undefined;
}

/** Where somebody gets up to: free floor of the room, in its camera's picture, clear of everybody, on this side of the walls (as out
 *  of a hiding place), with a way out, nearest to the spot in front of the seat. `from`: where they sat down, when all of that is taken. */
export function standUp(seat: Seat, from: Point, others: readonly Point[], closed: string[]): Point {
  const front = { x: seat.x - Math.sin(seat.yaw) * .3, z: seat.z - Math.cos(seat.yaw) * .3 };
  const floor = walkable(seat.room);
  const search = (clear: boolean) => {
    let best: Point | undefined, near = Infinity;
    for (let x = seat.x - SEAT.out; x <= seat.x + SEAT.out; x += .05) for (let z = seat.z - SEAT.out; z <= seat.z + SEAT.out; z += .05) {
      const at = { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 }, d = Math.hypot(at.x - front.x, at.z - front.z);
      if (d >= near || Math.hypot(at.x - seat.x, at.z - seat.z) > SEAT.out || roomAt(at) !== seat.room || blocked(at, closed)) continue;
      if (floor.size && !floor.has(cell(at)) || !onCamera(seat.room, at) || throughWall(at, { x: seat.x, z: seat.z, w: 0, d: 0 })) continue;
      if (clear && others.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < 2 * RADIUS)) continue;
      best = at;
      near = d;
    }
    return best;
  };
  // Boxed in by the others: rather beside one of them than inside the furniture.
  return search(true) ?? search(false) ?? { x: from.x, z: from.z };
}
