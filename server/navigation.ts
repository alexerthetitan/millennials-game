import { SEBI } from '../shared/constants.ts';
import { BALCONY, CASE_DOWN, TABLE_SHOVED, doors, FRIDGE_DOWN, FRONT_OPEN, onStairs, WELL, fromRed, furniture, heaters, inRed, landingWalls, landmarks, RED, roomAt, toRed, walls, type Point, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked, crosses, RADIUS, solidsIn } from '../shared/level/motion.ts';
import { fromHinge, hinges } from '../shared/level/swing.ts';
import { VISITORS } from '../shared/level/stairs.ts';
import type { Intent } from '../shared/protocol.ts';
import { onLayout } from '../shared/level/layout.ts';

export { sees } from '../shared/level/sight.ts';

const step = SEBI.grid;
const width = Math.ceil(Math.max(...[...walls, ...landingWalls].map((r) => r.x + r.w)) / step);
const height = Math.ceil(Math.max(...[...walls, ...landingWalls].map((r) => r.z + r.d)) / step);
const point = (index: number) => ({ x: index % width * step, z: Math.floor(index / width) * step });
const walkable = new Uint8Array(width * height);
let visiting = '';
const fillWalkable = () => { const closed = [FRONT_OPEN, ...visiting.split(',')]; for (let i = 0; i < walkable.length; i++) walkable[i] = Number(!blocked(point(i), closed) && !(onStairs(point(i)) && point(i).x > WELL.x)); };
fillWalkable();
/** M-042: Bunica's armchair and her TV, M-050: the last landing's sofa, M-145: the bookcase on the floor, M-131: the kicked coffee table, while they are in the round's `closed` list. A Room
 *  says so at the start of each of its ticks: every path of that tick goes round them. */
export function seatVisitors(closed: readonly string[]) {
  const now = [...VISITORS.map(({ id }) => id), CASE_DOWN, FRIDGE_DOWN, TABLE_SHOVED].filter((id) => closed.includes(id)).join();
  if (now === visiting) return;
  visiting = now;
  fillWalkable();
}
// A furniture layout (F2 editor) moves colliders: Sebi's grid follows.
onLayout(fillWalkable);
const directions = [1, -1, width, -width];

function closest(at: Point) {
  const rounded = Math.round(at.z / step) * width + Math.round(at.x / step);
  if (walkable[rounded]) return rounded;
  let best = -1, distance = Infinity;
  for (let i = 0; i < walkable.length; i++) {
    if (!walkable[i]) continue;
    const p = point(i);
    const d = Math.hypot(at.x - p.x, at.z - p.z);
    if (d < distance) { best = i; distance = d; }
  }
  return best;
}

// Cardinal edges keep the capsule out of corners. Doors are opened on approach.
export function route(from: Point, to: Point): Point[] {
  // Inside the red room: the same walk as in Sebi's room. There is no path between it and the flat (the door is
  // a teleport).
  if (inRed(from) !== inRed(to)) return [];
  if (inRed(from)) return route(fromRed(from), fromRed(to)).map((step) => toRed(step));
  const start = closest(from), end = closest(to);
  const parent = new Int32Array(walkable.length).fill(-1);
  const queue = [start];
  parent[start] = start;
  for (let i = 0; i < queue.length && parent[end] === -1; i++) {
    const current = queue[i];
    for (const offset of directions) {
      const next = current + offset;
      if (!walkable[next] || parent[next] !== -1) continue;
      parent[next] = current;
      queue.push(next);
    }
  }
  if (parent[end] === -1) return [];
  const path = [point(end)];
  for (let node = end; node !== start;) {
    node = parent[node];
    path.push(point(node));
  }
  return path.reverse();
}

/** The walkable point nearest `target` that can be reached from `from` (M-026: the plain spot in front of a fixture
 *  can be a pocket cut off by furniture, as at the kitchen radiator; route() to it found nothing, so he "arrived"
 *  where he stood and closed it from the hall). */
export function reachableNear(target: Point, from: Point): Point {
  // Floor in the target's own room only (a nearer cell can lie behind a wall), never in the red room.
  const room = roomAt(target);
  if (inRed(from) || inRed(target)) return target;
  const start = closest(from);
  const seen = new Uint8Array(walkable.length);
  const queue = [start];
  seen[start] = 1;
  let best = start, distance = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i], p = point(current);
    const d = Math.hypot(target.x - p.x, target.z - p.z);
    if (d < distance && roomAt(p) === room) { best = current; distance = d; }
    for (const offset of directions) {
      const next = current + offset;
      if (!walkable[next] || seen[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return point(best);
}

/** Where Sebi stands to close a radiator: in front of it, on floor he can walk to from the room's middle (cached; a
 *  new furniture layout drops the cache). */
const radiatorStands = new Map<string, Point>();
onLayout(() => radiatorStands.clear());
export function radiatorStand(room: RoomId): Point {
  if (!radiatorStands.has(room)) {
    const heater = heaters.find((h) => h.room === room)!;
    radiatorStands.set(room, reachableNear(approach(heater.box, room), landmarks.patrol[room]));
  }
  return radiatorStands.get(room)!;
}

/** M-055: in the hall before the door of `room` (every room has one onto it), facing it; the spot on the other side. */
const doorSides = new Map<string, { hall: Intent; inside: Point }>();
onLayout(() => doorSides.clear());
export function doorSide(room: RoomId) {
  let side = doorSides.get(room);
  if (!side) {
    const { box } = doors.find((door) => door.id === room)!;
    const at = { x: box.x + box.w / 2, z: box.z + box.d / 2 }, across = box.w > box.d ? { x: 0, z: 1 } : { x: 1, z: 0 };
    const off = (k: number) => ({ x: at.x + across.x * k, z: at.z + across.z * k });
    const k = roomAt(off(.5)) === 'hall' ? 1 : -1;
    const hall = reachableNear(off(k * .5), landmarks.patrol.hall);
    side = { hall: { ...hall, yaw: Math.atan2(-(at.x - hall.x), -(at.z - hall.z)) }, inside: off(-k * .6) };
    doorSides.set(room, side);
  }
  return side;
}

/** M-093: `at`, in the room of the open door `id`, is cut off from the hall by its leaf (Baia 2 has such a corner behind it). */
export const shutOff = (id: string, at: Point) => id !== BALCONY && id !== RED.door && roomAt(at) === id && !route(at, doorSide(id as RoomId).hall).length;
/** The nearest floor from which they can walk out, past the leaf's edge, with no furniture on the way if there is such a spot; undefined: there is none. */
export function wayOut(id: string, at: Point, closed: string[], others: readonly Point[] = []): Point | undefined {
  const clear = hinges.get(id)!.length + .04;
  for (const straight of [true, false]) for (let r = .05; r <= 1.2; r += .05) for (let i = 0; i < 24; i++) {
    const a = i / 24 * 2 * Math.PI, p = { x: at.x + r * Math.cos(a), z: at.z + r * Math.sin(a) };
    if (straight && solidsIn(closed).some((box) => crosses(at, p, box))) continue;
    if (fromHinge(id, p).distance >= clear && !blocked(p, closed) && others.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= 2 * RADIUS) && roomAt(p) === id && !shutOff(id, p)) return p;
  }
  return undefined;
}

/** Where Sebi stands to switch the living-room TV off (M-027). */
let tvSpot: Point | undefined;
onLayout(() => { tvSpot = undefined; });
export function tvStand(): Point {
  const unit = furniture.find((f) => f.id === 'livingTvUnit')!;
  return tvSpot ??= reachableNear(approach(unit.box, 'living'), landmarks.patrol.living);
}
