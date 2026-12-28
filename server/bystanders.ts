// Where those who are in the room of a scene, but not chased, get out of its way. Worked out from the scene's own tables (where the two
// walk, where the cameras stand), so a place that moves there moves these too. They start from where they really are, walk there on their
// own feet with their face to him, and are there when it is over.
import type { Character } from '../shared/constants.ts';
import { HZ } from '../shared/constants.ts';
import { act2Eye, ownEye, SCENES, type StagedChase, type Way } from '../shared/act2/stage.ts';
import { HELD_AT } from '../shared/act3/stage.ts';
import type { ChaseView, Stand } from '../shared/chases.ts';
import { shoulderEye, shouldering } from '../shared/level/shoulder.ts';
import { CASE_DOWN, FRIDGE_DOWN, inRed, LANDING, landingWalls, onStairs, roomAt, rooms, TABLE_SHOVED, walls, WELL, type Point, type Rect, type RoomId } from '../shared/level/apartment.ts';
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
export interface Ground { rooms: readonly RoomId[]; /** Where the two of them walk. */ walks: readonly Line[]; /** From each camera to what it is there to show. */ looks: readonly Line[]; /** What lies there in the course of it, too (the round's `closed`). */ falls?: readonly string[]; /** On the stairs: whoever is on the landing steps aside there, whoever is on a flight stays. */ stairs?: true }

export const BESIDE = {
  /** Metres from the two's way, from a camera (world.ts leaves out whoever is within .75), beside a camera's line, and from each other. */
  way: .62, camera: 1, line: .34, apart: .62,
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
  const { you, him, parts } = SCENES[id], walks: Line[] = [], looks: Line[] = [], feeds = new Set<RoomId>([SCENES[id].room]);
  const at = { you: you as Point, him: him as Point };
  for (const [part, ways] of Object.entries(parts)) {
    for (const one of ['you', 'him'] as const) {
      const w: Way | undefined = ways[one];
      for (const [x, z] of w?.course?.through ?? w?.legs?.map(([, x, z]) => [x, z] as const) ?? []) { walks.push([at[one], { x, z }]); at[one] = { x, z }; }
    }
    if (!ownEye(id, part)) { const on = aroundStand(HELD_AT); walks.push(...on.walks); looks.push(...on.looks); continue; }
    for (const s of [0, 1, 3]) {
      const eye = act2Eye({ kind: 'chase', id, who, part, at: 0, since: 0, closer: 0 } as ChaseView & { id: StagedChase }, s * HZ, at.you);
      feeds.add(eye.feed);
      for (const seen of [{ x: eye.tx, z: eye.tz }, at.you, at.him]) looks.push([{ x: eye.x, z: eye.z }, { ...seen }]);
    }
  }
  const ground = { rooms: [...feeds], walks, looks, ...(id === 'bookcase' ? { falls: [CASE_DOWN] } : id === 'race' ? { falls: [TABLE_SHOVED] } : {}) };
  grounds.set(id + who, ground);
  return ground;
}

/** Act 1's: from the marks its stage has found for this room, and its takes. */
export function groundOfStage({ room, marks, start, parts, takes }: Stage, closed: string[]): Ground {
  const walks: Line[] = [], looks: Line[] = [], feeds = new Set<RoomId>([room]), at: Record<Actor, Point> = { you: marks[start.you], sebi: marks[start.sebi] };
  for (const cues of Object.values(parts)) for (const { who, to } of cues) {
    const end = !to ? undefined : to === 'you' || to === 'sebi' ? at[to] : marks[to];
    if (!end) continue;
    let from = at[who];
    for (const p of way(from, end, closed)) { walks.push([from, p]); from = p; }
    at[who] = end;
  }
  for (const list of Object.values(takes)) for (const { from, to, room: feed } of list) {
    if (feed) feeds.add(feed);
    for (const f of to ? [from, to] : [from]) looks.push([{ x: f.x, z: f.z }, { x: f.tx, z: f.tz }]);
  }
  return { rooms: [...feeds], walks, looks };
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

/** How bad a place is: 0 is against a wall, out of everybody's way and out of the picture's. */
export function badness(p: Point, { walks, looks }: Ground, taken: readonly Point[] = []) {
  let bad = Math.max(0, Math.min(...(onStairs(p) ? landingWalls : walls).map((w: Rect) => distanceTo(p, w))) - .24) * 1.2;
  bad += Math.max(0, BESIDE.way - Math.min(...walks.map((l) => besideLine(p, l)))) * 40;
  bad += Math.max(0, BESIDE.camera - Math.min(...looks.map(([eye]) => far(p, eye)))) * 40;
  bad += Math.max(0, BESIDE.line - Math.min(...looks.map((l) => besideLine(p, l)))) * 25;
  for (const o of taken) bad += Math.max(0, BESIDE.apart - far(p, o)) * 40;
  return bad;
}
/** The best place in the room they are in. */
export function refuge(from: Point, ground: Ground, shut: string[], taken: readonly Point[] = []): Point {
  const closed = [...shut, ...ground.falls ?? []];
  // (On a flight they stay where they are.)
  if (ground.stairs && from.x > WELL.x) return { x: from.x, z: from.z };
  const room = roomAt(from), areas = ground.stairs ? [LANDING] : rooms.find((r) => r.id === room)?.areas as readonly Rect[] | undefined;
  let best: Point = { x: from.x, z: from.z }, least = badness(best, ground, taken) + .1;
  for (const a of areas ?? []) for (let x = a.x + .1; x < a.x + a.w; x += .12) for (let z = a.z + .1; z < a.z + a.d; z += .12) {
    const p = { x, z }, off = far(p, from) * .5;
    if (off >= least || roomAt(p) !== room || inRed(p) || onStairs(p) !== !!ground.stairs || blocked(p, closed)) continue;
    let bad = off + badness(p, ground, taken);
    if (bad >= least) continue;
    // (The real way there, round the furniture; none: not there.)
    const path = way(from, p, closed), end = path.at(-1);
    if (!end || far(end, p) > .15) continue;
    bad += (path.reduce((sum, q, i) => sum + far(i ? path[i - 1] : from, q), 0) - far(p, from)) * .8;
    if (bad < least) { least = bad; best = p; }
  }
  return best;
}

interface One { who: Character; pose: Intent; path: Point[]; pace: number; waits: number; runs: boolean; turning: boolean }
export class Bystanders {
  readonly who: readonly Character[];
  private readonly ones: One[];
  private last?: number;
  constructor(players: readonly { who: Character; pose: Intent }[], ground: Ground, closed: string[]) {
    const taken: Point[] = [], { looks } = ground;
    // Whoever stands in the worst place chooses first.
    const order = [...players].sort((a, b) => badness(b.pose, ground) - badness(a.pose, ground));
    this.ones = order.map(({ who, pose }, i) => {
      const to = refuge(pose, ground, closed, taken), path = far(pose, to) < .08 ? [] : way(pose, to, closed);
      taken.push(to);
      const long = path.reduce((sum, q, j) => sum + far(j ? path[j - 1] : pose, q), 0);
      return { who, pose: { ...pose }, path, // (Whoever is before a camera is out of there fast.)
        pace: Math.max(BESIDE.walk, Math.min(BESIDE.hurry, long / (looks.some((l) => far(l[0], pose) < 1.6 && besideLine(pose, l) < .45) ? .45 : 1.1))), waits: BESIDE.wakes + i * BESIDE.next, runs: long > BESIDE.backs, turning: false };
    });
    // (Whoever is on the very steps the two are filmed on would be inside them: not in the picture, but still there.)
    this.who = this.ones.filter(({ pose }) => !ground.stairs || pose.x <= WELL.x || Math.min(...ground.walks.map((l) => besideLine(pose, l))) > .45).map(({ who }) => who);
  }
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
