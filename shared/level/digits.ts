// M-051, floor 3: where a digit of the padlock's code is on a wall, and who drives the cockroaches off it. Pure.
import { roomAt, type Point, type RoomId } from './apartment.ts';
import { ROACHES } from '../constants.ts';
import { throughWall } from './motion.ts';
import type { DIGIT_ROOMS } from './stairs.ts';

/** The size of a digit of the padlock's code. */
export const DIGIT = { w: .42, h: .56 };
type DigitSpot = Point & { y: number; normal: Point };
const EAST = { x: 1, z: 0 }, WEST = { x: -1, z: 0 }, SOUTH = { x: 0, z: 1 }, NORTH = { x: 0, z: -1 };
/** M-103: where it can hang (its middle), each round anew: low by the furniture, up under the ceiling, in the corners. All of them
 *  measured by tools/decor/digits.ts (bare wall, two players see it): test a changed list with its `check`, then lay the
 *  running cockroaches round it (tools/decor/walks.ts). */
export const DIGIT_SPOTS: Record<typeof DIGIT_ROOMS[number], readonly DigitSpot[]> = {
  living: [
    { x: 7.303, y: .75, z: 1.53, normal: EAST }, { x: 7.303, y: 1.9, z: 3.33, normal: EAST }, { x: 8.721, y: 1.1, z: .121, normal: SOUTH },
    { x: 10.821, y: 2.1, z: .121, normal: SOUTH }, { x: 11.849, y: .75, z: 4.08, normal: WEST }, { x: 9.021, y: 2.1, z: 4.637, normal: NORTH },
  ],
  kitchen: [
    { x: 9.47, y: .75, z: 4.833, normal: SOUTH }, { x: 9.474, y: 1.9, z: 4.833, normal: SOUTH }, { x: 10.07, y: 1.5, z: 4.833, normal: SOUTH },
    { x: 10.82, y: 1.9, z: 4.833, normal: SOUTH },
  ],
  bath: [
    { x: 6.652, y: 1.1, z: 3.161, normal: WEST }, { x: 4.969, y: .75, z: 2.261, normal: EAST }, { x: 4.97, y: 2.1, z: 3.161, normal: EAST },
    // None over the bathtub: its curtain is drawn while somebody hides there.
    { x: 6.652, y: 2.1, z: 2.111, normal: WEST },
  ],
  sebi: [
    { x: 4.742, y: .75, z: 1.342, normal: WEST }, { x: 4.742, y: 1.9, z: 3.142, normal: WEST }, { x: 1.83, y: 1.1, z: .53, normal: SOUTH },
    { x: 1.045, y: .75, z: 3.289, normal: EAST }, { x: .48, y: 1.9, z: 4.85, normal: NORTH },
  ],
};
export const digitSpot = ({ room, spot }: { room: RoomId; spot: number }): DigitSpot => DIGIT_SPOTS[room as typeof DIGIT_ROOMS[number]][spot];

/** Does somebody at `pose` hold their light on this digit? */
export function lights(pose: Point & { yaw: number }, digit: { room: RoomId; spot: number }) {
  const { room } = digit, spot = digitSpot(digit), dx = spot.x - pose.x, dz = spot.z - pose.z, far = Math.hypot(dx, dz);
  if (far > ROACHES.reach || roomAt(pose) !== room) return false;
  // Nose to the wall, every way of looking at it is the right one.
  const ahead = (-Math.sin(pose.yaw) * dx - Math.cos(pose.yaw) * dz) / Math.max(far, 1e-6);
  return (far < .15 || ahead >= Math.cos(ROACHES.angle)) && !throughWall(pose, { x: spot.x, z: spot.z, w: 0, d: 0 });
}
