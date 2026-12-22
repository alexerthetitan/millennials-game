// M-051, floor 3: where a digit of the padlock's code is on a wall, and who drives the cockroaches off it. Pure.
import { mountPoint, mounts, roomAt, type Point, type RoomId } from './apartment.ts';
import { ROACHES } from '../constants.ts';
import { throughWall } from './motion.ts';

/** Where a digit of the padlock's code hangs in `room` (its middle). No stain of floor 3 comes near it (M-050). */
export const DIGIT = { w: .42, h: .56 };
export function digitSpot(room: RoomId) {
  const at = mountPoint(room), { normal } = mounts[room], living = room === 'living';
  // The living room's bit of wall is behind a shelf: over the TV unit instead. In the small bathroom it hangs above
  // the shelf with the bottles.
  return { x: at.x + normal.x * .045 + (living ? 1.47 : 0), y: living ? 1.72 : room === 'bath2' ? 1.95 : 1.5, z: at.z + normal.z * .045, normal };
}

/** Does somebody at `pose` hold their light on the digit of `room`? */
export function lights(pose: Point & { yaw: number }, room: RoomId) {
  const spot = digitSpot(room), dx = spot.x - pose.x, dz = spot.z - pose.z, far = Math.hypot(dx, dz);
  if (far > ROACHES.reach || roomAt(pose) !== room) return false;
  // Nose to the wall, every way of looking at it is the right one.
  const ahead = (-Math.sin(pose.yaw) * dx - Math.cos(pose.yaw) * dz) / Math.max(far, 1e-6);
  return (far < .15 || ahead >= Math.cos(ROACHES.angle)) && !throughWall(pose, { x: spot.x, z: spot.z, w: 0, d: 0 });
}
