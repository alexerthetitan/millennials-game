import { EYE_HEIGHT, SEBI } from '../shared/constants.ts';
import { doors, fromRed, furniture, inRed, roomAt, toRed, walls, type Point, type Rect } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import type { Intent } from '../shared/protocol.ts';
import { onLayout } from '../shared/level/layout.ts';

const occluders: Rect[] = [];
const fillOccluders = () => occluders.splice(0, occluders.length, ...walls,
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
export function sees(from: Intent, target: Point, closed: string[], dark: string[], range?: number): boolean {
  // The red room is Sebi's room again, far from the flat: nobody sees in or out of it.
  if (inRed(from) !== inRed(target)) return false;
  if (inRed(from)) return sees(fromRed(from), fromRed(target), [], dark, range);
  const dx = target.x - from.x, dz = target.z - from.z;
  const distance = Math.hypot(dx, dz);
  if (distance > (range ?? (dark.includes(roomAt(target)) ? SEBI.darkSight : SEBI.sight))) return false;
  if (-Math.sin(from.yaw) * dx - Math.cos(from.yaw) * dz < distance * Math.cos(SEBI.halfCone) - 1e-8) return false;
  return !occluders.some((box) => crosses(from, target, box))
    && !doors.some((d) => closed.includes(d.id) && crosses(from, target, d.box));
}

const step = SEBI.grid;
const width = Math.ceil(Math.max(...walls.map((r) => r.x + r.w)) / step);
const height = Math.ceil(Math.max(...walls.map((r) => r.z + r.d)) / step);
const point = (index: number) => ({ x: index % width * step, z: Math.floor(index / width) * step });
const walkable = new Uint8Array(width * height);
const fillWalkable = () => { for (let i = 0; i < walkable.length; i++) walkable[i] = Number(!blocked(point(i), [])); };
fillWalkable();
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
