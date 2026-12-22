// M-049, floor 2: Bunica watches her telenovela. In every advert break the lamp goes out and she is somebody else; whoever
// moves in her living room then is chased out, and she slams the door. Nobody gets a countdown: every screen has the
// same signs. The Room owns the players, the lamp and the door; this only says what happens to them (Parlour).
import { GRANNY_FILMS, GRANNY_TIMES as T, HZ, type Character } from '../shared/constants.ts';
import { roomAt, type Point } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import { GRANNY } from '../shared/level/stairs.ts';
import type { GrannyView, PuzzleView } from '../shared/protocol.ts';
import { route } from './navigation.ts';
import type { Puzzle, Slip, Step } from './puzzles.ts';

/** What she can do to the flat. */
export interface Parlour {
  closed: readonly string[];
  /** M-053: Sebi is on this floor, or on his way up to it: no new round, no new adverts, and nobody comes out of hiding. */
  hunted: boolean;
  /** A vote is up: its card covers what the rainbow floor calls. */
  voting?: boolean;
  lamp(on: boolean): void;
  /** Her armchair is in the way, or not. */
  chair(solid: boolean): void;
  /** Into the hall, in front of the living room's door. */
  out(who: Character): void;
  /** Everybody still in the room or in the doorway is put out, then the door slams. False: not now. */
  slam(): boolean;
  open(): void;
}
const DOOR = 'living';
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const RIGHT = 128 * Math.PI / 180;

export class Adverts implements Puzzle {
  private readonly random: () => number;
  tv: 'show' | 'warn' | 'adverts' = 'show';
  private since: number;
  /** When the TV changes next; not before somebody has been in the living room. */
  private until = Infinity;
  private film: { at: number; from: number };
  private breaks = 0;
  /** Where her show stopped for the break, seconds. */
  private stopped = 0;
  private takes: [number, number, number] = [0, 0, 0];
  private granny: GrannyView;
  /** The tick by which she gives something up: the chase, the door, the way back. */
  private patience = 0;
  private shut = false;
  private emptied = false;
  /** The door is bolted until this tick. */
  private bolt?: number;
  private path: Point[] = [];

  constructor(now: number, random: () => number = Math.random) {
    this.random = random;
    this.since = now;
    this.film = { at: now, from: Math.floor(random() * GRANNY_FILMS.show) };
    this.granny = { act: 'sit', since: now, ...GRANNY.stand, yaw: GRANNY.yaw, look: 0 };
  }

  /** Nobody opens her door now (Sebi does). */
  get bolted() { return this.bolt !== undefined; }
  get up() { return this.granny.act !== 'sit'; }

  view(): PuzzleView {
    const { x, z, yaw } = this.granny, fine = (n: number) => Math.round(n * 1000) / 1000;
    return { kind: 'adverts', tv: this.tv, since: this.since, film: { ...this.film }, breaks: this.breaks, takes: [...this.takes],
      granny: { ...this.granny, x: fine(x), z: fine(z), yaw: fine(yaw) }, ...(this.bolted ? { bolted: true } : {}) };
  }

  private act(act: GrannyView['act'], now: number, patience = 0) {
    Object.assign(this.granny, { act, since: now });
    this.patience = now + patience;
    this.path = [];
  }

  tick(now: number, players: readonly Step[], flat: Parlour): Slip[] {
    const inside = players.filter((p) => roomAt(p) === DOOR && !p.held);
    // The bolt is a timer. Sebi may have opened the door meanwhile; and nobody is ever locked in.
    if (this.bolt !== undefined && (now >= this.bolt || !flat.closed.includes(DOOR) || inside.length)) {
      this.bolt = undefined;
      if (flat.closed.includes(DOOR)) flat.open();
    }
    if (this.until === Infinity && inside.length) this.until = now + T.firstTicks;
    // M-053: her show goes on while Sebi is about, and a little longer.
    if (flat.hunted && this.tv === 'show' && this.until !== Infinity) this.until = Math.max(this.until, now + T.afterTicks);
    if (this.granny.act !== 'sit') this.move(now, inside, flat);
    else if (now >= this.until) this.next(now, inside);
    // Every tick: a blown fuse or Sebi may have touched it.
    flat.lamp(this.tv !== 'adverts');
    if (this.granny.act !== 'sit') return [];
    if (this.tv !== 'adverts' || now - this.since < T.graceTicks) return [];
    // A real step: not the last centimetre of sliding along a wall.
    if (!inside.some((p) => p.moved > .01)) return [];
    this.act('stand', now);
    flat.chair(false);
    return [{ kind: 'adverts', x: GRANNY.x, z: GRANNY.z }];
  }

  /** The TV's next programme. */
  private next(now: number, inside: readonly Step[]) {
    this.since = now;
    if (this.tv === 'show') {
      this.tv = 'warn';
      this.until = now + T.warnTicks;
      // The show goes on from here after the break.
      this.stopped = (this.film.from + (now - this.film.at) / HZ) % GRANNY_FILMS.show;
      this.film = { at: now, from: GRANNY_FILMS.ads[this.breaks++ % GRANNY_FILMS.ads.length] };
      this.takes = this.takes.map((last, i) => (last + 1 + Math.floor(this.random() * ([2, 3, 3][i] - 1))) % [2, 3, 3][i]) as [number, number, number];
    } else if (this.tv === 'warn') {
      this.tv = 'adverts';
      this.until = now + T.advertTicks;
      // Her head turns to the nearest one in the room, or to the door.
      const at = this.nearest(inside) ?? GRANNY.post, left = turn(GRANNY.yaw, Math.atan2(at.x - GRANNY.x, at.z - GRANNY.z));
      // To her left only: somebody on her right is behind the longest turn she can make, or nearly in front of her.
      this.granny.look = Math.round((left >= 0 ? Math.min(RIGHT, left) : left < -Math.PI / 2 ? RIGHT : 0) * 100) / 100;
    } else this.show(now);
  }
  private show(now: number) {
    const [a, b] = T.show;
    this.tv = 'show';
    this.since = now;
    this.until = now + Math.round((a + this.random() * (b - a)) * HZ);
    this.film = { at: now, from: Math.round(this.stopped * 100) / 100 };
  }

  private nearest(of: readonly Step[]) {
    return of.filter((p) => !p.hidden).sort((a, b) => apart(a, this.granny) - apart(b, this.granny))[0];
  }

  private move(now: number, inside: readonly Step[], flat: Parlour) {
    const g = this.granny, into = now - g.since;
    if (g.act === 'stand') {
      const at = this.nearest(inside) ?? GRANNY.post;
      // She turns once she is off the chair.
      if (into > T.standTicks / 2) this.face(Math.atan2(at.x - g.x, at.z - g.z), .3);
      if (into >= T.standTicks) { this.act('chase', now); this.emptied = false; }
      return;
    }
    if (g.act === 'chase') {
      const prey = this.nearest(inside);
      if (prey && into < T.chaseTicks) {
        this.emptied = false;
        this.run(prey, now, flat);
        if (apart(g, prey) <= T.catch) flat.out(prey.character);
        return;
      }
      // Round and round the table: she has had enough, everybody is out.
      if (prey) for (const p of inside) if (!(p.hidden && flat.hunted)) flat.out(p.character);
      if (!this.emptied) { this.emptied = true; this.patience = now + T.doorTicks; }
      if (this.run(GRANNY.post, now, flat)) { const left = this.patience - now; this.act('slam', now, left); this.shut = false; }
      else if (now >= this.patience) this.act('back', now, T.backTicks);
      return;
    }
    if (g.act === 'slam') {
      this.face(GRANNY.post.yaw, .5);
      if (!this.shut && into >= T.slamAt && flat.slam()) { this.shut = true; this.bolt = now + T.boltTicks; }
      if (this.shut ? into >= T.slamTicks : now >= this.patience) this.act('back', now, T.backTicks);
      return;
    }
    if (g.act === 'back') {
      const there = this.run(GRANNY.stand, now, flat);
      if (!there && now < this.patience) return;
      Object.assign(g, GRANNY.stand);
      this.face(GRANNY.yaw, there ? .5 : Math.PI);
      if (Math.abs(turn(g.yaw, GRANNY.yaw)) < .01) this.act('down', now);
      return;
    }
    if (into < T.downTicks) return;
    this.act('sit', now);
    flat.chair(true);
    this.show(now);
  }

  private face(yaw: number, most: number) {
    const d = turn(this.granny.yaw, yaw);
    this.granny.yaw += Math.max(-most, Math.min(most, d));
  }

  /** One tick towards `to`, round the furniture and never out of the room. True once she is there. */
  private run(to: Point, now: number, flat: Parlour) {
    const g = this.granny, step = T.speed / HZ;
    if (apart(g, to) <= step) { if (roomAt(to) === DOOR) Object.assign(g, { x: to.x, z: to.z }); return true; }
    let aim = to;
    if (!this.clear(g, to, flat.closed)) {
      // The grid's corners, cut where the straight way is free.
      if (!this.path.length || (now - g.since) % 5 === 0) this.path = route(g, to);
      while (this.path.length > 1 && this.clear(g, this.path[1], flat.closed)) this.path.shift();
      aim = this.path[0] ?? to;
      if (this.path.length > 1 && apart(g, aim) < step) aim = this.path[1];
    } else this.path = [];
    const d = apart(g, aim) || 1, k = Math.min(1, step / d), next = { x: g.x + (aim.x - g.x) * k, z: g.z + (aim.z - g.z) * k };
    this.face(Math.atan2(aim.x - g.x, aim.z - g.z), .5);
    if (roomAt(next) === DOOR) Object.assign(g, next);
    return false;
  }
  private clear(a: Point, b: Point, closed: readonly string[]) {
    const n = Math.max(1, Math.ceil(apart(a, b) / .08));
    for (let i = 1; i <= n; i++) if (blocked({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }, closed as string[])) return false;
    return true;
  }
}
