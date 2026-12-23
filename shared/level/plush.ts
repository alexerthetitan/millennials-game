// M-056, floor 1: where the plush animals sit, stand and look round a door frame, and who has one in view. Pure numbers for the
// server (which moves them) and for the phones (which hold a picture they are looking at).
import { EYE_HEIGHT, ITEMS, PLUSH } from '../constants.ts';
import { doors, FRONT_OPEN, frontDoor, furniture, heaters, landingWalls, onStairs, roomAt, rooms, walls, type Point, type RoomId } from './apartment.ts';
import { containers, frontPoint } from './items.ts';
import { onLayout } from './layout.ts';
import { blocked, crosses, distanceTo, hideSpots, RADIUS, spotRoom, throughWall } from './motion.ts';
import { inSweep } from './swing.ts';
import type { Snapshot } from '../protocol.ts';

/** In the order they come. The snapshot has them in this order too. */
export const PLUSH_KINDS = ['rabbit', 'bear', 'cat', 'lamb'] as const;
export type PlushKind = typeof PLUSH_KINDS[number];
export type PlushPose = 'sit' | 'stand' | 'walk' | 'peek';

/** Metres: half the width of a body with its arms; the middle of the head over the floor and half its width; how far one that
 *  looks round a corner leans (radians). */
export const PLUSH_SIZE = { half: .2, head: .525, face: .156, lean: .32 } as const;

/** `yaw`: atan2(dx, dz) of the way the body faces. `lean`: to its right (1) or its left (-1). `door`: the doorway it is at. */
export interface Place extends Point { yaw: number; lean?: -1 | 1; door?: typeof doors[number]['id'] }

const NORTH = Math.PI, SOUTH = 0, EAST = Math.PI / 2, WEST = -Math.PI / 2;
/** Beside the doorways of the four rooms, never in them. Where a side is missing there is no floor for one: the cube shelf and
 *  the kitchen's wall stand right beside the living room's door, the open leaves and the light switches take most of the
 *  rooms' sides, and the nook before Sebi's door is as narrow as the door (there they stand round its corner). */
export const SEBI_HALL: Place = { x: 5.52, z: 4.95, yaw: WEST, lean: 1, door: 'sebi' };
export const SEBI_ROOM: Place = { x: 4.58, z: 3.4, yaw: SOUTH, lean: 1, door: 'sebi' };
/** The far end of the hall. */
export const HALL_END: Place = { x: 5.53, z: 9.03, yaw: WEST, lean: -1, door: 'gaming' };
const PLACES: readonly Place[] = [
  SEBI_HALL, SEBI_ROOM, HALL_END,
  { x: 8.15, z: 5.53, yaw: EAST, lean: 1, door: 'kitchen' }, { x: 8.14, z: 6.88, yaw: EAST, lean: -1, door: 'kitchen' },
  { x: 7.42, z: 5.35, yaw: NORTH, lean: 1, door: 'living' }, { x: 7.52, z: 3.6, yaw: SOUTH, lean: -1, door: 'living' },
  // Round the two ends of the wall in the middle of the hall.
  { x: 6.45, z: 6.44, yaw: EAST, lean: -1 }, { x: 7.47, z: 6.44, yaw: WEST, lean: 1 },
  // In the rooms and the hall, against something.
  { x: 1.45, z: 2.85, yaw: EAST }, { x: 4.58, z: 2.2, yaw: WEST }, { x: 2.2, z: 3.45, yaw: EAST },
  { x: 7.55, z: 1.95, yaw: EAST }, { x: 8.7, z: 2.9, yaw: SOUTH }, { x: 10.95, z: 2.8, yaw: WEST }, { x: 9.85, z: 5.7, yaw: SOUTH }, { x: 11.2, z: 6.4, yaw: WEST },
  { x: 4.2, z: 9.5, yaw: SOUTH }, { x: 2.7, z: 10.1, yaw: EAST }, { x: 5.55, z: 7.3, yaw: EAST }, { x: 6.55, z: 5.45, yaw: SOUTH },
];

/** On the sofa of the living room, side by side, facing the room. `y`: its seat. */
const sofa = () => furniture.find((f) => f.id === 'livingSofa')!.box;
export const PLUSH_SEAT = { y: .43, gap: .4 } as const;
export const seatOf = (i: number): Place => { const b = sofa(); return { x: b.x + b.w / 2 + (i - 1.5) * PLUSH_SEAT.gap, z: b.z + b.d / 2 + .1, yaw: SOUTH }; };
/** M-050's big unicorn makes room for them: on the floor before the sofa's west end, off the way to the wardrobe. */
export const unicornSpot = (): Point => { const b = sofa(); return { x: b.x + .22, z: b.z + b.d + .27 }; };
/** In the front doorway, when everybody has left. */
export const FAREWELL: readonly Place[] = [{ x: 7.59, z: 10.2, yaw: SOUTH }, { x: 8.01, z: 10.2, yaw: SOUTH }, { x: 7.8, z: 9.95, yaw: SOUTH }, { x: 8.1, z: 9.8, yaw: SOUTH }];

/** The middle of the head of one that stands there. */
export function headOf(at: Point & { yaw: number; lean?: number }): Point {
  const off = (at.lean ?? 0) * Math.sin(PLUSH_SIZE.lean) * PLUSH_SIZE.head;
  return { x: at.x - Math.cos(at.yaw) * off, z: at.z + Math.sin(at.yaw) * off };
}

/** Is a point `to` metres before, `side` metres beside and `y` above the floor on a phone tipped `pitch` up? Its lower corners reach
 *  far round when it looks down. A little more than the widest phone's picture. */
function onPhone(to: number, side: number, y: number, pitch: number) {
  const up = y - EYE_HEIGHT, deep = to * Math.cos(pitch) + up * Math.sin(pitch), high = up * Math.cos(pitch) - to * Math.sin(pitch);
  return deep > 0 && Math.abs(high) <= deep * PICTURE && Math.abs(side) <= deep * PICTURE * 2.4;
}
/** Half its height at 1 m: 66 degrees (client/play.ts) and a tenth. */
const PICTURE = Math.tan(33 * Math.PI / 180) * 1.1;

/** Has somebody at `eye` this animal in view? `yaw`: the player's (forward is -sin, -cos). Walls and the leaves in `shut` hide it;
 *  furniture does not count, so it is rather seen too often than not enough. */
export function inPicture(eye: Point & { yaw: number; pitch?: number }, at: Point & { yaw: number; lean?: number }, shut: readonly string[]): boolean {
  const far = Math.hypot(at.x - eye.x, at.z - eye.z);
  if (far >= PLUSH.range) return false;
  if (far < .45) return true;
  const side = { x: (at.z - eye.z) / far * PLUSH_SIZE.half, z: -(at.x - eye.x) / far * PLUSH_SIZE.half }, head = headOf(at);
  // Feet, head, and both edges of each: an ear past the frame is seen too.
  return [at, head].some((p) => [-1, 0, 1].some((k) => {
    const to = { x: p.x + side.x * k, z: p.z + side.z * k }, dx = to.x - eye.x, dz = to.z - eye.z, before = -Math.sin(eye.yaw) * dx - Math.cos(eye.yaw) * dz;
    return (before >= Math.hypot(dx, dz) * Math.cos(PLUSH.cone) - 1e-9 || eye.pitch !== undefined && [0, .3, .6, .9].some((y) => onPhone(before, Math.cos(eye.yaw) * dx - Math.sin(eye.yaw) * dz, y, eye.pitch!)))
      && clearLine(eye, to, shut);
  }));
}
/** No wall and no shut leaf between the two. One sees through the glass doors. */
export function clearLine(a: Point, b: Point, shut: readonly string[]) {
  return !walls.some((w) => w !== frontDoor && crosses(a, b, w)) && !landingWalls.some((w) => crosses(a, b, w))
    && (shut.includes(FRONT_OPEN) || !crosses(a, b, frontDoor)) && !doors.some((d) => !d.glass && shut.includes(d.id) && crosses(a, b, d.box));
}

/** How much of the doorway `id` is left to walk through beside these (metres). */
export function freeWidth(id: string, animals: readonly (Point & { yaw: number; lean?: number })[]) {
  const { box } = doors.find((d) => d.id === id)!, tall = box.d > box.w;
  const [lo, hi] = tall ? [box.z, box.z + box.d] : [box.x, box.x + box.w];
  let from = lo, to = hi;
  for (const a of animals) {
    for (const [p, r] of [[a, PLUSH_SIZE.half * .8], [headOf(a), PLUSH_SIZE.face]] as const) {
      if (distanceTo(p, box) > .4) continue;
      const v = tall ? p.z : p.x;
      if (v + r <= lo || v - r >= hi) continue;
      if (v < (lo + hi) / 2) from = Math.max(from, v + r); else to = Math.min(to, v - r);
    }
  }
  return Math.max(0, to - from);
}

/** May one settle here? Free floor, out of every doorway and every leaf's way, and never before something there is to do: a
 *  switch, a radiator, a cupboard, a bed or wardrobe to hide in, the bathroom. */
export function mayStand(at: Point, closed: readonly string[]): boolean {
  const room = roomAt(at);
  if (!rooms.some((r) => r.areas.some((a) => distanceTo(at, a) === 0))) return false;
  if (onStairs(at) || room === 'andrei' || room === 'bath' || room === 'bath2' || blocked(at, [...closed])) return false;
  if (rooms.some((r) => r.id === room && Math.hypot(r.switch.x - at.x, r.switch.z - at.z) < .4)) return false;
  if (hideSpots.some((s) => spotRoom.get(s.id) === room && distanceTo(at, s.box) < .6 && !throughWall(at, s.box))) return false;
  if (heaters.some((h) => h.room === room && distanceTo(at, h.box) < .55 && !throughWall(at, h.box))) return false;
  if (containers.some((c) => {
    if (c.room !== room) return false;
    const a = frontPoint(c, c.span[0]), b = frontPoint(c, c.span[1]);
    return distanceTo(at, { x: Math.min(a.x, b.x), z: Math.min(a.z, b.z), w: Math.abs(a.x - b.x), d: Math.abs(a.z - b.z) }) < .6;
  })) return false;
  if (doors.some((d) => inSweep(d.id, at, .1))) return false;
  // In front of an opening, up to a step away; the bathroom's wider.
  return ![...doors, { id: 'front', box: frontDoor }].some(({ id, box }) => {
    const wide = id === 'bath' ? .45 : .12, off = id === 'bath' || id === 'front' ? .7 : .6;
    return box.w > box.d ? Math.abs(at.z - box.z - box.d / 2) < off && at.x > box.x - wide && at.x < box.x + box.w + wide
      : Math.abs(at.x - box.x - box.w / 2) < off && at.z > box.z - wide && at.z < box.z + box.d + wide;
  });
}
/** Nothing that lies on the floor there. */
export const offItems = (at: Point, things: readonly Point[]) => things.every((t) => Math.hypot(t.x - at.x, t.z - at.z) >= ITEMS.pickReach / 2);

/** The places above that are free, and every other bit of floor one may stand on (20 cm apart, rarely tight), with these doors shut. */
const found = new Map<string, { spots: Place[]; floor: Point[] }>();
onLayout(() => found.clear());
export function places(closed: readonly string[]) {
  const key = doors.map((d) => d.id).filter((id) => closed.includes(id)).join();
  let all = found.get(key);
  if (!all) {
    const floor: Point[] = [], shut = [FRONT_OPEN, ...key ? key.split(',') : []];
    for (let i = 1; i < 60; i++) for (let j = 1; j < 60; j++) {
      const at = { x: i * .2 + .05, z: j * .2 + .05 };
      if (mayStand(at, shut)) floor.push(at);
    }
    // Nobody looks round the frame of a shut door.
    all = { spots: PLACES.filter((p) => mayStand(p, shut) && !(p.door && shut.includes(p.door))), floor };
    found.set(key, all);
  }
  return all;
}
/** The rooms they may be in while the colours are played: all but the hall. */
export const offSquares = (at: Point) => roomAt(at) as RoomId !== 'hall';
export { PLACES as PLUSH_PLACES, RADIUS as PLUSH_WALK };

/** The rooms whose cameras are gone for a moment on the TV: from one of them an animal goes, in another it appears. */
export function darkRooms(state: Pick<Snapshot, 'tick' | 'stairs'>): readonly RoomId[] {
  const cut = state.stairs?.plush?.cut;
  return cut && state.tick >= cut.tick && state.tick < cut.tick + PLUSH.darkTicks ? cut.rooms : [];
}
