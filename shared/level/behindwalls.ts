// M-203: which rooms of the flat an eye sees, on the floor plan: its own, and through each doorway a wedge of the next one, and so on.
// The phones leave out what stands behind the walls (three.js only leaves out what is beside the picture). When in doubt a room is seen.
import { Vector3, type Camera } from 'three';
import { BALCONY, doors, DOOR_ROOMS, rooms, type Point, type Rect, type RoomId } from './apartment.ts';

/** Seen from the eye: the middle of a wedge and half its width, in radians on the plan. */
export interface Wedge { mid: number; half: number }
/** `box`: only what reaches into it: of the room behind a shut door, what frames the door. */
export interface Sight { room: RoomId; wedge: Wedge; box?: Rect }

const ALL: Wedge = { mid: 0, half: Math.PI };
/** Metres round a doorway (its frame, the thickness of the wall), and round a room (its walls stand on the edge of its area). */
const FRAME = .12, WALL = .06;
/** Radians: what a rounded number may be off. */
const LOOSE = .01;
const turn = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const grown = (r: Rect, by: number): Rect => ({ x: r.x - by, z: r.z - by, w: r.w + 2 * by, d: r.d + 2 * by });
const inside = (r: Rect, at: Point) => at.x >= r.x && at.x <= r.x + r.w && at.z >= r.z && at.z <= r.z + r.d;

/** How wide a box looks from the eye. */
export function wedgeOf(eye: Point, r: Rect): Wedge {
  if (inside(r, eye)) return ALL;
  const mid = Math.atan2(r.z + r.d / 2 - eye.z, r.x + r.w / 2 - eye.x);
  let low = 0, high = 0;
  for (const x of [r.x, r.x + r.w]) for (const z of [r.z, r.z + r.d]) {
    const off = turn(Math.atan2(z - eye.z, x - eye.x) - mid);
    low = Math.min(low, off); high = Math.max(high, off);
  }
  return { mid: mid + (low + high) / 2, half: (high - low) / 2 };
}
/** What two wedges share. */
export function shared(a: Wedge, b: Wedge): Wedge | undefined {
  if (a.half >= Math.PI) return b;
  if (b.half >= Math.PI) return a;
  const off = turn(b.mid - a.mid), low = Math.max(-a.half, off - b.half), high = Math.min(a.half, off + b.half);
  // Two wide ones may meet on both sides: the narrower of them holds both.
  if (a.half + b.half >= Math.PI) return a.half < b.half ? a : b;
  return high + LOOSE < low ? undefined : { mid: a.mid + (low + high) / 2, half: Math.max(0, high - low) / 2 };
}

/** How far a picture reaches to the sides on the plan; one that looks steeply up or down reaches all round. */
export function pictureOf(camera: Camera): Wedge {
  // By the sides alone: a mirror's near plane is its glass, and depth means nothing there.
  const p = camera.projectionMatrix.elements;
  const rays = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector3((x + p[8]) / p[0], (y + p[9]) / p[5], -1).transformDirection(camera.matrixWorld));
  const middle = rays.reduce((sum, ray) => sum.add(ray), new Vector3());
  // Straight up or down in the picture: inside all four of its sides.
  for (const y of [1, -1]) {
    const sides = rays.map((ray, i) => { const n = new Vector3().crossVectors(ray, rays[(i + 1) % 4]); return Math.sign(n.dot(middle)) * n.y * y; });
    if (sides.every((s) => s >= -.05)) return ALL;
  }
  const mid = Math.atan2(middle.z, middle.x), offs = rays.map((ray) => turn(Math.atan2(ray.z, ray.x) - mid));
  const low = Math.min(...offs), high = Math.max(...offs);
  return high - low > Math.PI * .95 ? ALL : { mid: mid + (low + high) / 2, half: (high - low) / 2 + LOOSE };
}

const ways = doors.filter((door) => door.id !== BALCONY).map((door) => ({ id: door.id as string, glass: door.glass, box: grown(door.box, FRAME), between: DOOR_ROOMS.get(door.id)! }));
const floors = rooms.map((room) => ({ id: room.id as RoomId, areas: room.areas.map((area) => grown(area, WALL)) }));

/** `from`: the room it looks into first. `shut`: doors that let nothing through. Every room in it, by the wedge (or wedges) it is seen in. */
export function sightsOf(eye: Point, from: RoomId, picture: Wedge = ALL, shut: (door: string) => boolean = () => false): Sight[] {
  const out: Sight[] = [];
  const enter = (room: RoomId, wedge: Wedge, been: readonly string[]) => {
    // (All of its own room: who stands behind the eye throws a shadow into the picture.)
    out.push({ room, wedge: been.length ? wedge : ALL });
    for (const way of ways) {
      if (been.includes(way.id) || !way.between.includes(room)) continue;
      const within = inside(way.box, eye);
      const through = within ? wedge : shared(wedge, wedgeOf(eye, way.box)), next = way.between[0] === room ? way.between[1] : way.between[0];
      if (!through) continue;
      if (!within && !way.glass && shut(way.id)) out.push({ room: next, wedge: through, box: way.box });
      else enter(next, through, [...been, way.id]);
    }
  };
  enter(from, picture, []);
  return out;
}
/** Is anything of this box in sight? */
export function boxInSight(sights: readonly Sight[], eye: Point, box: Rect) {
  let own: Wedge | undefined;
  return sights.some((it) => (it.box ? [it.box] : floors.find((floor) => floor.id === it.room)!.areas).some((area) =>
    box.x <= area.x + area.w && box.x + box.w >= area.x && box.z <= area.z + area.d && box.z + box.d >= area.z)
    && !!shared(it.wedge, own ??= wedgeOf(eye, box)));
}
/** Is it in a room at all (not in the air, on the stairs or in the red room)? */
export const inFlat = (at: Point) => floors.some((it) => it.areas.some((area) => inside(area, at)));
