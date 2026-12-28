// M-131: act 2's two chases on the server: who sets one off and when, and where the two of them are while it plays. The rules of a
// chase are server/chase.ts; its data shared/act2. M-145: and act 3's (shared/act3), which begins on one of his visits. The Room says what it means that they got away or were caught.
import { HZ, type Character } from '../shared/constants.ts';
import type { ChaseView } from '../shared/chases.ts';
import { ACT2, type Act2Chase } from '../shared/act2/chases.ts';
import { APART, FOUND, NEARER, GRABS, INSIDE, REACH, SCENES, type StagedChase, type Way } from '../shared/act2/stage.ts';
import { roomAt, type Point } from '../shared/level/apartment.ts';
import { ACT3 } from '../shared/balcony/chase.ts';
import { caseStands } from '../shared/level/motion.ts';
import { route } from './navigation.ts';

type Pose = Point & { yaw: number };
export interface Someone { character: Character; pose: Pose; connected: boolean; /** Under a bed, on a chair, in somebody's hands: not for this. */ busy: boolean; hidden?: string }
export interface Flat {
  now: number; act: number; temperature: number;
  /** Nobody and nothing has Sebi (act 3: he is in the flat on a visit, and after nobody). */
  idle: boolean; sebi: Point;
  /** Rooms without light, doors that cannot be opened by a push, hiding places nobody can go into now. */
  dark: readonly string[]; barred: readonly string[]; full: (spot: string) => boolean;
  living: readonly Someone[];
  /** After 16 °C: the red door is still shut. */
  sealed?: boolean;
}

/** Ways may cross somebody who stands there: not within this. */
const CLEAR = .5;
const TURN = .24;
/** Running round a corner they turn as fast as it asks (radians a tick). */
const RUNS = .55;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

export class Act2 {
  private readonly plays: readonly Act2Chase[];
  constructor(plays = ACT2.plays) { this.plays = plays; }
  private last?: Character;
  private since = new Map<StagedChase, number>();
  private readonly done = new Set<StagedChase>();

  /** Whom which one would be for now, if anybody. */
  wanted(flat: Flat): { id: StagedChase; who: Character } | undefined {
    if (!flat.idle) return undefined;
    for (const id of [...this.plays, 'bookcase'] as const) {
      if (this.done.has(id) || flat.act !== (id === 'bookcase' || id === 'balcony' ? 3 : 2) || id !== 'bookcase' && flat.temperature < ACT2.from[id] || !this.ready(id, flat)) continue;
      const able = flat.living.filter((p) => p.connected && !p.busy && this.there(id, p.pose) && !flat.living.some((o) => o !== p && this.inTheWay(id, o)));
      if (!able.length) continue;
      const since = this.since.get(id) ?? flat.now, others = flat.living.some((p) => p.connected && p.character !== this.last);
      this.since.set(id, since);
      const who = able.find((p) => p.character !== this.last) ?? (!others || flat.now - since >= ACT2.yieldTicks ? able[0] : undefined);
      if (who) return { id, who: who.character };
    }
    return undefined;
  }
  /** It has begun. */
  begun(id: StagedChase, who: Character) { this.done.add(id); this.last = who; this.lead = 0; this.part = undefined; this.speed = { you: { x: 0, z: 0 }, him: { x: 0, z: 0 } }; }

  /** Somebody died in it: who comes back to before it meets it again. */
  undone(id: StagedChase) { this.done.delete(id); }
  /** On from a checkpoint: his visits count from the start again. */
  again() { this.visits = 0; }

  private came = -Infinity;
  private visits = 0;
  /** M-164: every tick after 16 °C: when he last came in. */
  visited(at: number) { if (at > this.came) { this.came = at; this.visits++; } }

  private ready(id: StagedChase, flat: Flat) {
    if (id === 'balcony') return !!flat.sealed && this.visits >= ACT3.visits && !flat.barred.includes('sebi');
    if (id === 'bookcase') return caseStands() && !flat.barred.includes('gaming') && !flat.full('gamingBed');
    // The light is one of the two ways, and he must come from somewhere else.
    if (id === 'race') return !flat.dark.includes('living') && !flat.barred.includes('living') && roomAt(flat.sebi) !== 'living';
    return !flat.barred.includes('sebi') && roomAt(flat.sebi) !== 'sebi' && !flat.full('sebiBed') && !flat.full('sebiCurtain');
  }
  private there(id: StagedChase, at: Pose) {
    if (id === 'bookcase' && roomAt(at) === 'gaming') return true;
    // (The balcony is his room's.)
    if (id === 'balcony') return roomAt(at) === 'sebi';
    // The inner hall, on the way anywhere; his room, without the balcony, or the hall outside his door (they are inside at the cut:
    // few go in there by themselves).
    if (roomAt(at) === 'hall') return at.x < 6.9 && (id !== 'redDoor' || at.z < 5.6);
    return id === 'redDoor' && roomAt(at) === 'sebi' && at.x > 1;
  }
  private inTheWay(id: StagedChase, o: Someone) {
    if (o.hidden) return false;
    if (id === 'redDoor' && roomAt(o.pose) === 'sebi' || id === 'balcony' && roomAt(o.pose) === 'sebi' && o.pose.x < 1 || id === 'bookcase' && roomAt(o.pose) === 'gaming') return true;
    const { you, him, parts } = SCENES[id];
    return [you, him].some((from, i) => {
      let at: Point = from;
      return Object.values(parts).some((part) => { const way = i ? part.him : part.you; return (way?.course?.through ?? way?.legs?.map(([, x, z]) => [x, z] as const) ?? []).some(([x, z]) => { const near = between(o.pose, at, { x, z }) < CLEAR; at = { x, z }; return near; }); });
    });
  }

  // ── The places, tick by tick ─────────────────────────────────────────────
  private part?: string;
  private from!: { you: Pose; him: Pose };
  private to?: Way;
  /** How much nearer he is than his way says. */
  private lead = 0;
  /** How close he was when the part began, and since when he has heard them. */
  private closer = 0;
  private way?: Way;
  private heard?: number;

  private speed = { you: { x: 0, z: 0 }, him: { x: 0, z: 0 } };
  private into = this.speed;
  private then = 0;
  /** On the smooth line of a course (Hermite: from the speed they come with, through every point): they look the way they run. */
  private runs(who: 'you' | 'him', { through, over, ends = [0, 0], gathers = 0 }: NonNullable<Way['course']>, was: Pose, since: number): Pose {
    const t = since < gathers ? since * since / (2 * gathers) : since - gathers / 2;
    const from = this.from[who], into = this.into[who], at = [{ x: from.x, z: from.z }, ...through.map(([x, z]) => ({ x, z }))];
    const far = at.slice(1).map((p, i) => Math.max(.001, Math.hypot(p.x - at[i].x, p.z - at[i].z))), all = far.reduce((a, b) => a + b);
    const when = [0]; for (const d of far) when.push(when.at(-1)! + d / all * over);
    const last = at.length - 1, slope = (i: number) => i === 0 ? into : i === last ? { x: ends[0], z: ends[1] } : { x: (at[i + 1].x - at[i - 1].x) / (when[i + 1] - when[i - 1]), z: (at[i + 1].z - at[i - 1].z) / (when[i + 1] - when[i - 1]) };
    if (t >= over) { const k = Math.min(t - over, .25), x = at[last].x + ends[0] * k, z = at[last].z + ends[1] * k; return { x, z, yaw: SCENES.race.parts[this.part!]?.[who]?.look && !k ? was.yaw : this.turned(was, ends[0] || ends[1] ? Math.atan2(-ends[0], -ends[1]) : was.yaw) }; }
    const i = Math.max(1, when.findIndex((s) => s > t)), h = when[i] - when[i - 1], u = (t - when[i - 1]) / h, a = slope(i - 1), b = slope(i), u2 = u * u, u3 = u2 * u;
    const on = (p: number, q: number, m: number, n: number) => (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * m + (3 * u2 - 2 * u3) * q + (u3 - u2) * h * n;
    const pace = (p: number, q: number, m: number, n: number) => ((6 * u2 - 6 * u) * (p - q)) / h + (3 * u2 - 4 * u + 1) * m + (3 * u2 - 2 * u) * n;
    const vx = pace(at[i - 1].x, at[i].x, a.x, b.x), vz = pace(at[i - 1].z, at[i].z, a.z, b.z);
    return { x: on(at[i - 1].x, at[i].x, a.x, b.x), z: on(at[i - 1].z, at[i].z, a.z, b.z), yaw: Math.hypot(vx, vz) > .4 ? this.turned(was, Math.atan2(-vx, -vz)) : was.yaw };
  }
  private turned(was: Pose, to: number) { const by = angle(to - was.yaw); return angle(was.yaw + Math.max(-RUNS, Math.min(RUNS, by * .8))); }

  /** Where the two are at `now`. */
  place(it: ChaseView, now: number, you: Pose, him: Pose): { you: Pose; him: Pose; hides?: string } {
    const id = it.id as StagedChase, part = SCENES[id].parts[it.part];
    if (this.part !== it.part) {
      this.part = it.part;
      // Taken out of the lead he has: it is laid over his way again below.
      this.from = { you: { ...you }, him: { ...him } };
      this.lead = 0;
      this.into = { you: { ...this.speed.you }, him: { ...this.speed.him } };
      this.way = paced(part.you, you);
      this.closer = it.closer;
      this.heard = undefined;
      // (M-164: on the balcony he only looks after them.)
      this.to = it.end && !it.end.won && !part.him && id !== 'balcony' ? FOUND[it.part] ? { ...reaching(him, FOUND[it.part], FOUND[it.part].far), look: FOUND[it.part].look } : it.part === 'taken' ? reaching(him, you, GRABS, you.z < 4.6 && him.z > INSIDE.z + .05 ? INSIDE : undefined) : reaching(him, you) : past(part.him, him);
    }
    const t = (now - it.at) / HZ, ran = { you: part.you?.course, him: this.to?.course }, mine = ran.you ? this.runs('you', ran.you, you, t) : step(this.from.you, you, it.part === 'taken' ? { look: him } : this.way, t);
    if (it.closer > this.closer) { this.closer = it.closer; this.heard = now; }
    const listens = this.to?.hears && this.heard !== undefined && now - this.heard < 1.4 * HZ ? { ...this.to, look: this.to.hears } : this.to;
    const next = ran.him ? this.runs('him', ran.him, him, t) : step(this.from.him, him, listens, t);
    // (How fast they come into the next part.)
    const dt = (now - this.then) / HZ;
    if (dt > 0) for (const [who, a, b] of [['you', you, mine], ['him', him, next]] as const) this.speed[who] = { x: (b.x - a.x) / dt, z: (b.z - a.z) / dt };
    this.then = now;
    // Every mistake brings him nearer, never into them.
    if (this.to?.nearer) {
      const d = Math.hypot(mine.x - next.x, mine.z - next.z), want = Math.max(0, Math.min(it.closer * NEARER, d - APART));
      this.lead += Math.max(-.04, Math.min(.04, want - this.lead));
      if (d > .01) { next.x += (mine.x - next.x) / d * this.lead; next.z += (mine.z - next.z) / d * this.lead; }
    }
    return { you: mine, him: next, ...(part.hides && t >= part.hides.at ? { hides: part.hides.spot } : {}) };
  }
}

/** By their pace: the seconds of each leg out of how far it is. */
function paced(way: Way | undefined, from: Point): Way | undefined {
  if (!way?.pace) return way;
  let at = from, t = 0;
  return { ...way, legs: way.legs?.map(([, x, z]) => { t += Math.hypot(x - at.x, z - at.z) / way.pace!; at = { x, z }; return [t, x, z] as const; }) };
}
/** In at the door already (his mistakes brought him nearer): not back to it first. */
function past(way: Way | undefined, him: Point): Way | undefined {
  const [first, ...rest] = way?.legs ?? [], door = SCENES.redDoor.parts.dive.him!.legs![0];
  return first && first[1] === door[1] && first[2] === door[2] && him.x < door[1] ? { ...way, legs: rest } : way;
}
/** Straight up to them, round the furniture, and a hand's reach before them he stops. `by`: not before he has been there. */
function reaching(him: Point, you: Point, reach = REACH, by?: Point): Way {
  const legs: [number, number, number][] = [], far = (p: Point) => Math.hypot(p.x - you.x, p.z - you.z);
  let at: Point = him, t = 0;
  if (by) { t = Math.hypot(by.x - him.x, by.z - him.z); at = by; legs.push([t, by.x, by.z]); }
  for (const p of far(at) <= reach ? [] : [...route(at, you).slice(1, -1), you]) {
    const d = Math.hypot(p.x - at.x, p.z - at.z), steps = Math.ceil(d / .02);
    // Along the way until he is within reach, wherever on it that is.
    let k = 1;
    for (let i = 1; i <= steps; i++) if (far({ x: at.x + (p.x - at.x) * i / steps, z: at.z + (p.z - at.z) * i / steps }) <= reach) { k = i / steps; break; }
    const to = { x: at.x + (p.x - at.x) * k, z: at.z + (p.z - at.z) * k };
    t += d * k;
    legs.push([t, to.x, to.z]);
    at = to;
    if (far(at) <= reach) break;
  }
  // There in a second, however far.
  const k = Math.min(1 / 2.6, 1 / Math.max(t, .01));
  return { legs: legs.map(([s, x, z]) => [s * k, x, z] as const), look: you };
}
/** Along the legs from where they were when the part began; they turn the way they go. */
function step(from: Pose, was: Pose, way: Way | undefined, t: number): Pose {
  let at: Point = from, before = 0, to = was.yaw;
  const legs = way?.legs ?? [];
  let going = false;
  for (const [seconds, x, z] of legs) {
    if (t < seconds) {
      const k = Math.max(0, (t - before) / (seconds - before)), goal = { x, z };
      if (Math.hypot(x - at.x, z - at.z) > .02) { to = facing(at, goal); going = true; }
      at = { x: at.x + (x - at.x) * k, z: at.z + (z - at.z) * k };
      break;
    }
    at = { x, z };
    before = seconds;
  }
  if ((!going || way?.faces) && way?.look && t >= (way.look.from ?? 0)) to = facing(at, way.look);
  const turn = angle(to - was.yaw);
  if (way?.going && t < .1) return { x: at.x, z: at.z, yaw: angle(to) };
  return { x: at.x, z: at.z, yaw: angle(was.yaw + Math.max(-TURN, Math.min(TURN, turn * .5))) };
}
function between(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, k = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)) : 0;
  return Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k);
}
