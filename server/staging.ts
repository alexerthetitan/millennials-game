// M-130: who stands and walks where during a chase, for any act: named marks on the floor of the room, and what each of the two does from
// which tick of a part. The server moves them; every screen draws the walk and the run it always draws. No film camera style in here.
import type { ChaseView, Stand } from '../shared/chases.ts';
import { HZ } from '../shared/constants.ts';
import { furniture, inRed, onStairs, roomAt, walls, type Point, type RoomId } from '../shared/level/apartment.ts';
import { blocked, crosses, distanceTo } from '../shared/level/motion.ts';
import type { Intent } from '../shared/protocol.ts';
import { openLeaves } from '../shared/level/swing.ts';
import { route } from './navigation.ts';

export type Actor = 'sebi' | 'you';
/** `to`: a mark, or the other one (then `short` metres are kept, less for every step he is closer). `look`: a mark or the other one,
 *  once there; else the way they came. Who has no cue in a part goes on with the last one. */
export interface Cue { who: Actor; at: number; to?: string; pace?: number; short?: number; look?: string }
export interface Stage {
  room: RoomId;
  marks: Readonly<Record<string, Point>>;
  /** Where they are when the picture comes. */
  start: Record<Actor, string>;
  parts: Readonly<Record<string, readonly Cue[]>>;
}
export const PACE = { walk: 1.3, run: 2.6 } as const;
/** Every step closer takes so much off `short`; never nearer than `least`. */
const CLOSER = .35, LEAST = .65;
/** Radians a tick. */
const TURN = 7 / HZ;
const OTHER: Record<Actor, Actor> = { sebi: 'you', you: 'sebi' };

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Nothing in the way of a straight walk. */
export function clear(a: Point, b: Point, closed: string[]) {
  const n = Math.ceil(far(a, b) / .05);
  for (let i = 1; i < n; i++) if (blocked({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }, closed)) return false;
  return true;
}
/** The grid's way with its corners cut: straight lines, as somebody walks. */
export function way(from: Point, to: Point, closed: string[]): Point[] {
  const steps = [from, ...route(from, to)], out: Point[] = [];
  for (let i = 0; i < steps.length - 1;) {
    let j = steps.length - 1;
    while (j > i + 1 && !clear(steps[i], steps[j], closed)) j--;
    out.push(steps[j]);
    i = j;
  }
  return out;
}

interface Walk { cue: Cue; path: Point[]; closer: number }

export class Staging {
  readonly stage: Stage;
  readonly poses: Record<Actor, Intent>;
  private readonly closed: string[];
  private walks: Partial<Record<Actor, Walk>> = {};
  private part = '';
  private begun = 0;
  constructor(stage: Stage, closed: string[]) {
    this.stage = stage;
    this.closed = closed;
    const at = (who: Actor) => stage.marks[stage.start[who]], his = at('sebi'), theirs = at('you');
    this.poses = { sebi: { ...his, yaw: facing(his, theirs) }, you: { ...theirs, yaw: facing(theirs, his) } };
  }

  /** Every tick, by what the chase is at. */
  tick(it: Pick<ChaseView, 'part' | 'at' | 'closer' | 'waits'>, now: number) {
    // Their phone is gone: they stand.
    if (it.waits) return;
    if (it.part !== this.part) { this.part = it.part; this.begun = 0; }
    const cues = this.stage.parts[it.part] ?? [], t = now - it.at;
    for (; this.begun < cues.length && cues[this.begun].at <= t; this.begun++) this.walks[cues[this.begun].who] = { cue: cues[this.begun], path: [], closer: -1 };
    for (const who of ['you', 'sebi'] as const) this.step(who, it.closer);
  }

  private step(who: Actor, closer: number) {
    const walk = this.walks[who], me = this.poses[who], other = this.poses[OTHER[who]];
    if (!walk) return;
    const { cue } = walk;
    if (cue.to && walk.closer !== closer && (walk.closer < 0 || cue.to === OTHER[who])) {
      walk.closer = closer;
      walk.path = cue.to === OTHER[who] ? this.upTo(me, other, Math.max(LEAST, (cue.short ?? 1.5) - CLOSER * closer)) : way(me, this.stage.marks[cue.to], this.closed);
    }
    let left = (cue.pace ?? PACE.walk) / HZ, aim: number | undefined;
    while (left > 1e-6 && walk.path.length) {
      const [next] = walk.path, d = far(me, next);
      if (d > .01) aim = facing(me, next);
      if (d <= left) { me.x = next.x; me.z = next.z; walk.path.shift(); left -= d; continue; }
      me.x += (next.x - me.x) / d * left;
      me.z += (next.z - me.z) / d * left;
      left = 0;
    }
    if (aim === undefined && cue.look) {
      const at = cue.look === OTHER[who] ? other : this.stage.marks[cue.look];
      if (far(me, at) > .05) aim = facing(me, at);
    }
    if (aim !== undefined) { const off = wrap(aim - me.yaw); me.yaw = wrap(me.yaw + Math.max(-TURN, Math.min(TURN, off))); }
  }
  /** As far as `keep` metres before them; he never steps back for it. */
  private upTo(me: Point, other: Point, keep: number): Point[] {
    const path = way(me, other, this.closed), out: Point[] = [];
    let at: Point = { x: me.x, z: me.z };
    if (far(at, other) <= keep) return out;
    for (const next of path) {
      if (far(next, other) > keep) { out.push(next); at = next; continue; }
      const d = far(at, next);
      for (let s = .05; s < d; s += .05) {
        const p = { x: at.x + (next.x - at.x) * s / d, z: at.z + (next.z - at.z) * s / d };
        if (far(p, other) <= keep) { out.push(p); return out; }
      }
      return out;
    }
    return out;
  }
}

/** They have a curtain round them. */
const CURTAINS = ['bathtub', 'bath2Shower'];
/** What stands in the way of a camera at 1.6 m: walls, tall furniture, the leaf of an open door. */
const tall = (closed: string[]) => [...walls, ...furniture.filter((f) => f.height > 1.2 || CURTAINS.includes(f.id)).map((f) => f.box), ...[...openLeaves].filter(([id]) => !closed.includes(id)).map(([, box]) => box)];
/** A plain camera for a stage, until the way these are filmed is decided (Xer): in its room, over low furniture too, on nobody's back, with
 *  as many of the marks as it can see, and the two of them not one behind the other. */
export function lookout({ room, marks, start, parts }: Stage, closed: string[]): Stand {
  // Only where somebody goes, not what they look at.
  const used = new Set([start.sebi, start.you, ...Object.values(parts).flat().map((cue) => cue.to)]);
  const at = Object.entries(marks).filter(([name, p]) => used.has(name) && roomAt(p) === room).map(([, p]) => p), theirs = marks[start.you], his = marks[start.sebi], walled = tall(closed);
  const mid = { x: at.reduce((n, p) => n + p.x, 0) / at.length, z: at.reduce((n, p) => n + p.z, 0) / at.length };
  let from = theirs, least = Infinity;
  for (let x = -5; x <= 5; x += .2) for (let z = -5; z <= 5; z += .2) {
    const eye = { x: mid.x + x, z: mid.z + z };
    if (inRed(eye) || onStairs(eye) || roomAt(eye) !== room || walled.some((box) => distanceTo(eye, box) < .22) || walled.some((box) => crosses(eye, theirs, box))) continue;
    const ahead = facing(eye, mid), wide = Math.max(...at.map((p) => Math.abs(wrap(facing(eye, p) - ahead)))), near = Math.min(...at.map((p) => far(eye, p)));
    const hidden = at.filter((p) => walled.some((box) => crosses(eye, p, box))).length, apart = roomAt(his) === room ? Math.abs(wrap(facing(eye, his) - facing(eye, theirs))) : 1;
    const bad = hidden * 1.5 + Math.max(0, wide - .75) * 4 + Math.max(0, 1.4 - near) * 3 + Math.max(0, near - 2.6) * .3 + Math.max(0, .35 - apart) * 5;
    if (bad < least) { least = bad; from = eye; }
  }
  return { ...mid, yaw: facing(from, mid), room, side: 1, far: far(from, mid), from: { x: from.x, z: from.z } };
}
