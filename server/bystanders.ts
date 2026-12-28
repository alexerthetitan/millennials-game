// Where those who are in the room of a scene, but not chased, get out of its way. Worked out from the scene's own tables (where the two
// walk, where the cameras stand), so a place that moves there moves these too. They start from where they really are, walk there on their
// own feet with their face to him, and are there when it is over.
import type { Character } from '../shared/constants.ts';
import { HZ } from '../shared/constants.ts';
import { act2Eye, ownEye, SCENES, type StagedChase, type Way } from '../shared/act2/stage.ts';
import { HELD_AT } from '../shared/act3/stage.ts';
import type { ChaseId, ChaseView, Stand } from '../shared/chases.ts';
import { shoulderEye, shouldering } from '../shared/level/shoulder.ts';
import { CASE_DOWN, doors, FRIDGE_DOWN, inRed, LANDING, landingWalls, onStairs, roomAt, rooms, TABLE_SHOVED, walls, WELL, type Point, type Rect, type RoomId } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import type { Intent } from '../shared/protocol.ts';
import { way, type Actor, type Stage } from './staging.ts';
import { CHASES } from '../shared/chases.ts';
import { ankleEye, inHall } from '../shared/act5/stage.ts';
import { atFridge, fridgeEye, PLACES as FRIDGE_AT } from '../shared/act5/fridge/stage.ts';
import { roachEye } from '../shared/roachman/stage.ts';
import { inWell } from '../shared/act4/stage.ts';
import { onStage } from '../shared/rail/stage.ts';
import type { Shot } from '../shared/moment.ts';

type Line = readonly [Point, Point];
interface Lines { walks: readonly Line[]; looks: readonly Line[] }
export interface Ground { rooms: readonly RoomId[]; /** Where the two of them walk. */ walks: readonly Line[]; /** From each camera to what it is there to show. */ looks: readonly Line[]; /** What lies there in the course of it, too (the round's `closed`). */ falls?: readonly string[]; /** The same, part by part: they make room for what is played now and next, and again once the scene has gone another way. */ parts?: Readonly<Record<string, Lines>>; id?: ChaseId; /** On the stairs: whoever is on the landing steps aside there, whoever is on a flight stays. */ stairs?: true }

export const BESIDE = {
  /** Metres from the two's way, and so near they would touch; before a camera, where one would fill its picture (world.ts leaves out whoever is within .75); half a body, beside a
   *  camera's line; from a doorway the two go through; from each other, and at the very least. */
  way: .62, touch: .3, camera: .9, body: .3, door: .7, apart: .55, close: .4,
  /** Metres a second, by how far it is; radians a second. They follow him with their eyes, and turn only once he is so far round. */
  walk: 1.2, hurry: 2.3, turn: 4.5, off: .6,
  /** Seconds until the first of them moves, and the next. */
  wakes: .1, next: .17,
  /** Further than this they turn and run instead of backing away. */
  backs: 1.6,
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
  }), rooms: [...feeds], ...(id === 'bookcase' ? { falls: [CASE_DOWN] } : id === 'race' ? { falls: [TABLE_SHOVED] } : {}) };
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
  }), rooms: [...feeds] };
}
/** The filmed ones: the two go their clips' ways. */
export type FilmedChase = 'ankle' | 'roachman' | 'fridge' | 'stairs' | 'rail';
export function groundOfFilm(id: FilmedChase, who: Character): Ground {
  if (id === 'stairs' || id === 'rail') {
    // Only the flight they are on; the landing they come to is another floor's.
    const [a, b] = id === 'stairs' ? [inWell('lower', 0, 0), inWell('lower', 0, -3.4)] : [onStage(-.6, -2.8), onStage(-.6, .6)];
    return { rooms: [], walks: [[a, b]], looks: [], stairs: true };
  }
  const eyes: Record<typeof id, (it: ChaseView, tick: number) => Omit<Shot, 'light'>> = { ankle: ankleEye, roachman: roachEye, fridge: fridgeEye };
  const looks: Line[] = [], feeds = new Set<RoomId>();
  for (const part of Object.keys(CHASES[id].parts)) for (const s of [0, .9, 2, 3]) {
    const eye = eyes[id]({ kind: 'chase', id, who, part, at: 0, since: 0, closer: 0 } as ChaseView, s * HZ);
    feeds.add(eye.feed);
    looks.push([{ x: eye.x, z: eye.z }, { x: eye.tx, z: eye.tz }]);
  }
  const { you, him, runs } = FRIDGE_AT, door = { x: 8.1, z: 6.1 };
  const walks: Line[] = id === 'ankle' ? [[{ x: 6.16, z: 5 }, inHall(0, 0)], [inHall(0, 0), inHall(0, 3)]] : id === 'roachman' ? [[{ x: 7.95, z: 5.2 }, { x: 7.9, z: 10.2 }]] : [[him, you], [you, door], [door, runs]];
  return { rooms: [...feeds], walks, looks, ...(atFridge({ id }) ? { falls: [FRIDGE_DOWN] } : {}) };
}

/** How far (metres) somebody at `p` stands in the picture of a camera at `a` that shows `b`: before it, or between them. Behind either: not at all. */
export function covers(p: Point, [a, b]: Line) {
  const d = far(a, b);
  if (d < .05) return 0;
  const t = ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / d, off = Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / d;
  if (t <= 0) return 0;
  return Math.max(t < d - .1 ? BESIDE.body * (1 + t / d) - off : 0, t < BESIDE.camera ? t * .9 + BESIDE.body - off : 0, 0);
}
/** The doorways the two go through. */
const doorways = new WeakMap<Lines, readonly Rect[]>();
function through(lines: Lines) {
  let found = doorways.get(lines);
  if (!found) doorways.set(lines, found = doors.map((d) => d.box as Rect).filter((box) => lines.walks.some(([a, b]) => [...Array(21).keys()].some((i) => distanceTo({ x: a.x + (b.x - a.x) * i / 20, z: a.z + (b.z - a.z) * i / 20 }, box) < .1))));
  return found;
}
/** Metres too near to a doorway they use. */
export const inDoor = (p: Point, lines: Lines) => Math.max(0, ...through(lines).map((box) => BESIDE.door - distanceTo(p, box)));
export const inView = (p: Point, { looks }: Lines) => Math.max(0, ...looks.map((l) => covers(p, l)));
/** Nobody is to stand there while this is played. */
export const barred = (p: Point, lines: Lines) => inDoor(p, lines) > .05 || inView(p, lines) > .08 || inWay(p, lines);
/** One of the two would walk through them. */
export const inWay = (p: Point, { walks }: Lines) => walks.some((l) => besideLine(p, l) < BESIDE.touch);

/** How bad a place is: 0 is against a wall, out of everybody's way and out of the picture's. */
export function badness(p: Point, lines: Lines, taken: readonly Point[] = []) {
  let bad = Math.max(0, Math.min(...(onStairs(p) ? landingWalls : walls).map((w: Rect) => distanceTo(p, w))) - .24) * 1.2;
  if (lines.walks.length) bad += Math.max(0, BESIDE.way - Math.min(...lines.walks.map((l) => besideLine(p, l)))) * 40;
  const door = inDoor(p, lines), view = inView(p, lines);
  bad += door * 60 + view * 60 + (door > .05 || view > .08 || inWay(p, lines) ? 40 : 0);
  for (const o of taken) bad += Math.max(0, BESIDE.apart - far(p, o)) * 60 + (far(p, o) < BESIDE.close ? 80 : 0);
  return bad;
}
/** What is played from `part` on: now and next, and what may come later. */
function ahead(ground: Ground, part?: string): { near: Lines; later?: Lines; now?: Lines } {
  const { id, parts } = ground;
  if (!id || !parts) return { near: ground };
  const first = part && parts[part] ? part : CHASES[id].first, near = new Set([first, ...after(id, first)]), later = new Set<string>(), open = [...near];
  for (let p = open.pop(); p; p = open.pop()) for (const q of after(id, p)) if (!near.has(q) && !later.has(q)) { later.add(q); open.push(q); }
  const all = (names: Set<string>): Lines => { const own = [...names].flatMap((n) => parts[n] ?? []); return { walks: own.flatMap((l) => l.walks), looks: own.flatMap((l) => l.looks) }; };
  return { near: all(near), now: parts[first], ...(later.size ? { later: all(later) } : {}) };
}
/** What may come later counts less: they can still make room for it. */
const LATER = .4;
/** The best place in the room they are in. */
export function refuge(from: Point, ground: Ground, shut: string[], taken: readonly Point[] = [], { near, later, now } = ahead(ground)): Point {
  const rate = (p: Point) => badness(p, near, taken) + (later ? badness(p, later) * LATER : 0);
  const closed = [...shut, ...ground.falls ?? []];
  // (On a flight they stay where they are.)
  if (ground.stairs && from.x > WELL.x) return { x: from.x, z: from.z };
  const room = roomAt(from), areas = ground.stairs ? [LANDING] : rooms.find((r) => r.id === room)?.areas as readonly Rect[] | undefined;
  let best: Point = { x: from.x, z: from.z }, least = rate(best) + .1;
  for (const a of areas ?? []) for (let x = a.x + .1; x < a.x + a.w; x += .12) for (let z = a.z + .1; z < a.z + a.d; z += .12) {
    const p = { x, z }, off = far(p, from) * .5;
    if (off >= least || roomAt(p) !== room || inRed(p) || onStairs(p) !== !!ground.stairs || blocked(p, closed)) continue;
    let bad = off + rate(p);
    if (bad >= least) continue;
    // (The real way there, round the furniture; none: not there.)
    const path = way(from, p, closed), end = path.at(-1);
    if (!end || far(end, p) > .15) continue;
    bad += (path.reduce((sum, q, i) => sum + far(i ? path[i - 1] : from, q), 0) - far(p, from)) * .8;
    // (Not across the picture, if there is a place without that.)
    if (now && bad < least) for (let i = 0; i < path.length; i++) { const a = i ? path[i - 1] : from; for (const k of [.33, .67, 1]) bad += inView({ x: a.x + (path[i].x - a.x) * k, z: a.z + (path[i].z - a.z) * k }, now) * 12; }
    // (Where the way ends: that can be a little beside it.)
    bad += Math.max(0, rate(end) - rate(p));
    if (bad < least) { least = bad; best = { x: end.x, z: end.z }; }
  }
  return best;
}

/** Somebody on that way would go through the picture or through one of the two. */
function crosses(from: Point, path: readonly Point[], lines: Lines) {
  return path.some((to, i) => { const a = i ? path[i - 1] : from; return [.2, .4, .6, .8, 1].some((k) => { const p = { x: a.x + (to.x - a.x) * k, z: a.z + (to.z - a.z) * k }; return inView(p, lines) > .15 || inWay(p, lines); }); });
}
interface One { who: Character; pose: Intent; to: Point; path: Point[]; pace: number; waits: number; runs: boolean; turning: boolean }
export class Bystanders {
  /** Who is in the picture. */
  who: readonly Character[] = [];
  private readonly ones: One[];
  private last?: number;
  private part?: string;
  private readonly ground: Ground;
  constructor(players: readonly { who: Character; pose: Intent }[], ground: Ground, closed: string[], part?: string) {
    this.ground = ground;
    this.ones = players.map(({ who, pose }) => ({ who, pose: { ...pose }, to: pose, path: [], pace: 0, waits: 0, runs: false, turning: false }));
    this.plays(part, closed);
  }
  /** The scene is at `part` now: whoever is in the way of it, or of what comes next, goes where there is room. True: other ones are in the picture. */
  plays(part: string | undefined, closed: string[]) {
    if (this.last !== undefined && (part === this.part || !this.ground.parts)) return false;
    // (Not while they choose: nobody knows yet which way it goes.)
    if (this.last !== undefined && this.ground.id && part && CHASES[this.ground.id].parts[part]?.do === 'choose') return false;
    const first = this.last === undefined, { ground } = this, lines = ahead(ground, part), { near } = lines, taken: Point[] = [], was = this.who.join();
    this.part = part;
    // Whoever is well where they are stays, and keeps the place; then whoever stands in the worst one chooses first.
    const well = new Set(first ? [] : this.ones.filter((one) => !barred(one.to, near))), out = new Set<One>();
    for (const one of well) taken.push(one.to);
    this.ones.sort((a, b) => badness(b.pose, near) - badness(a.pose, near));
    this.ones.forEach((one, i) => {
      if (well.has(one)) return;
      const { pose } = one, to = refuge(pose, ground, closed, taken, lines), path = far(pose, to) < .02 ? [] : way(pose, to, closed);
      if (!ground.stairs && (barred(to, near) || taken.some((o) => far(o, to) < BESIDE.close) || !first && crosses(pose, path, lines.now ?? near))) out.add(one);
      // (In the middle of it nobody runs across the picture or between the two to get to a place: they stay, and are left out of it.)
      // (Only in the way of what comes next: in the picture until then.)
      if (out.has(one) && !first) { one.path = []; one.to = { x: pose.x, z: pose.z }; if (!barred(pose, lines.now ?? near)) out.delete(one); return; }
      taken.push(to);
      one.to = to;
      one.path = path;
      const long = path.reduce((sum, q, j) => sum + far(j ? path[j - 1] : pose, q), 0);
      // (Whoever is before a camera is out of there fast.)
      one.pace = Math.max(BESIDE.walk, Math.min(BESIDE.hurry, long / (inView(pose, near) > .08 ? .45 : 1.1)));
      one.waits = BESIDE.wakes + i * BESIDE.next;
      one.runs = long > BESIDE.backs;
    });
    // No room for them that is out of the doorway and of the picture's way: left out of it for as long. On the stairs: whoever is on the very steps the two are filmed on.
    // Whoever is left out stays out until it is over: nobody appears in the middle of a shot.
    this.who = this.ones.filter((one) => (first || this.who.includes(one.who)) && (ground.stairs ? one.pose.x <= WELL.x || Math.min(...ground.walks.map((l) => besideLine(one.pose, l))) > .45 : !out.has(one))).map(({ who }) => who);
    return this.who.join() !== was;
  }
  has(who: Character) { return this.ones.some((one) => one.who === who); }
  /** `now`: the picture's tick (in slow motion they are slow too). */
  tick(now: number, him: Point): ReadonlyMap<Character, Intent> {
    const s = this.last === undefined ? 0 : Math.max(0, now - this.last) / HZ;
    this.last = now;
    for (const one of this.ones) {
      const { pose, path } = one;
      let left = Math.max(0, s - one.waits) * one.pace, aim = facing(pose, him);
      one.waits = Math.max(0, one.waits - s);
      if (path.length && one.runs && !one.waits) aim = facing(pose, path[0]);
      while (left > 1e-6 && path.length) {
        const d = far(pose, path[0]), k = Math.min(1, left / (d || 1));
        pose.x += (path[0].x - pose.x) * k; pose.z += (path[0].z - pose.z) * k;
        left -= d;
        if (k === 1) path.shift();
      }
      const off = wrap(aim - pose.yaw);
      one.turning = Math.abs(off) > (one.turning || path.length ? .05 : BESIDE.off);
      if (one.turning) pose.yaw = wrap(pose.yaw + Math.max(-BESIDE.turn * s, Math.min(BESIDE.turn * s, off)));
    }
    return new Map(this.ones.map(({ who, pose }) => [who, pose]));
  }
}
