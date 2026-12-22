import { EYE_HEIGHT, SEBI } from '../shared/constants.ts';
import { doors, FRONT_OPEN, fromRed, frontDoor, furniture, heaters, inRed, landingWalls, landmarks, roomAt, toRed, walls, type Point, type Rect, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked } from '../shared/level/motion.ts';
import { VISITORS } from '../shared/level/stairs.ts';
import type { Intent } from '../shared/protocol.ts';
import { onLayout } from '../shared/level/layout.ts';

const occluders: Rect[] = [];
const fillOccluders = () => occluders.splice(0, occluders.length, ...walls.filter((wall) => wall !== frontDoor), ...landingWalls,
  ...furniture.filter((item) => item.height >= EYE_HEIGHT && !item.hidden).map((item) => item.box));
fillOccluders();

// Clip the full sight segment against each axis so even thin walls block vision.
function crosses(from: Point, to: Point, box: Rect) {
  let enter = 0, exit = 1;
  for (const axis of ['x', 'z'] as const) {
    const delta = to[axis] - from[axis];
    const low = box[axis] - from[axis];
    const high = low + (axis === 'x' ? box.w : box.d);
    if (!delta) {
      if (low > 0 || high < 0) return false;
    } else {
      enter = Math.max(enter, (delta > 0 ? low : high) / delta);
      exit = Math.min(exit, (delta > 0 ? high : low) / delta);
      if (enter > exit) return false;
    }
  }
  return true;
}

/** `range`: a fixed sight range instead of the lit/dark one (the horror act: he sees the torches). */
export function sees(from: Intent, target: Point, closed: string[], dark: string[], range?: number, halfCone: number = SEBI.halfCone): boolean {
  // The red room is Sebi's room again, far from the flat: nobody sees in or out of it.
  if (inRed(from) !== inRed(target)) return false;
  if (inRed(from)) return sees(fromRed(from), fromRed(target), [], dark, range, halfCone);
  const dx = target.x - from.x, dz = target.z - from.z;
  const distance = Math.hypot(dx, dz);
  if (distance > (range ?? (dark.includes(roomAt(target)) ? SEBI.darkSight : SEBI.sight))) return false;
  if (-Math.sin(from.yaw) * dx - Math.cos(from.yaw) * dz < distance * Math.cos(halfCone) - 1e-8) return false;
  return !occluders.some((box) => crosses(from, target, box))
    && (closed.includes(FRONT_OPEN) || !crosses(from, target, frontDoor))
    && !doors.some((d) => closed.includes(d.id) && crosses(from, target, d.box));
}

const step = SEBI.grid;
const width = Math.ceil(Math.max(...[...walls, ...landingWalls].map((r) => r.x + r.w)) / step);
const height = Math.ceil(Math.max(...[...walls, ...landingWalls].map((r) => r.z + r.d)) / step);
const point = (index: number) => ({ x: index % width * step, z: Math.floor(index / width) * step });
const walkable = new Uint8Array(width * height);
let visiting = '';
const fillWalkable = () => { const closed = [FRONT_OPEN, ...visiting.split(',')]; for (let i = 0; i < walkable.length; i++) walkable[i] = Number(!blocked(point(i), closed)); };
fillWalkable();
/** M-042: Bunica's armchair and her TV, M-050: the last landing's sofa, while they are in the round's `closed` list. A Room
 *  says so at the start of each of its ticks: every path of that tick goes round them. */
export function seatVisitors(closed: readonly string[]) {
  const now = VISITORS.map(({ id }) => id).filter((id) => closed.includes(id)).join();
  if (now === visiting) return;
  visiting = now;
  fillWalkable();
}
// A furniture layout (F2 editor) moves colliders: Sebi's grid and sight lines follow.
onLayout(() => { fillOccluders(); fillWalkable(); });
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

/** Where Sebi stands to switch the living-room TV off (M-027). */
let tvSpot: Point | undefined;
onLayout(() => { tvSpot = undefined; });
export function tvStand(): Point {
  const unit = furniture.find((f) => f.id === 'livingTvUnit')!;
  return tvSpot ??= reachableNear(approach(unit.box, 'living'), landmarks.patrol.living);
}
