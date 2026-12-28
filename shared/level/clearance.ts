// M-128: room for bodies in a filmed scene. A clip carries heads and hands well past the feet it stands on (Sebi bent forward: half a metre),
// so a place with free floor may still put a face through a wall or a pane. Ask here, for the whole path of the clip, before playing it.
import { inRed, rooms, type Point, type RoomId } from './apartment.ts';
import { blocked } from './motion.ts';

/** Metres kept round every point of a path; and what stands no higher than this they go over. */
export const HEAD = .1, OVER = .8, FOOT = .04;
/** Where a head or a hand gets to: metres to the left and ahead of the place, for someone who looks along its yaw. */
export type Path = readonly (readonly [left: number, ahead: number])[];
export type Place = Point & { yaw: number };

export const along = ({ x, z, yaw }: Place, path: Path): Point[] => path.map(([left, ahead]) =>
  ({ x: x - Math.sin(yaw) * ahead - Math.cos(yaw) * left, z: z - Math.cos(yaw) * ahead + Math.sin(yaw) * left }));
/** Inside one of its walls' rectangles: roomAt() names a room for any point, also for one outside the flat. No room given: of any of them. */
export const within = (at: Point, room?: RoomId) => inRed(at) || rooms.some((r) => (!room || r.id === room) && r.areas.some((a) => at.x >= a.x && at.x <= a.x + a.w && at.z >= a.z && at.z <= a.z + a.d));
const inside = ({ x, z }: Point, room?: RoomId) => within({ x: x - HEAD / 2, z: z - HEAD / 2 }, room) && within({ x: x + HEAD / 2, z: z + HEAD / 2 }, room);
/** None of the path in a wall, a pane, a door as it stands now, or furniture higher than OVER. `room`: and all of it in this room; without
 *  it, it may lead through an open door. `closed`: the snapshot's. `over`: furniture up to so high does not count; 0 for feet, which may go nearer (FOOT). */
export const clearPath = (at: Place, path: Path, closed: string[], room?: RoomId, over = OVER) =>
  along(at, path).every((p) => inside(p, room) && !blocked(p, closed, over ? HEAD : FOOT, over));
