// M-130: finds where a film camera can stand in the flat as it is furnished now: everything a shot is about in the picture and nothing in
// front of it. What each shot is about: server/act1.ts.
import type { Frame } from '../shared/moment.ts';
import { doors, furniture, heaters, inRed, onStairs, roomAt, rooms, walls, type Point, type Rect, type RoomId } from '../shared/level/apartment.ts';
import { distanceTo } from '../shared/level/motion.ts';
import { openLeaves } from '../shared/level/swing.ts';

/** Something that has to be seen, at its height. `w`: how much it matters (1). */
export interface Dot extends Point { y: number; w?: number }
export interface Want {
  room: RoomId; closed: readonly string[];
  /** The camera's height. */
  y: number;
  see: readonly Dot[];
  /** Who stands there: seen with their shoulders, and nothing is seen through them. */
  who: readonly Point[];
  /** This is not to be hidden by that head (or how far round it the camera may come: metres beside the line to it). */
  before?: { dot: Dot; head: Point; by: number };
  /** Where these two are, they are apart in the picture. */
  apart?: readonly [Point, Point];
  /** So many metres from this. */
  of: Point; near: number; far: number;
  /** Seen from about there: `of` turns its face that way. */
  face?: Point;
  /** Not from about the same side of `of` as this shot (a cut changes the angle clearly). */
  not?: Point;
  /** Wished for, if it can be. */
  wish?: Point;
  /** The curtain, all of it out of the picture: from there on (HANGS). */
  hangs?: number;
  /** Where people go: nobody is as near to it as `CLEAR`, they would not be drawn. */
  way?: readonly Point[];
}
const CLEAR = .8, TALL = 2.6, LEAF = 2.05, CURTAIN = 2, /** A chair's. */ BACK = 1;
/** Its curtain is drawn aside: it hangs along the front, from here on (parts of its length). */
const CURTAINED = 'bathtub', HANGS = .58;
/** Vertical, degrees; the picture is 16:9. */
const LEAST = 34, MOST = 64, WIDE = 16 / 9;
/** So much of its height is left between the black bars. */
const SEEN = .8;
/** Half a body, metres. */
const BODY = .24;
const D = 180 / Math.PI;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z);
const apartOf = (at: Point, a: Point, b: Point) => Math.abs(wrap(bearing(at, a) - bearing(at, b)));

interface Block { box: Rect; h: number; /** It hangs: free below this. */ from?: number }
/** What hangs on the walls at the height of a head; the layout has only what stands on the floor (tools/rooms: hall, kitchen).
 *  `HEAD`: half a head deeper than they are: a face is seen whole beside them. */
const HEAD = .14;
const HUNG: Block[] = [
  // The shelf with the lavender; the kitchen's cupboards; its hood.
  { box: { x: 5.333, z: 7.05, w: .12 + HEAD, d: .6 }, from: 1.41, h: 1.66 },
  { box: { x: 8.848, z: 6.83 - HEAD, w: 3.85, d: .32 + HEAD }, from: 1.45, h: 2.15 },
  { box: { x: 9.06, z: 6.73 - HEAD, w: .58, d: .42 + HEAD }, from: 1.51, h: 1.6 },
];
/** What can be in the way in and around `room`. */
export function blocks(room: RoomId, closed: readonly string[], hangs = HANGS): Block[] {
  const areas = rooms.find((r) => r.id === room)!.areas as readonly Rect[];
  const touches = (b: Rect) => areas.some((a) => b.x < a.x + a.w + 1.5 && b.x + b.w > a.x - 1.5 && b.z < a.z + a.d + 1.5 && b.z + b.d > a.z - 1.5);
  return [...HUNG, ...walls.map((box) => ({ box, h: TALL })), ...furniture.filter((f) => !f.hidden && f.height > .05).map((f) => ({ box: f.box, h: /chair|stool/i.test(f.kind + f.id) ? Math.max(BACK, f.height) : f.height })),
    ...furniture.filter((f) => f.id === CURTAINED).map(({ box: b }) => ({ box: { x: b.x + b.w * hangs, z: b.z + b.d - .06, w: b.w * (1 - hangs), d: .06 }, h: CURTAIN })),
    ...doors.map((d) => ({ box: closed.includes(d.id) ? d.box : openLeaves.get(d.id)!, h: LEAF }))].filter(({ box }) => touches(box));
}
/** Is the straight line from the camera to it cut? The last bit does not count: things stand against walls. */
export function hidden(eye: Dot, dot: Dot, all: readonly Block[], step = .06) {
  const n = Math.ceil(Math.hypot(dot.x - eye.x, dot.z - eye.z) / step), end = Math.max(1, n - Math.round(.12 / step));
  const x0 = Math.min(eye.x, dot.x), x1 = Math.max(eye.x, dot.x), z0 = Math.min(eye.z, dot.z), z1 = Math.max(eye.z, dot.z);
  for (const { box, h, from = 0 } of all) if (box.x < x1 && box.x + box.w > x0 && box.z < z1 && box.z + box.d > z0) for (let i = 0; i < end; i++) {
    const k = i / n, x = eye.x + (dot.x - eye.x) * k, z = eye.z + (dot.z - eye.z) * k;
    const at = eye.y + (dot.y - eye.y) * k;
    if (x > box.x && x < box.x + box.w && z > box.z && z < box.z + box.d && at < h && at > from) return true;
  }
  return false;
}
/** Is it seen from there, with nothing and nobody before it? */
export function sees(eye: Dot, dot: Dot, want: Pick<Want, 'room' | 'closed' | 'who'>, /** Finer: an open leaf seen along its edge counts too. */ step?: number) { return !hidden(eye, dot, blocks(want.room, want.closed), step) && !want.who.some((p) => behind(eye, dot, p)); }
/** The best place there is. Never none: a poor one is still a picture. */
export function find(want: Want): Frame {
  const { room, y, see, of } = want, all = blocks(room, want.closed, want.hangs), areas = rooms.find((r) => r.id === room)!.areas as readonly Rect[];
  // Cupboards hang over a counter (the layout only has the counter): no camera under them.
  const under = furniture.filter((f) => f.kind === 'counter' && !f.hidden);
  let best: Dot = { ...of, y }, least = Infinity;
  for (const a of areas) for (let x = a.x + .1; x < a.x + a.w; x += .15) for (let z = a.z + .1; z < a.z + a.d; z += .15) {
    const eye = { x, y, z }, d = Math.hypot(x - of.x, z - of.z);
    if (d > want.far + 1.5 || inRed(eye) || onStairs(eye) || roomAt(eye) !== room || all.some(({ box, h }) => h + .12 > y && distanceTo(eye, box) < .16) || heaters.some((h) => distanceTo(eye, h.box) < .16) || under.some((f) => distanceTo(eye, f.box) < .16)) continue;
    let bad = Math.max(0, want.near - d) * 6 + Math.max(0, d - want.far) * 3;
    for (const p of want.way ?? []) bad += Math.max(0, CLEAR - Math.hypot(p.x - x, p.z - z)) * 60;
    if (want.wish) bad += Math.hypot(want.wish.x - x, want.wish.z - z) * .8;
    if (want.face) bad += Math.max(0, apartOf(of, eye, want.face) - .9) * 2.2;
    if (want.not) bad += Math.max(0, .9 - apartOf(of, eye, want.not)) * 3;
    if (want.apart) bad += Math.max(0, .4 - apartOf(eye, ...want.apart)) * 7;
    const wide = [...see, ...shoulders(eye, want.who)], { half, up } = across(eye, wide);
    bad += Math.max(0, half - .74) * 7 + Math.max(0, up + .1 - TALLEST) * 8;
    if (bad >= least) continue;
    for (const dot of see) if (hidden(eye, dot, all) || want.who.some((p) => behind(eye, dot, p))) bad += 3 * (dot.w ?? 1);
    if (want.before && behind(eye, want.before.dot, want.before.head, want.before.by)) bad += 12;
    if (bad < least) { least = bad; best = eye; }
  }
  return frame(best, [...see, ...shoulders(best, want.who)]);
}
const TALLEST = 2 * Math.atan(Math.tan(MOST / 2 / D) * SEEN);
/** Is it somebody else's body the camera would have to look through? */
export function behind(eye: Point, dot: Point, body: Point, by = BODY) {
  const dx = dot.x - eye.x, dz = dot.z - eye.z, l = Math.hypot(dx, dz), k = ((body.x - eye.x) * dx + (body.z - eye.z) * dz) / (l * l);
  return Math.hypot(dot.x - body.x, dot.z - body.z) > .05 && k > 0 && k < 1 && Math.abs((body.x - eye.x) * dz - (body.z - eye.z) * dx) / l < by;
}
const shoulders = (eye: Point, who: readonly Point[]): Dot[] => who.flatMap((p) => { const l = Math.hypot(p.x - eye.x, p.z - eye.z) || 1, x = (p.z - eye.z) / l * BODY, z = -(p.x - eye.x) / l * BODY; return [{ x: p.x + x, z: p.z + z, y: 1.35 }, { x: p.x - x, z: p.z - z, y: 1.35 }]; });
/** The middle of them all, how far they reach to each side, and from the lowest to the highest (radians). */
function across(eye: Dot, see: readonly Dot[]) {
  const first = bearing(eye, see[0]), offs = see.map((p) => wrap(bearing(eye, p) - first)), lo = Math.min(...offs), hi = Math.max(...offs);
  const ups = see.map((p) => Math.atan2(p.y - eye.y, Math.hypot(p.x - eye.x, p.z - eye.z))), low = Math.min(...ups), high = Math.max(...ups);
  return { mid: first + (lo + hi) / 2, half: (hi - lo) / 2, up: high - low, /** Too much for one picture: faces before floors. */ tilt: Math.max((low + high) / 2, high + .08 - TALLEST / 2) };
}
/** From there, everything in it with some air round it. */
function frame(eye: Dot, see: readonly Dot[]): Frame {
  const { mid, half, up, tilt } = across(eye, see), side = Math.min(half + .1, 1.2), r = (n: number) => Math.round(n * 1000) / 1000;
  const fov = Math.max(2 * Math.atan(Math.tan(side) / WIDE), 2 * Math.atan(Math.tan(up / 2 + .06) / SEEN)) * D;
  return { x: r(eye.x), y: r(eye.y), z: r(eye.z), tx: r(eye.x + Math.sin(mid) * 2), ty: r(eye.y + Math.tan(tilt) * 2), tz: r(eye.z + Math.cos(mid) * 2), fov: Math.round(Math.max(LEAST, Math.min(MOST, fov)) * 10) / 10 };
}
/** The same place, turned to the left: what was in the middle is so much of the picture's width further right (the button is in the middle). */
export const leftward = (f: Frame, share: number): Frame => { const dx = f.tx - f.x, dz = f.tz - f.z, k = 2 * share * Math.tan(f.fov * Math.PI / 360) * 16 / 9; return { ...f, tx: f.tx + dz * k, tz: f.tz - dx * k }; };
/** The same place, looking up by so many radians, with a picture this high. */
export const lifted = (f: Frame, by: number, fov: number): Frame => { const l = Math.hypot(f.tx - f.x, f.tz - f.z); return { ...f, ty: f.y + Math.tan(Math.atan2(f.ty - f.y, l) + by) * l, fov }; };
/** The same shot, crept in by `share`: nearer, never past anything. */
export const nearer = (f: Frame, metres: number): Frame => { const dx = f.tx - f.x, dy = f.ty - f.y, dz = f.tz - f.z, k = metres / Math.hypot(dx, dy, dz); return { ...f, x: f.x + dx * k, y: f.y + dy * k, z: f.z + dz * k, tx: f.tx + dx * k, ty: f.ty + dy * k, tz: f.tz + dz * k }; };
