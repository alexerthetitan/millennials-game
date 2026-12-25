// M-112: the house's own events, as far as every page and the server agree on them. Each comes once a round, at its own moment of the
// story (server/house.ts), and everybody sees the same one: somebody stands far back in a dark room, and only his eyes show; somebody
// looks round a door frame; and he hangs in a corner of the ceiling, looks, and is off over it like a spider once he is seen.
import { HZ } from '../constants.ts';
import { WALL_HEIGHT, type Point, type RoomId } from './apartment.ts';

export type HouseEvent = 'eyes' | 'peek' | 'crawl';
export interface EventView { since: number; /** They saw it, or it is over: from this tick on it goes. */ out?: number }
/** `pack`: the last act, so many pairs of eyes still in the dark doorways. */
export type HouseView = Partial<Record<HouseEvent, EventView>> & { pack?: number };

/** Where each is, for "who sees it": `room`: nobody may be in there (`crawl`: they may, that is how he is found). `near`: this close it goes, whatever
 *  they look at. `look`: seconds near the middle of somebody's picture (`cone`, radians) until it goes. `far`: from further off nobody sees it.
 *  `stay`: seconds, seen or not. `gone`: seconds it takes to go. All starting values. */
export const HOUSE: Record<HouseEvent, Point & { room: RoomId; near: number; far: number; cone: number; look: number; stay: number; gone: number }> = {
  eyes: { room: 'living', x: 8.02, z: 3.4, near: 4.2, far: 10, cone: .22, look: 3.4, stay: 40, gone: .12 },
  peek: { room: 'living', x: 8.22, z: 4.72, near: 2.2, far: 8, cone: .24, look: 1.1, stay: 40, gone: .9 },
  crawl: { room: 'living', x: 7.85, z: 1.25, near: 1.3, far: 5.6, cone: .3, look: .8, stay: 60, gone: 2.6 },
};

/** The eyes: a man's height and a man's distance apart; they blink, slowly, at these seconds of every `every`. */
export const EYES = { height: 1.63, blinks: [2.1, 5.6, 5.95], every: 8.5, shut: .16 } as const;
/** How far open, 0 to 1, `t` seconds after they came, `gone` since they went. */
export function eyesAt(t: number, gone?: number) {
  if (gone !== undefined && gone >= 0) return Math.max(0, 1 - gone / HOUSE.eyes.gone);
  const at = t % EYES.every;
  return Math.min(1, Math.max(0, t) / 1.2, ...EYES.blinks.map((b) => Math.min(1, Math.abs(at - b) / EYES.shut)));
}

/** The last act: they stand in the dark doorways while the thermostat heats, and with every degree one pair goes out, the last of these
 *  first. Whoever comes within `near` metres sees nothing there. */
export const PACK: readonly (Point & { y: number })[] = [
  { x: 5.95, z: 3.3, y: 1.6 }, { x: 8, z: 4.2, y: 1.66 }, { x: 8.85, z: 6.2, y: 1.58 }, { x: 4.85, z: 6.2, y: 1.7 }, { x: 4.85, z: 9.7, y: 1.62 }, { x: 5.97, z: 10.75, y: 1.64 }, { x: 8.3, z: 3.6, y: 1.5 },
];
export const PACK_NEAR = 2.2;
/** How many are left at `temperature`: all of them until the last degrees, none at `goal`. */
export const packAt = (temperature: number, goal: number) => Math.max(0, Math.min(PACK.length, Math.ceil(goal - temperature)));

/** His way over the ceiling: out of the corner, under the lintel into the hall, round into Sebi's dark room. `y`: his middle. */
const UP = WALL_HEIGHT - .22;
export const WAY: readonly (Point & { y: number })[] = [
  { x: 7.85, z: 1.25, y: UP }, { x: 7.88, z: 2.6, y: UP }, { x: 7.92, z: 4.15, y: UP - .06 }, { x: 7.9, z: 4.62, y: 1.72 }, { x: 7.8, z: 4.95, y: 1.78 },
  { x: 7.4, z: 5.25, y: UP }, { x: 6.5, z: 4.75, y: UP }, { x: 5.4, z: 4.33, y: UP - .06 }, { x: 4.95, z: 4.33, y: 1.75 }, { x: 4.6, z: 4.33, y: 1.75 }, { x: 3.6, z: 3.9, y: UP },
];
const PARTS = WAY.slice(1).map((b, i) => Math.hypot(b.x - WAY[i].x, b.y - WAY[i].y, b.z - WAY[i].z));
export const WAY_LENGTH = PARTS.reduce((a, b) => a + b, 0);
/** He stands frozen for a moment, then goes, and gets faster. Metres after `s` seconds. */
export function run(s: number) { const t = Math.max(0, s - .12); return Math.min(WAY_LENGTH, t < .3 ? t * t * 8 : .72 + (t - .3) * 4.8); }
/** Where he is after `m` metres, and which way he goes (a unit vector). */
export function along(m: number): { x: number; y: number; z: number; way: { x: number; y: number; z: number } } {
  let i = 0;
  while (i < PARTS.length - 1 && m > PARTS[i]) m -= PARTS[i++];
  const a = WAY[i], b = WAY[i + 1], k = Math.min(1, m / PARTS[i]), l = PARTS[i];
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, way: { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l } };
}
/** Ticks until it is really gone. */
export const goneTicks = (event: HouseEvent) => Math.round(HOUSE[event].gone * HZ);
