// M-112: the house's own events, as far as every page and the server agree on them. Each comes once a round, at its own moment of the
// story (server/house.ts), and everybody sees the same one: somebody stands far back in a dark room, and only his eyes show; somebody
// looks round a door frame; and he hangs in the hall's upper corner, looks, and is off over the ceiling and out of the flat like a spider
// once somebody looks up at him.
import { HZ } from '../constants.ts';
import { frontDoor, landingWalls, WALL_HEIGHT, walls, type Point, type RoomId } from './apartment.ts';

export type HouseEvent = 'eyes' | 'peek' | 'crawl';
export interface EventView { since: number; /** They saw it, or it is over: from this tick on it goes. */ out?: number }
/** `pack`: the last act, so many pairs of eyes still in the dark doorways. */
export type HouseView = Partial<Record<HouseEvent, EventView>> & { pack?: number };

/** Where each is, for "who sees it": `room`: nobody may be in there (`crawl`: they may, that is how he is found). `near`: this close it goes, whatever
 *  they look at (`crawl`: only, nobody is this close when he comes; they may walk under him). `look`: seconds near the middle of somebody's picture (`cone`, radians) until it goes. `far`: from further off nobody sees it.
 *  `stay`: seconds, seen or not. `gone`: seconds it takes to go. All starting values. */
export const HOUSE: Record<HouseEvent, Point & { room: RoomId; near: number; far: number; cone: number; look: number; stay: number; gone: number }> = {
  eyes: { room: 'living', x: 8.02, z: 3.4, near: 4.2, far: 10, cone: .22, look: 3.4, stay: 40, gone: .12 },
  peek: { room: 'living', x: 8.22, z: 4.72, near: 2.2, far: 8, cone: .24, look: 1.1, stay: 40, gone: .9 },
  crawl: { room: 'hall', x: 7.93, z: 5.6, near: 2.6, far: 6.5, cone: .3, look: .4, stay: 100, gone: 3.5 },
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

/** His way over the ceiling, as the floor plan sees it: from the hall's dark end, between the living room's door and the kitchen's, along
 *  it over everybody's head, out by the front door, and round the corner of the landing. `round`: the corner there is a bow of this radius,
 *  so he turns over many frames. */
const TURNS: readonly (Point & { round?: number })[] = [
  { x: HOUSE.crawl.x, z: HOUSE.crawl.z }, { x: 7.8, z: 8.4, round: 2 }, { x: 7.8, z: 12.33, round: .7 }, { x: 9.45, z: 12.33 },
];
/** The wall over the door on it: where, `half` as thick, and how high the door is. */
const FACES: readonly { x?: number; z?: number; half: number }[] = [{ z: 10.28, half: .05 }], LINTEL = 2.08;
/** The front door opens before him by itself and slams behind him: seconds after he went. A picture and a sound only, nobody gets out by it. */
export const LEAF = { open: .45, shut: 2.95 } as const;
export const leafOpen = (gone: number) => gone >= LEAF.open && gone < LEAF.shut;
/** Whether somebody whose eyes are at `eye` looks up at him: at him, and not just along the hall. */
export function looksUp(eye: Point & { yaw: number; pitch?: number }) {
  const { x, z, cone } = HOUSE.crawl, pitch = eye.pitch ?? 0, flat = Math.hypot(x - eye.x, z - eye.z), up = Math.atan2(CRAWLER.face - CRAWLER.eye, flat);
  const across = Math.atan2(-(x - eye.x), -(z - eye.z)) - eye.yaw;
  return pitch >= CRAWLER.up && Math.acos(Math.max(-1, Math.min(1, Math.sin(pitch) * Math.sin(up) + Math.cos(pitch) * Math.cos(up) * Math.cos(across)))) < cone;
}
const CRAWLER = { face: 2.1, eye: 1.6, up: .08 };
/** The way in short straight steps, about 2 cm each. */
const LINE: { x: number; z: number; m: number }[] = [];
{
  const put = (x: number, z: number) => { const last = LINE.at(-1); LINE.push({ x, z, m: last ? last.m + Math.hypot(x - last.x, z - last.z) : 0 }); };
  const reach = (a: Point, b: Point) => { const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / .02)); for (let i = 1; i <= n; i++) put(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n); };
  let from: Point = TURNS[0];
  put(from.x, from.z);
  TURNS.slice(1, -1).forEach((at, i) => {
    const before = TURNS[i], after = TURNS[i + 2], a = Math.atan2(at.x - before.x, at.z - before.z), b = Math.atan2(after.x - at.x, after.z - at.z);
    const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a)), r = at.round!, cut = r * Math.tan(Math.abs(turn) / 2), side = Math.sign(turn);
    const start = { x: at.x - Math.sin(a) * cut, z: at.z - Math.cos(a) * cut };
    reach(from, start);
    const n = Math.max(2, Math.round(r * Math.abs(turn) / .02));
    let { x, z } = start;
    for (let k = 1; k <= n; k++) {
      const now = turn * k / n;
      x = start.x + side * r * (Math.cos(a) - Math.cos(a + now)); z = start.z - side * r * (Math.sin(a) - Math.sin(a + now));
      put(x, z);
    }
    from = { x, z };
  });
  reach(from, TURNS.at(-1)!);
}
export const WAY_LENGTH = LINE.at(-1)!.m;
/** Where the way is after `m` metres, and which way it goes there (a unit vector); before its start and after its end it goes straight on. */
export function wayAt(m: number) {
  const step = WAY_LENGTH / (LINE.length - 1);
  let i = Math.max(0, Math.min(LINE.length - 2, Math.floor(m / step)));
  while (i > 0 && LINE[i].m > m) i--;
  while (i < LINE.length - 2 && LINE[i + 1].m < m) i++;
  const a = LINE[i], b = LINE[i + 1], long = b.m - a.m, k = (m - a.m) / long, x = (b.x - a.x) / long, z = (b.z - a.z) / long;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, tx: x, tz: z };
}
const past = (face: typeof FACES[number], p: Point) => face.z !== undefined ? p.z - face.z : p.x - face.x!;
const DOORS = FACES.map((face) => ({ half: face.half, at: LINE.find((p, i) => i > 0 && past(face, p) * past(face, LINE[i - 1]) <= 0)!.m }));
const DEEP = WALL_HEIGHT - LINTEL, soft = (k: number) => { const t = Math.max(0, Math.min(1, k)); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Near a door: metres it is low on each side, and metres back up to the ceiling. */
const DUCK = { flat: .16, ramp: 1.4 }, STEP = { flat: .2, ramp: .4 };
const low = (m: number, { flat, ramp }: typeof DUCK) => DEEP * (1 - DOORS.reduce((high, { at }) => high * soft((Math.abs(m - at) - flat) / ramp), 1));
/** How far his body is lower than under the open ceiling, `m` metres along: under the door all of him is. */
export const dropAt = (m: number) => low(m, DUCK);
/** How high a hand or foot may go through the air there. */
export const airAt = (m: number) => WALL_HEIGHT - low(m, STEP);
/** Where a hand or foot holds on that would come down `m` metres along: on the ceiling, or in a door on the frame's underside; never on
 *  the wall over it. From `before` to `after` the door's middle it goes to the frame; else to where the ceiling is in reach, `from` off it. */
export function holdAt(m: number, { before, after, from }: { before: number; after: number; from: number }): { at: number; y: number } {
  const door = DOORS.find(({ at }) => Math.abs(m - at) < .9);
  if (!door) return { at: m, y: WALL_HEIGHT };
  const d = m - door.at;
  if (d > -before && d < after) return { at: door.at + d * .1, y: LINTEL };
  return { at: door.at + (d < 0 ? Math.min(d, -from) : Math.max(d, from)), y: WALL_HEIGHT };
}
const NEAR = [...walls.filter((w) => w !== frontDoor && w.x < 11 && w.x + w.w > 6 && w.z < 13.5 && w.z + w.d > 4), ...landingWalls];
/** How far a place on his way is from the ceiling, the walls, and in a door the wall over it (m). */
export function roomFor(p: { x: number; y: number; z: number }) {
  let room = WALL_HEIGHT - p.y;
  for (const w of NEAR) room = Math.min(room, Math.hypot(Math.max(w.x - p.x, 0, p.x - w.x - w.w), Math.max(w.z - p.z, 0, p.z - w.z - w.d)));
  for (const face of FACES) room = Math.min(room, Math.hypot(Math.max(0, Math.abs(past(face, p)) - face.half), Math.max(0, LINTEL - p.y)));
  return room;
}
/** He stands frozen for a moment, then goes, and gets faster. Metres after `s` seconds. */
const SPEED = 2.8, SOON = .35;
export function run(s: number) { const t = Math.max(0, s - .12); return Math.min(WAY_LENGTH, t < SOON ? t * t * SPEED / SOON / 2 : SPEED * (t - SOON / 2)); }
/** Where his middle is after `m` metres. */
export function along(m: number) { const { x, z } = wayAt(m); return { x, y: WALL_HEIGHT - .42 - dropAt(m), z }; }
/** Ticks until it is really gone. */
export const goneTicks = (event: HouseEvent) => Math.round(HOUSE[event].gone * HZ);
