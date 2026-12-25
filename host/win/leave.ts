// M-045: who leaves the room while the credits roll, when, and along which way. Pure: everything follows from the clock.
import type { Character } from '../../shared/constants.ts';
import { DOOR, LINE, walkOrder } from './places.ts';
import { SHOTS } from './timeline.ts';

export type Leaver = Character | 'sebi';
type Point = readonly [x: number, z: number];
/** Metres a second: slowly. */
export const SPEED = .72;
/** How far the Walk clip goes in one of its seconds, by the planted foot (measured on the packed models): the clip's
 *  time is the way walked over this, so the foot on the floor stays there. */
export const STRIDE: Record<Leaver, number> = { klax: 2.22, rada: 2.42, marica: 2.47, alex: 2.32, sebi: 2.32 };
const OUT: readonly Point[] = [[DOOR.x, 4.2], [DOOR.x, 5.6]];
/** First to last. `gap`: how long after them the next one goes, so that nobody walks into anybody. */
const ORDER: readonly { who: Leaver; stand: Point; yaw: number; way: readonly Point[]; gap: number }[] = [
  { who: 'klax', stand: [8.15, 3.95], yaw: 1.75, way: [], gap: 2.8 },
  { who: 'rada', stand: [8, 2.95], yaw: 1.2, way: [[8.14, 3.45]], gap: 3.4 },
  { who: 'marica', stand: [7.62, 3.4], yaw: 1.5, way: [[7.8, 3.7]], gap: 3.2 },
  { who: 'alex', stand: [8.4, 2.62], yaw: .8, way: [[8.05, 3.2]], gap: 4.6 },
  { who: 'sebi', stand: [10, 2.75], yaw: .15, way: [[8.7, 2.6], [8.1, 3.1], [7.95, 3.7]], gap: 0 },
];
/** The first one goes this long after the title appeared. */
const FIRST = 3.6;
/** Sebi is on his knees; he gets up this long before he goes. */
export const GET_UP = [4.4, 2.4] as const;

export interface Exit {
  who: Leaver;
  /** Seconds after the title appeared. */
  start: number;
  /** Turned this way until then. */
  yaw: number;
  path: readonly Point[];
  length: number;
}
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The ones who played and Sebi, who always goes last. Whoever is missing leaves no hole. */
export function exits(cast: readonly Character[]): Exit[] {
  let start = FIRST;
  return ORDER.filter(({ who }) => who === 'sebi' || cast.includes(who)).map(({ who, stand, yaw, way, gap }) => {
    const path = [stand, ...way, ...OUT];
    const exit = { who, start, yaw, path, length: path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0) };
    start += gap;
    return exit;
  });
}

/** Seconds from standing to walking. */
const RAMP = .8;
/** How far they have walked at `t`. */
export function walked(exit: Exit, t: number) {
  const since = Math.max(0, t - exit.start);
  return SPEED * (since < RAMP ? since * since / RAMP / 2 : since - RAMP / 2);
}
/** When their feet come down: the clip's do at a quarter and three quarters of its 2/3 s. */
export function footfalls(exit: Exit) {
  const times: number[] = [];
  for (let way = STRIDE[exit.who] / 6; way < exit.length; way += STRIDE[exit.who] / 3) times.push(exit.start + RAMP / 2 + way / SPEED);
  return times;
}
/** M-116, shot 8: how far each one is on the way to the door (0 to 1), where they stop, and their clip's second. */
export const toDoor = (place: number, u: number) => ({ walked: Math.min(1, Math.max(0, (u + 1 - place * .55) / 2.2)), stopAt: place === LINE.length - 1 ? .36 : .95 - place * .19 });
export const doorClip = (i: number, t: number) => (t - 3.2) * .8 + i;
/** When their feet come down there, in the scene's seconds: the clip's do at a quarter and three quarters of its 2/3 s. */
export function doorfalls(cast: readonly Character[]) {
  const order = walkOrder(cast), falls: { who: Character; at: number }[] = [];
  LINE.forEach((who, i) => {
    const place = order.get(who);
    if (place === undefined) return;
    for (let n = Math.ceil((doorClip(i, SHOTS.door) - 1 / 6) * 3); ; n++) {
      const at = 3.2 + (1 / 6 + n / 3 - i) / .8, { walked, stopAt } = toDoor(place, at - SHOTS.door);
      if (walked > stopAt) break;
      if (walked > 0) falls.push({ who, at });
    }
  });
  return falls;
}
function on(path: readonly Point[], way: number): Point {
  let left = Math.max(0, way);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]], length = distance(a, b);
    if (left <= length || i === path.length - 1) {
      const k = Math.min(1, left / length);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    left -= length;
  }
  return path[0];
}
/** Where that is, and the way they walk there: the corners are cut by a quarter of a metre. */
export function spot(exit: Exit, way: number) {
  const a = on(exit.path, way - .25), b = on(exit.path, way + .25), near = Math.min(.25, way);
  const from = on(exit.path, way - near), to = on(exit.path, way + near);
  return { x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
