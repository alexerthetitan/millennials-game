import { furniture, LANDING, RED, walls, WALL_HEIGHT, widen, type Point, type Rect, type RoomId } from './apartment.ts';
import { onLayout } from './layout.ts';

export interface Feed {
  id: RoomId;
  slot: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
}

/** Security-camera mount height and the height it aims at, in metres. */
export const CAMERA = { height: 2.48, aimHeight: .66, fov: 74, aspect: 16 / 9 } as const;

// Same rough order as the plan, leaving slot 4 for the shared instrument panel.
// Mounts and aims as measured on plan v3; `widen` moves the ones east of the thick hall wall with their rooms.
export const feeds: Feed[] = [
  // Plan v3: one ceiling corner per room, aimed across it. The hall camera looks down the corridor from its top end,
  // so it sees the eject drop, Sebi's clothes and mirror stops and the corridor doors.
  { id: 'living', slot: 0, x: 11.3, z: 4.3, tx: 9.2, tz: 1.77 }, // in front of the SE pilaster
  { id: 'hall', slot: 1, x: 6.59, z: 4.77, tx: 5.98, tz: 9.5 },
  // NE corner over the bench, facing the counter: sees the whole kitchen at 1 m (the SW one had the upper cabinets
  // and the fridge across half the frame, M-019/M-021).
  { id: 'kitchen', slot: 2, x: 12.15, z: 4.85, tx: 8.9, tz: 6.5 },
  { id: 'bath', slot: 3, x: 4.95, z: 3.58, tx: 6.0, tz: 1.92 },
  { id: 'bath2', slot: 5, x: 5.32, z: 10.38, tx: 6.17, tz: 11.62 },
  // NE corner, by the bed: sees the TV's screen with Sebi in front of it, the door and the balcony doorway. The SE one
  // hung just behind the screen's plane (M-092; it was x: 4.71, z: 4.8, tx: 2.23, tz: 2.23).
  { id: 'sebi', slot: 6, x: 4.7, z: .6, tx: 2.6, tz: 3.2 },
  { id: 'andrei', slot: 7, x: 5.11, z: 8.53, tx: 3.14, tz: 6.47 },
  { id: 'gaming', slot: 8, x: 5.11, z: 8.73, tx: 3.14, tz: 10.86 },
].map((feed) => ({ ...feed, id: feed.id as RoomId, x: widen(feed.x), tx: widen(feed.tx) }));

/** The feed as it is in this act: from the flip on, Andrei's camera is the red room's (a copy of Sebi's room). */
export function feedView(feed: Feed, act: number, stairs = false): Feed {
  if (act !== 3 || feed.id !== RED.door) return feed;
  if (stairs) return { ...feed, ...STAIR_CAMERA };
  return redFeed ??= redView(feed);
}
/** M-032: during the climb it is the stairwell's: from its south-west corner, over the door, the lift and both flights. */
const STAIR_CAMERA = { x: LANDING.x + .2, z: LANDING.z + LANDING.d - .2, tx: 9.5, tz: 11.1 };
/** The red room keeps the mount Sebi's room had before M-092 (in Sebi's room's metres): the blood by the bed and the red
 *  clock are in its picture, and it has no TV to show. */
const RED_CAMERA = { x: 4.71, z: 4.8, tx: 2.23, tz: 2.23 };
let redFeed: Feed | undefined;
function redView(feed: Feed): Feed {
  const { x, z, tx, tz } = RED_CAMERA;
  return { ...feed, x: x + RED.dx, z, tx: tx + RED.dx, tz };
}

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

// The same frame three's lookAt builds for a camera (up = +y).
const frames = new Map(feeds.map((feed) => {
  const eye: V = [feed.x, CAMERA.height, feed.z];
  const forward = unit(sub([feed.tx, CAMERA.aimHeight, feed.tz], eye));
  const right = unit(cross(forward, [0, 1, 0]));
  return [feed.id, { eye, forward, right, up: cross(right, forward) }];
}));

/** The narrowest TV we plan for (16:10 laptops): the feed picture is a third of the screen each way. */
const NARROWEST = 16 / 10;

/** Is a point `height` metres above the floor inside the room camera's picture, and not behind tall furniture?
 *  `margin` < 1 keeps it off the edges. */
export function onCamera(room: RoomId, at: Point, height = 1, margin = .92) {
  const frame = frames.get(room);
  if (!frame) return false;
  const d = sub([at.x, height, at.z], frame.eye);
  const depth = dot(d, frame.forward);
  if (depth < .3) return false;
  const tan = Math.tan(CAMERA.fov * Math.PI / 360) * margin;
  const inside = Math.abs(dot(d, frame.up) / depth) <= tan && Math.abs(dot(d, frame.right) / depth) <= tan * NARROWEST;
  return inside && !hidden(frame.eye, [at.x, height, at.z]);
}

const occluders: { box: Rect; height: number }[] = [];
const fillOccluders = () => occluders.splice(0, occluders.length,
  ...furniture.filter((piece) => piece.solid && !piece.hidden), ...walls.map((box) => ({ box, height: WALL_HEIGHT })));
fillOccluders();
onLayout(fillOccluders);

/** Does the sight line pass through a wall or a solid piece of furniture (as its box, up to its height)? */
function hidden(eye: V, to: V) {
  return occluders.some(({ box, height }) => {
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[eye[0], to[0] - eye[0], box.x, box.x + box.w], [eye[1], to[1] - eye[1], 0, height],
      [eye[2], to[2] - eye[2], box.z, box.z + box.d]]) {
      if (Math.abs(d) < 1e-12) { if (p <= lo || p >= hi) return false; continue; }
      let u = (lo - p) / d, v = (hi - p) / d;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
      if (t0 >= t1) return false;
    }
    return t1 - t0 > 1e-6;
  });
}
