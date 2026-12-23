// Who sees whom in the flat, on the floor plan: the server's rule for Sebi, and (M-068) whom his head follows on the pages.
import { EYE_HEIGHT, SEBI } from '../constants.ts';
import type { Intent } from '../protocol.ts';
import { doors, FRONT_OPEN, fromRed, frontDoor, furniture, inRed, landingWalls, roomAt, walls, type Point, type Rect } from './apartment.ts';
import { onLayout } from './layout.ts';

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
export function sees(from: Intent, target: Point, closed: readonly string[], dark: readonly string[], range?: number, halfCone: number = SEBI.halfCone): boolean {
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
// A furniture layout (F2 editor) moves colliders: the sight lines follow.
onLayout(fillOccluders);
