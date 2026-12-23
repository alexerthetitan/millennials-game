// M-033 B: the flat's three mirrors, measured on the model (they hang on the walls: no layout moves them). `way`: where the
// glass faces.
import type { Point, RoomId } from './apartment.ts';

export interface Mirror extends Point { room: RoomId; way: Point; half: number }
export const MIRRORS: readonly Mirror[] = [
  { room: 'bath', x: 6.68, z: 2.51, way: { x: -1, z: 0 }, half: .23 },
  { room: 'bath2', x: 5.55, z: 12.09, way: { x: 0, z: -1 }, half: .23 },
  { room: 'hall', x: 6.95, z: 6.23, way: { x: 0, z: -1 }, half: .3 },
];

/** Does somebody standing here look into it, at themselves: right before the glass (a step to its side it shows only a wall), within `reach`, the glass within `cone` radians of the middle? */
export function facing(eye: Point & { yaw: number }, mirror: Mirror, reach: number, cone: number) {
  const dx = mirror.x - eye.x, dz = mirror.z - eye.z, far = Math.hypot(dx, dz);
  if (far > reach || far < .2 || -(dx * mirror.way.x + dz * mirror.way.z) < far * .5 || Math.abs(dx * mirror.way.z - dz * mirror.way.x) > mirror.half + .1) return false;
  return -Math.sin(eye.yaw) * dx - Math.cos(eye.yaw) * dz >= far * Math.cos(cone);
}
