// M-130: the blanket of the bill's chase: folded on the floor beside them, or over the radiator. The camera keeps it in the picture
// (server/act1.ts), every screen draws it there (props.ts).
import { heaters, roomAt, type Point, type Rect, type RoomId } from '../level/apartment.ts';
import { blocked } from '../level/motion.ts';

/** Metres: folded, and hanging. */
export const FOLDED = { w: .46, h: .17, d: .34 }, HUNG = { w: 1.05, out: .16, top: .72, down: .5 } as const;
const BESIDE = .55;
export interface Lie extends Point { yaw: number }

/** The middle of the radiator's front where they stand, and the way it faces. */
export function radiatorAt(room: RoomId, you: Point): Lie & { w: number } {
  const { box, normal }: { box: Rect; normal: Point } = heaters.find((h) => h.room === room)!, long = normal.x ? box.d : box.w, w = Math.min(HUNG.w, long), low = normal.x ? box.z : box.x;
  const along = Math.max(low + w / 2, Math.min(low + long - w / 2, normal.x ? you.z : you.x));
  return { ...(normal.x ? { x: normal.x > 0 ? box.x + box.w : box.x, z: along } : { x: along, z: normal.z > 0 ? box.z + box.d : box.z }), yaw: Math.atan2(normal.x, normal.z), w };
}
/** On free floor beside them, a step from the wall. */
export function foldedAt(room: RoomId, you: Point, closed: readonly string[] = []): Lie {
  const hot = radiatorAt(room, you), out = { x: Math.sin(hot.yaw), z: Math.cos(hot.yaw) };
  let best: Point = you, least = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * 2 * Math.PI, p = { x: you.x + Math.cos(a) * BESIDE, z: you.z + Math.sin(a) * BESIDE };
    const off = (p.x - hot.x) * out.x + (p.z - hot.z) * out.z, bad = (blocked(p, [...closed]) || roomAt(p) !== room ? 9 : 0) + Math.abs(off - .7);
    if (bad < least - 1e-6) { least = bad; best = p; }
  }
  // (Its sides to their hands.)
  return { x: best.x, z: best.z, yaw: Math.atan2(you.x - best.x, you.z - best.z) };
}
