// M-140 (begun in M-130): he takes somebody by the ear. The clips of the pair have the ear at his right hand, so he steps and turns until it
// is there: every catch looks right wherever it happens. The first time a round the TV shows it on its whole page, with a camera that sees
// both faces; the game goes on for everybody else.
import type { Character } from '../shared/constants.ts';
import type { Frame } from '../shared/moment.ts';
import { DOOR_ROOMS, inRed, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { feeds } from '../shared/level/cameras.ts';
import { GRAB, hips } from '../shared/level/ear.ts';
import { blocked } from '../shared/level/motion.ts';
import type { GrabView } from '../shared/protocol.ts';
import { behind, blocks, find, hidden, nearer, type Dot } from './takes.ts';

/** How many of the places he may take are looked at with a camera at most (each costs some milliseconds: a good one ends it), and how
 *  different two of them are. */
const TRIES = 8, GOOD = 1, NEXT = .5, FINE = .02;
/** So far he steps for it at most (metres), the places in between, and the ways he may turn. */
const STEPS = [0, .2, .4, .6, .8, 1], ROUND = 12, TURNS = 24;
/** What a metre of his, a metre of theirs (they are drawn at his hand) and a radian of his cost; more than `FAR` metres of theirs is a jump. */
const COST = { his: .8, theirs: 1.2, turn: .12, arm: .8 }, FAR = 1.1, ARM = [.36, .52];
/** A film with more against it than this is none. */
const POOR = 3;
/** The ear is on his side of their head: from further round it than this (metres) the head hides his fingers. */
const ROUND_IT = .19;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** From him, who looks to `yaw`: metres to his right and behind him. */
const beside = (his: Point, yaw: number, right: number, back: number, y: number, w: number): Dot => ({ x: his.x + Math.cos(yaw) * right + Math.sin(yaw) * back, z: his.z + Math.cos(yaw) * back - Math.sin(yaw) * right, y, w });

/** The picture of him with an ear in his hand, his face to `yaw`, from `room`; `cost`: how far it is from a good one. */
export function picture(his: Point, yaw: number, closed: string[], room: RoomId): { from: Frame; cost: number } {
  // Where the clips have them: his head, theirs down at his chest, and the hand.
  const head = { ...his, y: 1.6, w: 3 }, theirs = beside(his, yaw, .76, .16, 1.41, 4), hand = beside(his, yaw, .51, .18, 1.36, 2), see = [head, { ...his, y: 1.84 }, theirs, { ...theirs, y: 1.56, w: 2 }, hand, ...[.58, .88].map((right) => beside(his, yaw, right, .17, 1.28, 2)), beside(his, yaw, .72, .5, 1, .5)];
  const all = blocks(room, closed), mid = { x: (his.x + theirs.x) / 2, z: (his.z + theirs.z) / 2 };
  const at = find({ room, closed, y: 1.4, who: [his], of: mid, near: 1.4, far: 2.1, face: { x: mid.x - Math.sin(yaw), z: mid.z - Math.cos(yaw) }, apart: [his, theirs], see, before: { dot: hand, head: theirs, by: ROUND_IT } });
  const off = Math.abs(wrap(Math.atan2(-(at.x - mid.x), -(at.z - mid.z)) - yaw)), blind = see.filter((dot) => hidden(at, dot, all, FINE)).reduce((sum, dot) => sum + (dot.w ?? 1), 0);
  return { from: at, cost: Math.max(0, off - .7) * 2 + blind + (behind(at, hand, theirs, ROUND_IT) ? 4 : 0) + Math.max(0, 1.2 - Math.hypot(at.x - mid.x, at.z - mid.z)) * 3 };
}

const clear = (from: Point, to: Point, closed: string[]) => {
  const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .08);
  for (let i = 1; i <= n; i++) if (blocked({ x: from.x + (to.x - from.x) * i / n, z: from.z + (to.z - from.z) * i / n }, closed)) return false;
  return true;
};
export interface Place { x: number; z: number; yaw: number; cost: number }
/** The places from which he has their ear in his hand, best first: floor for both, nothing between them, and no wall in their head.
 *  `most`: this many, clearly different ones. */
export function places(who: Character, his: Point & { yaw: number }, theirs: Point, closed: string[], most = 1): Place[] {
  const all: Place[] = [], good: Place[] = [], here = roomAt(his), there = roomAt(theirs);
  const solid = [...blocks(there, closed), ...here === there ? [] : blocks(here, closed)];
  // His other arm hangs well out: better not in a wall.
  const inWall = (at: Point, yaw: number) => ARM.some((out) => { const { x, z } = beside(at, yaw, -out, -.08, 0, 0); return solid.some(({ box, h, from }) => !from && h > 1 && x > box.x && x < box.x + box.w && z > box.z && z < box.z + box.d); });
  for (const far of STEPS) for (let k = 0; k < (far ? ROUND : 1); k++) {
    const at = { x: his.x + Math.cos(k / ROUND * 2 * Math.PI) * far, z: his.z + Math.sin(k / ROUND * 2 * Math.PI) * far };
    // Never over them.
    if (far && (blocked(at, closed) || !clear(his, at, closed))) continue;
    for (let i = 0; i < TURNS; i++) {
      const yaw = wrap(his.yaw + i / TURNS * 2 * Math.PI), to = hips(who, at, yaw, 1), slide = Math.hypot(to.x - theirs.x, to.z - theirs.z);
      if (slide < FAR) all.push({ ...at, yaw, cost: far * COST.his + slide * COST.theirs + Math.abs(wrap(yaw - his.yaw)) * COST.turn + (inWall(at, yaw) ? COST.arm : 0) });
    }
  }
  all.sort((a, b) => a.cost - b.cost);
  for (const it of all) {
    if (good.length >= most) break;
    if (good.some((other) => Math.abs(wrap(other.yaw - it.yaw)) < NEXT)) continue;
    const to = hips(who, it, it.yaw, 1), face = beside(it, it.yaw, .76, .16, 1.38, 1);
    if (blocked(to, closed) || !clear(theirs, to, closed)) continue;
    // Their head is bent forward over the floor before them: over a table it may be, in a wall or a cupboard it may not.
    if (solid.some(({ box, h, from }) => { const by = from ? 0 : .12; return h > 1.05 && face.x > box.x - by && face.x < box.x + box.w + by && face.z > box.z - by && face.z < box.z + box.d + by; })) continue;
    if ([{ ...to, y: 1.1 }, face].some((dot) => hidden({ x: it.x, z: it.z, y: 1.3 }, dot, solid, FINE))) continue;
    good.push(it);
  }
  return good;
}

/** He takes `who` by the ear now: where he goes for it, and the film of it if there is to be one (`film`) and a good place for its camera. */
export function takeEar(who: Character, his: Point & { yaw: number }, theirs: Point, closed: string[], since: number, film: boolean): { place: Place; view: GrabView } | undefined {
  const at = roomAt(theirs), shown = film && !inRed(theirs) && !inRed(his) && feeds.some((feed) => feed.id === at);
  const ways = places(who, his, theirs, closed, shown ? TRIES : 1);
  if (!ways.length) return undefined;
  let good: { place: Place; room: RoomId; from: Frame; cost: number } | undefined;
  if (shown) for (const place of ways) {
    // From their room, or, when he stands in the doorway of a small one, from the room behind him (one the TV sees theirs from, through the door).
    const his = roomAt(place), views = [at, ...his !== at && feeds.some((feed) => feed.id === his) && [...DOOR_ROOMS.values()].some((two) => two.includes(his) && two.includes(at)) ? [his] : []];
    for (const room of views) {
      const seen = picture(place, place.yaw, closed, room);
      if (seen.cost <= POOR && (!good || place.cost + seen.cost < good.place.cost + good.cost)) good = { place, room, ...seen };
      if (seen.cost <= GOOD) break;
    }
    if (good && good.cost <= GOOD) break;
  }
  const place = good?.place ?? ways[0], hand = since + GRAB.reach;
  return { place, view: { who, since, hand, until: hand + (good ? GRAB.stand : GRAB.holds), x: place.x, z: place.z, yaw: place.yaw,
    ...good ? { film: { room: good.room, since: since + GRAB.cut, until: hand + GRAB.stand, from: good.from, to: nearer(good.from, .12) } } : {} } };
}
