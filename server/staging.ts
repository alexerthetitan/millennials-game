// M-130: who stands and walks where during a chase, for any act: named marks on the floor of the room, and what each of the two does from
// which tick of a part, and which shots it is filmed in (server/takes.ts finds them). The server moves them; every screen draws the walk and
// the run it always draws.
import type { ChaseView, Eye, Frame } from '../shared/chases.ts';
import { HZ } from '../shared/constants.ts';
import type { Point, RoomId } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import type { Intent } from '../shared/protocol.ts';
import { route } from './navigation.ts';

export type Actor = 'sebi' | 'you';
/** `to`: a mark, or the other one (then `short` metres are kept, less for every step he is closer). `look`: a mark or the other one,
 *  once there; else the way they came. `over`: so many ticks for all of it, instead of a pace: who comes closer is never there too early
 *  and waits. Who has no cue in a part goes on with the last one. */
export interface Cue { who: Actor; at: number; /** Not at a tick but when this press of the part (0, 1…) is decided, `at` ticks after it. */ on?: number; /** Or so many ticks after the ring of this press, however it goes. */ ring?: number; /** Only when that press came right, or only when it did not. */ if?: 'hit' | 'miss'; /** So many ticks later once something has gone wrong. */ late?: number; to?: string; pace?: number; over?: number; short?: number; /** Never nearer than this, however close he has come (else `LEAST`). */ least?: number; look?: string; /** A step back: their face stays where they look. */ back?: true; /** Radians a second they turn with, else 7. */ turn?: number }
/** One shot, from `at` ticks into its part on; the next one is a cut, unless it has the same `key`. */
export interface Take { at: number; /** So many ticks later once something has gone wrong. */ late?: number; /** No cut: the shot of the same key, which stands still, begins to move now. */ moves?: true; /** Counted from this mark of the part (0, 1…) instead. */ ring?: number; key: string; /** It looks at him, wherever he has got to, and goes on with him at the pace he has (the height is the frame's). */ on?: 'sebi'; from: Frame; to?: Frame; ticks?: number; room?: RoomId }
export interface Stage {
  room: RoomId;
  marks: Readonly<Record<string, Point>>;
  /** A door that flies open in the middle of a part (server/room.ts opens it). */
  opens?: { part: string; at: number; door: RoomId };
  /** Lost: the lamp he puts on once the film is over. */
  finds?: string;
  /** Lamps and taps that go on or off by the scene (server/room.ts turns them). */
  turns?: readonly { part: string; at: number; what: 'light' | 'water' | 'door'; id: string; on: boolean }[];
  /** What they only look at. */
  sights?: Readonly<Record<string, Point>>;
  /** Where they are when the picture comes. */
  start: Record<Actor, string>;
  /** What they look at then, if not at him. */
  faces?: string;
  parts: Readonly<Record<string, readonly Cue[]>>;
  /** A part without any goes on in the last one. The first part has one at 0. */
  takes: Readonly<Record<string, readonly Take[]>>;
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
  const n = Math.ceil(far(a, b) / .01);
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

interface Walk { cue: Cue; path: Point[]; closer: number; /** Ticks since its cue. */ t: number }

export class Staging {
  readonly stage: Stage;
  readonly poses: Record<Actor, Intent>;
  /** The doors that are shut. */
  closed: string[];
  private walks: Partial<Record<Actor, Walk>> = {};
  private part = '';
  private begun = new Set<Cue>();
  /** Where he was a tick ago. */
  private was: Point = { x: 0, z: 0 };
  /** The shot of this tick. */
  eye?: Eye;
  /** The part that came of their choice. */
  chose?: string;
  constructor(stage: Stage, closed: string[]) {
    this.stage = stage;
    this.closed = closed;
    const at = (who: Actor) => stage.marks[stage.start[who]], his = at('sebi'), theirs = at('you');
    this.poses = { sebi: { ...his, yaw: facing(his, theirs) }, you: { ...theirs, yaw: facing(theirs, stage.faces ? stage.sights![stage.faces] : his) } };
  }

  /** Every tick, by what the chase is at. */
  tick(it: Pick<ChaseView, 'part' | 'at' | 'closer' | 'waits' | 'marks'>, now: number) {
    // Their phone is gone: they stand.
    if (it.waits) return;
    if (it.part !== this.part) { if (this.part === 'pick') this.chose = it.part; this.part = it.part; this.begun.clear(); this.moved.clear(); }
    // (In slow motion a tick is only a part of one.)
    const pass = this.last === undefined ? 1 : Math.max(0, Math.min(1, now - this.last));
    this.last = now;
    const cues = this.stage.parts[`${it.part}:${this.chose}`] ?? this.stage.parts[it.part] ?? [], t = now - it.at;
    for (const cue of cues) {
      const press = cue.ring ?? cue.on, mark = press === undefined ? undefined : it.marks?.[press], from = press === undefined ? it.at : cue.if && mark?.hit !== (cue.if === 'hit') ? undefined : cue.ring === undefined ? mark?.said : mark?.at;
      const due = from === undefined ? Infinity : from - it.at + cue.at + (it.closer && cue.late || 0);
      if (t >= due && !this.begun.has(cue)) { this.begun.add(cue); this.walks[cue.who] = { cue, path: [], closer: -1, t: 0 }; }
    }
    const starts = (one: Take) => one.ring === undefined ? one.at + (it.closer && one.late || 0) : (it.marks?.[one.ring]?.at ?? Infinity) - it.at + one.at;
    const take = (this.stage.takes[`${it.part}:${this.chose}`] ?? this.stage.takes[it.part])?.findLast((one) => starts(one) <= t);
    if (take && take.key !== this.eye?.key && take.on) {
      const { from: f, ticks = 1 } = take, him = this.poses[take.on], pace = { x: (him.x - this.was.x) / (this.passed || 1), z: (him.z - this.was.z) / (this.passed || 1) }, at = (t: number): Frame => {
        const dx = him.x + pace.x * t - f.x, dz = him.z + pace.z * t - f.z, far = Math.hypot(dx, dz) || 1;
        return { ...f, tx: f.x + dx / far * 2, tz: f.z + dz / far * 2 };
      };
      this.eye = { since: it.at + starts(take), key: take.key, from: at(0), to: at(ticks), ticks };
    } else if (take && (take.key !== this.eye?.key || take.moves && !this.moved.has(take))) {
      // (Once: an early press moves its ring in the film's time, and the picture would start again.)
      this.moved.add(take);
      this.eye = { since: it.at + starts(take), key: take.key, from: take.from, ...(take.to ? { to: take.to, ticks: take.ticks } : {}), ...(take.room ? { room: take.room } : {}) };
    }
    this.was = { x: this.poses.sebi.x, z: this.poses.sebi.z };
    this.passed = pass;
    for (const who of ['you', 'sebi'] as const) this.step(who, it.closer, pass);
  }

  private last?: number;
  private readonly moved = new Set<Take>();
  private passed = 1;
  private step(who: Actor, closer: number, pass: number) {
    const walk = this.walks[who], me = this.poses[who], other = this.poses[OTHER[who]];
    if (!walk) return;
    const { cue } = walk;
    if (cue.to && walk.closer !== closer && (walk.closer < 0 || cue.to === OTHER[who])) {
      walk.closer = closer;
      walk.path = cue.to === OTHER[who] ? this.upTo(me, other, Math.max(cue.least ?? LEAST, (cue.short ?? 1.5) - CLOSER * closer)) : way(me, this.stage.marks[cue.to], this.closed);
    }
    const rest = [me, ...walk.path].reduce((sum, p, i, all) => i ? sum + far(all[i - 1], p) : 0, 0);
    let left = (cue.over ? Math.min(rest / Math.max(1, cue.over - walk.t), PACE.run / HZ) : (cue.pace ?? PACE.walk) / HZ) * pass, aim: number | undefined;
    while (left > 1e-6 && walk.path.length) {
      const [next] = walk.path, d = far(me, next);
      if (d > .01 && !cue.back) aim = facing(me, next);
      if (d <= left) { me.x = next.x; me.z = next.z; walk.path.shift(); left -= d; continue; }
      me.x += (next.x - me.x) / d * left;
      me.z += (next.z - me.z) / d * left;
      left = 0;
    }
    walk.t += pass;
    if (aim === undefined && cue.look) {
      const at = cue.look === OTHER[who] ? other : this.stage.marks[cue.look] ?? this.stage.sights![cue.look];
      if (far(me, at) > .05) aim = facing(me, at);
    }
    if (aim !== undefined) { const off = wrap(aim - me.yaw); const most = (cue.turn ? cue.turn / HZ : TURN) * pass; me.yaw = wrap(me.yaw + Math.max(-most, Math.min(most, off))); }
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
