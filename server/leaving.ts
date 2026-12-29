// A scene is played by two: whoever else is in its room runs out of it, on their own feet, while he comes, and stands outside until it is over.
// Who cannot (he is in the doorway, no other way out) stays where they are and is not drawn. Worked out from the scene's own tables (where
// the two walk, where the cameras stand), so a scene that changes needs nothing here.
import type { Character } from '../shared/constants.ts';
import { HZ } from '../shared/constants.ts';
import { act2Eye, ownEye, SCENES, type StagedChase, type Way } from '../shared/act2/stage.ts';
import { HELD_AT } from '../shared/act3/stage.ts';
import type { ChaseId, ChaseView, Stand } from '../shared/chases.ts';
import { shoulderEye, shouldering } from '../shared/level/shoulder.ts';
import { doors, inRed, onStairs, roomAt, rooms, type Point, type Rect, type RoomId } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import type { Intent } from '../shared/protocol.ts';
import { way, type Actor, type Stage } from './staging.ts';
import { CHASES } from '../shared/chases.ts';
import { ankleEye, inHall } from '../shared/act5/stage.ts';
import { fridgeEye, PLACES as FRIDGE_AT } from '../shared/act5/fridge/stage.ts';
import { roachEye } from '../shared/roachman/stage.ts';
import type { Shot } from '../shared/moment.ts';

type Line = readonly [Point, Point];
interface Lines { walks: readonly Line[]; looks: readonly Line[] }
export interface Ground { /** The one they leave. */ room: RoomId; /** All its cameras show. */ rooms: readonly RoomId[]; /** Where the two of them walk. */ walks: readonly Line[]; /** From each camera to what it is there to show. */ looks: readonly Line[]; /** The same, part by part. */ parts?: Readonly<Record<string, Lines>>; id?: ChaseId }

export const LEAVES = {
  /** Metres: half a body beside a camera's line, and right before a camera; from a doorway the two go through; one of the two would touch them; from each other; from Sebi on his way. */
  body: .3, camera: .9, door: .7, touch: .35, apart: .55, sebi: .5,
  /** Metres a second; radians a second; seconds until the first of them goes, and the next. */
  pace: 2.4, turn: 9, wakes: .1, next: .15,
  /** They go once he has no more than this to walk (metres). */
  near: 4.5,
  /** A place the scene's cameras show counts as so much further away. */
  shown: 4, grid: .24, tries: 80,
} as const;

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
export function besideLine(p: Point, [a, b]: Line) {
  const dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k);
}

/** One that is played on the spot, before the shoulder camera. */
export function aroundStand(stand: Stand): Pick<Ground, 'walks' | 'looks'> {
  const { sebi, victim } = shouldering(stand), eye = shoulderEye(stand), beyond = (a: Point, b: Point, by: number) => { const d = far(a, b) || 1; return { x: b.x + (b.x - a.x) / d * by, z: b.z + (b.z - a.z) / d * by }; };
  return { walks: [[beyond(sebi, victim, .5), beyond(victim, sebi, .5)]], looks: [sebi, victim, { x: eye.tx, z: eye.tz }].map((p) => [{ x: eye.x, z: eye.z }, { x: p.x, z: p.z }] as const) };
}

const grounds = new Map<string, Ground>();
/** A scene of shared/act2/stage.ts. */
export function groundOf(id: StagedChase, who: Character): Ground {
  const known = grounds.get(id + who);
  if (known) return known;
  const { you, him, parts } = SCENES[id], feeds = new Set<RoomId>([SCENES[id].room]);
  const ground: Ground = { ...played(id, { you, sebi: him }, (part, at) => {
    const walks: Line[] = [], looks: Line[] = [], ways = parts[part] ?? {}, was = { ...at };
    for (const [one, actor] of [['you', 'you'], ['him', 'sebi']] as const) {
      const w: Way | undefined = ways[one];
      for (const [x, z] of w?.course?.through ?? w?.legs?.map(([, x, z]) => [x, z] as const) ?? []) { walks.push([at[actor], { x, z }]); at[actor] = { x, z }; }
    }
    if (!ownEye(id, part)) { const on = aroundStand(HELD_AT); return { walks: [...walks, ...on.walks], looks: on.looks }; }
    for (const s of [0, 1, 3]) {
      const eye = act2Eye({ kind: 'chase', id, who, part, at: 0, since: 0, closer: 0 } as ChaseView & { id: StagedChase }, s * HZ, at.you);
      feeds.add(eye.feed);
      for (const seen of [{ x: eye.tx, z: eye.tz }, ...s ? [at.you, at.sebi] : [was.you, was.sebi]]) looks.push([{ x: eye.x, z: eye.z }, { x: seen.x, z: seen.z }]);
    }
    return { walks, looks };
  }), room: SCENES[id].room, rooms: [...feeds] };
  grounds.set(id + who, ground);
  return ground;
}

/** The parts that can come right after `part`. */
function after(id: ChaseId, part: string): string[] {
  const { parts, caught, caughtIn } = CHASES[id], own = parts[part], found = new Set<string>();
  if (!own) return [];
  const look = (v: unknown) => { if (typeof v === 'string') { if (v in parts) found.add(v); } else if (v && typeof v === 'object') Object.values(v).forEach(look); };
  look(own);
  if (own.do === 'press' || own.do === 'hold') found.add(caughtIn?.[part] ?? caught);
  found.delete(part);
  return [...found];
}
/** Through the scene part by part as it can go: `lines` tells the ways and the cameras' lines of one, from where the two are, and moves them on. */
function played(id: ChaseId, start: Record<Actor, Point>, lines: (part: string, at: Record<Actor, Point>) => Lines): Pick<Ground, 'id' | 'parts' | 'walks' | 'looks'> {
  const parts: Record<string, Lines> = {};
  const go = (part: string, from: Record<Actor, Point>) => {
    if (parts[part]) return;
    const at = { ...from };
    parts[part] = lines(part, at);
    for (const next of after(id, part)) go(next, at);
  };
  go(CHASES[id].first, start);
  return { id, parts, walks: Object.values(parts).flatMap((p) => p.walks), looks: Object.values(parts).flatMap((p) => p.looks) };
}

/** Act 1's: from the marks its stage has found for this room, and its takes. */
export function groundOfStage(id: ChaseId, { room, marks, start, parts, takes }: Stage, closed: string[]): Ground {
  const feeds = new Set<RoomId>([room]);
  let last: Stage['takes'][string] = [];
  return { ...played(id, { you: marks[start.you], sebi: marks[start.sebi] }, (part, at) => {
    const walks: Line[] = [], looks: Line[] = [], was = { ...at }, of = <T>(all: Readonly<Record<string, readonly T[]>>) => Object.entries(all).filter(([name]) => name.split(':')[0] === part).flatMap(([, list]) => list);
    for (const { who, to } of of(parts)) {
      const end = !to ? undefined : to === 'you' || to === 'sebi' ? at[to] : marks[to];
      if (!end) continue;
      let from = at[who];
      for (const p of way(from, end, closed)) { walks.push([from, p]); from = p; }
      at[who] = { x: end.x, z: end.z };
    }
    const own = of(takes);
    // (A part without a shot of its own goes on in the last one.)
    last = own.length ? own : last.slice(-1);
    for (const { from, to, room: feed = room } of last) {
      feeds.add(feed);
      for (const f of to ? [from, to] : [from]) for (const seen of [{ x: f.tx, z: f.tz }, was.you, was.sebi, at.you, at.sebi].filter((p, i) => !i || roomAt(p) === feed)) looks.push([{ x: f.x, z: f.z }, { x: seen.x, z: seen.z }]);
    }
    return { walks, looks };
  }), room, rooms: [...feeds] };
}
/** The filmed ones: the two go their clips' ways. */
export type FilmedChase = 'ankle' | 'roachman' | 'fridge';
export function groundOfFilm(id: FilmedChase, who: Character): Ground {
  const eyes: Record<typeof id, (it: ChaseView, tick: number) => Omit<Shot, 'light'>> = { ankle: ankleEye, roachman: roachEye, fridge: fridgeEye };
  const looks: Line[] = [], feeds = new Set<RoomId>();
  for (const part of Object.keys(CHASES[id].parts)) for (const s of [0, .9, 2, 3]) {
    const eye = eyes[id]({ kind: 'chase', id, who, part, at: 0, since: 0, closer: 0 } as ChaseView, s * HZ);
    feeds.add(eye.feed);
    looks.push([{ x: eye.x, z: eye.z }, { x: eye.tx, z: eye.tz }]);
  }
  const { you, inside: him, runs } = FRIDGE_AT, door = { x: 8.1, z: 6.1 };
  const walks: Line[] = id === 'ankle' ? [[{ x: 6.16, z: 5 }, inHall(0, 0)], [inHall(0, 0), inHall(0, 3)]] : id === 'roachman' ? [[{ x: 7.95, z: 5.2 }, { x: 7.9, z: 10.2 }]] : [[him, you], [you, door], [door, runs]];
  return { room: id === 'fridge' ? 'kitchen' : 'hall', rooms: [...feeds], walks, looks };
}

/** How far (metres) somebody at `p` stands in the picture of a camera at `a` that shows `b`: before it, or between them. Behind either: not at all. */
export function covers(p: Point, [a, b]: Line) {
  const d = far(a, b);
  if (d < .05) return 0;
  const t = ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / d, off = Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / d;
  if (t <= 0) return 0;
  return Math.max(t < d - .1 ? LEAVES.body * (1 + t / d) - off : 0, t < LEAVES.camera ? t * .9 + LEAVES.body - off : 0, 0);
}
/** The doorways the two go through. */
const doorways = new WeakMap<Lines, readonly Rect[]>();
function through(lines: Lines) {
  let found = doorways.get(lines);
  if (!found) doorways.set(lines, found = doors.map((d) => d.box as Rect).filter((box) => lines.walks.some(([a, b]) => [...Array(21).keys()].some((i) => distanceTo({ x: a.x + (b.x - a.x) * i / 20, z: a.z + (b.z - a.z) * i / 20 }, box) < .1))));
  return found;
}
/** Metres too near to a doorway they use. */
export const inDoor = (p: Point, lines: Lines) => Math.max(0, ...through(lines).map((box) => LEAVES.door - distanceTo(p, box)));
export const inView = (p: Point, { looks }: Lines) => Math.max(0, ...looks.map((l) => covers(p, l)));
/** Nobody is to stand there while this is played. */
export const barred = (p: Point, lines: Lines) => inDoor(p, lines) > .05 || inView(p, lines) > .08 || inWay(p, lines);
/** One of the two would walk through them. */
export const inWay = (p: Point, { walks }: Lines) => walks.some((l) => besideLine(p, l) < LEAVES.touch);

const between = (a: Point, b: Point, k: number) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
/** Somebody on that way would go through the picture or through one of the two. */
const crosses = (from: Point, path: readonly Point[], lines: Lines) => path.some((to, i) => [.2, .4, .6, .8, 1].some((k) => { const p = between(i ? path[i - 1] : from, to, k); return inView(p, lines) > .15 || inWay(p, lines); }));
const long = (from: Point, path: readonly Point[]) => path.reduce((sum, q, i) => sum + far(i ? path[i - 1] : from, q), 0);
/** Where somebody is on a way after so many metres. */
function along(from: Point, path: readonly Point[], metres: number): Point {
  let at = from;
  for (const to of path) { const d = far(at, to); if (metres < d) return between(at, to, metres / d); metres -= d; at = to; }
  return at;
}
/** He on his way to where the scene begins. */
export interface Comes { from: Point; path: readonly Point[]; speed: number }
const meets = (from: Point, path: readonly Point[], waits: number, he: Comes) => {
  const ends = long(from, path) / LEAVES.pace + waits;
  for (let t = 0; t < ends + .1; t += .1) if (far(along(from, path, Math.max(0, t - waits) * LEAVES.pace), along(he.from, he.path, t * he.speed)) < LEAVES.sebi) return true;
  // (Nor where he comes by afterwards.)
  const to = path.at(-1) ?? from;
  return he.path.some((q, i) => besideLine(to, [i ? he.path[i - 1] : he.from, q]) < LEAVES.sebi) || far(to, he.path.at(-1) ?? he.from) < LEAVES.sebi;
};
/** The doors on it that are shut. */
const shutOn = (from: Point, path: readonly Point[], closed: readonly string[]) => doors.filter((d) => closed.includes(d.id) && path.some((to, i) => { const a = i ? path[i - 1] : from, n = Math.ceil(far(a, to) / .05); return Array.from({ length: n + 1 }, (_, k) => k / (n || 1)).some((k) => distanceTo(between(a, to, k), d.box) < .02); })).map((d) => d.id as string);

/** The nearest place out of the room with a free way there. `opens`: a shut door they may open. `he`: he is still on his way; without it the scene is being played. */
export function wayOut(from: Point, ground: Ground, closed: string[], taken: readonly Point[] = [], waits = 0, he?: Comes, opens?: string): Point[] | undefined {
  const now = he ? undefined : ground.parts?.[CHASES[ground.id!].first] ?? ground, open = closed.filter((id) => id !== opens), spots: { p: Point; least: number }[] = [];
  for (const { id, areas } of rooms) {
    if (id === ground.room) continue;
    for (const a of areas) for (let x = a.x + .12; x < a.x + a.w; x += LEAVES.grid) for (let z = a.z + .12; z < a.z + a.d; z += LEAVES.grid) {
      const p = { x, z };
      if (roomAt(p) === id && !inRed(p) && !onStairs(p)) spots.push({ p, least: far(p, from) + (ground.rooms.includes(id) ? LEAVES.shown : 0) });
    }
  }
  let best: Point[] | undefined, least = Infinity, tries = 0;
  for (const { p, least: atLeast } of spots.sort((a, b) => a.least - b.least)) {
    if (atLeast >= least || tries >= LEAVES.tries) break;
    if (blocked(p, closed) || barred(p, ground) || taken.some((o) => far(o, p) < LEAVES.apart) || doors.some((d) => distanceTo(p, d.box) < LEAVES.door)) continue;
    tries++;
    const path = way(from, p, open), end = path.at(-1);
    if (!end || far(end, p) > .15 || blocked(end, closed)) continue;
    const cost = atLeast - far(p, from) + long(from, path);
    if (cost >= least || shutOn(from, path, open).length || (now ? crosses(from, path, now) : meets(from, path, waits, he!))) continue;
    least = cost; best = path;
  }
  return best;
}

interface One { pose: Intent; path: Point[]; waits: number }
export class Clearing {
  private readonly ones = new Map<Character, One>();
  private last?: number;
  /** They set off, those who can. True: the shut door `opens` is on somebody's way. */
  send(players: readonly { who: Character; pose: Intent }[], ground: Ground, closed: string[], he?: Comes, opens?: string) {
    let through = false;
    for (const { who, pose } of players) {
      if (this.ones.has(who)) continue;
      const waits = LEAVES.wakes + this.ones.size * LEAVES.next, path = wayOut(pose, ground, closed, [...this.ones.values()].map((o) => o.path.at(-1)!), waits, he, opens);
      if (!path?.length) continue;
      through ||= !!opens && shutOn(pose, path, closed).includes(opens);
      this.ones.set(who, { pose: { ...pose }, path, waits });
    }
    return through;
  }
  /** On their way still. */
  has(who: Character) { return this.ones.has(who); }
  get size() { return this.ones.size; }
  /** `now`: in ticks; in a scene the picture's (in slow motion they are slow too). */
  tick(now: number): ReadonlyMap<Character, Intent> {
    const s = this.last === undefined ? 0 : Math.max(0, now - this.last) / HZ, poses = new Map<Character, Intent>();
    this.last = now;
    for (const [who, one] of this.ones) {
      const { pose, path } = one;
      let left = Math.max(0, s - one.waits) * LEAVES.pace;
      one.waits = Math.max(0, one.waits - s);
      const off = wrap(facing(pose, path[0]) - pose.yaw);
      pose.yaw = wrap(pose.yaw + Math.max(-LEAVES.turn * s, Math.min(LEAVES.turn * s, off)));
      while (left > 1e-6 && path.length) {
        const d = far(pose, path[0]), k = Math.min(1, left / (d || 1));
        pose.x += (path[0].x - pose.x) * k; pose.z += (path[0].z - pose.z) * k;
        left -= d;
        if (k === 1) path.shift();
      }
      poses.set(who, { ...pose });
      if (!path.length) this.ones.delete(who);
    }
    return poses;
  }
}
