// M-049, M-119, floor 2: Bunica watches her telenovela, the key to the cabinet in her lap. Somebody finds the station on her TV's dial (M-208), somebody pulls the key
// out by its string while she laughs. When the picture dies, or she notices, the adverts are on, the lamp goes out and she is somebody else;
// whoever moves in her living room then is chased out, and she slams the door. Nobody gets a countdown: every screen has the same signs. The Room owns the players, the lamp and the door; this only says what happens to them (Parlour).
import { PAIR_ROOM } from '../shared/granny/attack.ts';
import { AERIAL, EVENING, GRANNY_FILMS, GRANNY_TIMES as T, HZ, KEY, type Character } from '../shared/constants.ts';
import { doors, roomAt, type Point } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { WHOLE } from '../shared/granny/act.ts';
import { GRANNY } from '../shared/level/stairs.ts';
import type { GrannyView, PuzzleView } from '../shared/protocol.ts';
import { route } from './navigation.ts';
import type { Puzzle, Slip, Step } from './puzzles.ts';

/** What she can do to the flat. */
export interface Parlour {
  closed: readonly string[];
  /** M-053: Sebi is on this floor, or on his way up to it: no new round, no new adverts, and nobody comes out of hiding. */
  hunted: boolean;
  /** A vote is up: its card covers the screens. */
  voting?: boolean;
  lamp(on: boolean): void;
  /** Her armchair is in the way, or not. */
  chair(solid: boolean): void;
  /** Into the hall, in front of the living room's door. */
  out(who: Character): void;
  /** M-106: she has them: they are exactly here, and do nothing themselves. */
  place(who: Character, at: Point & { yaw: number }): void;
  /** M-106: a free place in the hall for whoever she throws. `taken`: where others land in the same moment. */
  landing(who: Character, taken: readonly Point[]): Point;
  /** M-106: somebody in her way steps aside. */
  push(who: Character, dx: number, dz: number): void;
  /** The door slams. False: not now (Sebi stands in it). */
  slam(): boolean;
  /** M-119: the door shut on whoever is in there with her. False: not now (somebody stands in it). */
  trap(): boolean;
  open(): void;
}
const DOOR = 'living', LEAF = doors.find((d) => d.id === DOOR)!.box;
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, n: number) => { const k = Math.min(1, Math.max(0, (n - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Nobody comes nearer than this to her or to whom she holds, metres. */
const ROOM = PAIR_ROOM;
const RIGHT = 128 * Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Somebody's hold, one tick after the other. */
interface Hold { who: Character; tick: number }
/** M-106: whom she has by the throat, where she stands for it, and the way she walks them: from where she was, over where they were, to the door.
 *  M-119: at the end of her evening she has everybody at once, each on their own screen; `her` of the one everybody else sees is `granny` itself. */
interface Grasp { who: Character; her: { x: number; z: number; yaw: number }; way: Point[]; far: number; gap: number; from: number }

export class Adverts implements Puzzle {
  private readonly random: () => number;
  tv: 'show' | 'warn' | 'adverts' | 'off' = 'show';
  private since: number;
  /** When the warning or the adverts end. Her show has no end of its own (M-119). */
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
  /** M-106: ticks she has been after them, without the holds. */
  private chased = 0;
  /** The tick the door shut. */
  private slammed = 0;
  /** Somebody asked for her: she comes with the dark, moved or not. `who`: this one first. */
  private called?: { who?: Character };
  private prey?: Character;
  private hunted = false;
  private grasps: Grasp[] = [];
  /** M-119: this hold is the end of her evening. */
  private last = false;
  // ── M-119 ──
  /** Somebody has been in her living room: from then on the aerial, the laughs and the string count. */
  private begun = false;
  private angle: number;
  /** Where the picture is whole. */
  private best: number;
  private signal = 1;
  private weak = 0;
  /** M-208: the station was found once; since when the picture has been whole. */
  private found = false;
  private whole?: number;
  /** M-208: the station is wandering off under somebody's hand, until it is lost. */
  private roams = false;
  /** Until this tick the clear place stays where it is. */
  private still = 0;
  /** M-195: it is about to leave: every screen has the set tremble. */
  private loose = false;
  /** Which way it goes. */
  private way = 0;
  private holder?: Hold;
  private laugh?: { since: number; n: number };
  private laughAt = 0;
  /** This laugh has given its step. */
  private given = false;
  /** `at`: how far down their finger is, 0 to 1 (undefined: they only hold it, which is all the way). */
  private tug?: Hold & { n: number; quiet: number; at?: number; spent?: boolean };
  private pulled = 0;
  private key?: number;
  private strikes = 0;
  private glance?: { since: number; look: number };
  /** She was woken: it counts as a mistake. */
  private blamed = false;
  /** The cabinet is open; how long somebody has been in her room since. */
  private over = false;
  private waited = 0;
  private ended = false;
  /** Xer, 2026-12-25: everybody in the room is caught for certain. The door stays shut until she throws them out. */
  private sealed = false;
  private seen = 0;
  private flights = new Map<Character, { from: Point; to: Point; yaw: number }>();

  constructor(now: number, random: () => number = Math.random) {
    this.random = random;
    this.since = now;
    this.film = { at: now, from: Math.floor(random() * GRANNY_FILMS.show) };
    this.granny = { act: 'sit', since: now, ...GRANNY.stand, yaw: GRANNY.yaw, look: 0 };
    // M-208: the dial to one side, the station somewhere on the other.
    const side = random() < .5 ? -1 : 1, [least, most] = AERIAL.start;
    this.angle = side * Math.round((.3 + random() * .3) * 100) / 100;
    this.best = this.angle - side * (least + random() * (most - least));
    this.signal = this.clarity();
  }

  /** Nobody opens her door now (Sebi does). */
  get bolted() { return this.bolt !== undefined || this.sealed; }
  /** M-119: her last dark, the door shut: nobody hides from her any more. */
  get trapped() { return this.sealed; }
  /** M-119: from the moment the TV goes off by itself, too. */
  get up() { return this.granny.act !== 'sit' || this.tv === 'off'; }
  /** M-119: the key is in the cabinet's lock. */
  get unlocked() { return this.key !== undefined; }
  /** Nobody can work on it: she is somebody else, or it is over. */
  private get busy() { return this.tv !== 'show' || this.up || this.over || !!this.called; }

  /** M-208: `who` has the dial in this tick, turned to `dial` (-1 to 1; undefined: as it was). False: they cannot. */
  aerial(who: Character, dial: number | undefined, now: number) {
    const last = this.holder && now - this.holder.tick <= 1 ? this.holder : undefined;
    if (this.busy || last && last.who !== who) return false;
    if (dial !== undefined) this.angle = clamp(dial, -1, 1);
    this.holder = { who, tick: now };
    return true;
  }
  /** M-119: `who` pulls at the string in this tick. How much of this step is done, 0 to 1; undefined: they cannot. */
  pull(who: Character, now: number, at?: number) {
    const last = this.tug && now - this.tug.tick <= 1 ? this.tug : undefined;
    if (this.busy || this.unlocked || last && last.who !== who) return undefined;
    // M-210: a finger back at the top has let go, lifted or not.
    this.tug = last && !(last.spent && at !== undefined && at < KEY.slack / 2) ? last : { who, tick: now, n: 0, quiet: 0 };
    this.tug.at = at;
    this.tug.tick = now;
    return this.tug.spent ? 0 : Math.min(1, this.tug.n / KEY.pullTicks);
  }
  /** M-119: the cabinet is open: nothing can go wrong any more, but her evening is not over. */
  open() { this.over = true; this.waited = 0; }
  /** M-106: she has them, or they are not themselves again yet. */
  has(who?: Character | null) { return !!who && (this.grasps.some((h) => h.who === who) || !!this.granny.out?.some((o) => o.who === who)); }

  /** M-106: she attacks, whatever is on TV: `who` first, or whoever is nearest. In her show the lamp fails first (she changes in the dark, never
   *  before their eyes); then she gets up without waiting for anybody to move. False: not now (she is up already, holds the door, or Sebi is about). */
  attack(who?: Character) {
    if (this.up || this.bolted || this.hunted) return false;
    this.called = { ...(who ? { who } : {}) };
    return true;
  }

  /** M-106: their phone is gone. */
  letGo(who: Character) {
    const g = this.granny;
    this.grasps = this.grasps.filter((h) => h.who !== who);
    if (g.grip?.who === who) {
      // The others see another one now.
      const [next] = this.grasps;
      if (next) { Object.assign(g, { ...next.her, grip: { ...g.grip, who: next.who } }); next.her = g; } else delete g.grip;
    }
    this.flights.delete(who);
    g.out = g.out?.filter((o) => o.who !== who);
    if (!g.out?.length) delete g.out;
  }

  /** M-106: nobody walks through her and whom she holds: a step towards them stays where it was. */
  past(from: Point, to: Point, pair: readonly Point[]) {
    return pair.every((p) => apart(p, to) >= ROOM || apart(p, to) >= apart(p, from));
  }

  /** How clear her picture is, 0 to 1. */
  get picture() { return this.signal; }

  view(): PuzzleView {
    const { x, z, yaw, grip, out } = this.granny, fine = (n: number) => Math.round(n * 1000) / 1000;
    return { kind: 'adverts', tv: this.tv, since: this.since, film: { ...this.film }, breaks: this.breaks, takes: [...this.takes],
      granny: { ...this.granny, x: fine(x), z: fine(z), yaw: fine(yaw), ...(grip ? { grip: { ...grip } } : {}), ...(grip && this.last ? { each: this.grasps.map(({ who, her }) => ({ who, x: fine(her.x), z: fine(her.z), yaw: fine(her.yaw) })) } : {}), ...(out ? { out: out.map((o) => ({ ...o })) } : {}) }, ...(this.bolted ? { bolted: true } : {}),
      signal: Math.round(this.signal * 50) / 50, aerial: { angle: Math.round(this.angle * 100) / 100, ...(this.holder ? { by: this.holder.who } : {}), ...(this.loose && this.tv === 'show' && !this.over ? { loose: true as const } : {}) },
      ...(this.laugh ? { laugh: { ...this.laugh } } : {}), key: { pull: this.pulled, ...(this.key === undefined ? {} : { out: this.key }), ...(this.tug && this.key === undefined && this.tv === 'show' ? { tug: this.tug.spent ? 0 : Math.round(this.tug.n / KEY.pullTicks * 50) / 50, ...(this.tug.quiet && !this.tug.n ? { tight: true as const } : {}) } : {}) }, ...(this.glance ? { glance: { ...this.glance } } : {}) };
  }

  private act(act: GrannyView['act'], now: number, patience = 0) {
    Object.assign(this.granny, { act, since: now });
    this.patience = now + patience;
    this.path = [];
  }

  tick(now: number, players: readonly Step[], flat: Parlour): Slip[] {
    this.hunted = flat.hunted;
    // M-106: gone meanwhile (a phone that dropped, a ghost): nobody stays held.
    for (const who of [...this.grasps.map((h) => h.who), ...this.granny.out?.map((o) => o.who) ?? []]) if (!players.some((p) => p.character === who && !p.held)) this.letGo(who);
    this.thrown(now, flat);
    const inside = players.filter((p) => roomAt(p) === DOOR && !p.held && !this.has(p.character));
    // The bolt is a timer. Sebi may have opened the door meanwhile; and nobody is ever locked in.
    if (this.bolt !== undefined && (now >= this.bolt || !flat.closed.includes(DOOR) || inside.length)) {
      this.bolt = undefined;
      if (flat.closed.includes(DOOR)) flat.open();
    }
    // Only for as long as there is somebody for her: Sebi, or nobody left to catch (a phone that dropped), and it opens. And only in the
    // dark before she takes them and while she has them: whoever comes out of hiding meanwhile is not locked in with her.
    const { act } = this.granny, dark = act === 'lurk' || act === 'sit' && this.tv === 'off';
    if (this.sealed && act !== 'hold' && (!dark || flat.hunted || !this.nearest(inside))) this.unseal(flat);
    if (!this.begun && inside.length) { this.begun = true; this.laughAt = now + KEY.firstTicks; this.still = now + AERIAL.stillTicks; }
    if (flat.hunted) { this.called = undefined; this.blamed = false; }
    if (this.granny.act !== 'sit') this.move(now, inside, players, flat);
    else if (this.tv === 'off') { if (now - this.since >= EVENING.moveTicks) this.vanish(now, inside, flat); }
    else if (this.tv !== 'show') { if (now >= this.until) this.next(now, inside); }
    else {
      this.watch(now, inside, flat);
      if (this.called || this.weak >= (this.found ? AERIAL.deadTicks : AERIAL.firstTicks)) this.next(now, inside);
    }
    // Every tick: a blown fuse or Sebi may have touched it.
    flat.lamp(this.tv === 'show' || this.tv === 'warn');
    if (this.granny.act !== 'sit') return [];
    if (this.tv !== 'adverts') return [];
    // A real step: not the last centimetre of sliding along a wall.
    const woken = this.blamed, moved = !flat.hunted && now - this.since >= T.graceTicks && inside.some((p) => p.moved > .01) && !this.called;
    if (moved) this.called = {};
    if (!this.called) return [];
    this.prey = this.called.who;
    this.called = undefined;
    this.blamed = false;
    this.chased = 0;
    this.act('stand', now);
    flat.chair(false);
    return moved || woken ? [{ kind: 'adverts', x: GRANNY.x, z: GRANNY.z }] : [];
  }

  // ── M-119: the aerial and the string ───────────────────────────────────────────────────────────────────────────
  /** A tick of her show. */
  private watch(now: number, inside: readonly Step[], flat: Parlour) {
    if (this.holder && now - this.holder.tick > 1) { this.holder = undefined; this.way = 0; this.roams = false; this.still = now + (inside.length > 1 ? AERIAL.manyTicks : AERIAL.stillTicks); }
    if (this.tug && now - this.tug.tick > 1) this.tug = undefined;
    const quiet = !inside.length || flat.hunted || !!flat.voting;
    if (this.over) {
      this.signal += (1 - this.signal) * .1;
      // Her evening ends while somebody is there to see it.
      if (this.ended || quiet) return;
      // M-185: or as the first of them is about to walk out on it.
      if (++this.waited < EVENING.waitTicks && !inside.some((p) => p.moved > .01 && distanceTo(p, LEAF) < EVENING.leaves)) return;
      // Somebody she can catch, and the door shut behind them; until then she goes on watching.
      if (!this.nearest(inside) || !flat.trap()) return;
      this.ended = this.sealed = true;
      this.tv = 'off';
      this.since = now;
      this.breaks++;
      this.stopped = (this.film.from + (now - this.film.at) / HZ) % GRANNY_FILMS.show;
      this.holder = this.tug = this.laugh = this.glance = undefined;
      return;
    }
    // Nobody there, Sebi about, a vote over the picture: her evening stands still.
    if (quiet) { this.still++; this.laughAt++; return; }
    this.drift(now, inside.length > 1);
    if (now >= this.laughAt) {
      if (this.signal < KEY.picture) this.laughAt = now + .8 * HZ;
      else {
        this.laugh = { since: now, n: (this.laugh?.n ?? 0) + 1 };
        this.given = false;
        this.laughAt = now + KEY.laughTicks + this.between(KEY.gap);
      }
    }
    this.tugging(now, inside);
  }
  private unseal(flat: Parlour) {
    this.sealed = false;
    if (flat.closed.includes(DOOR)) flat.open();
  }
  private between([a, b]: readonly [number, number]) { return Math.round(a + this.random() * (b - a)); }

  /** M-208: how clear the picture is where the dial stands, 0 to 1. */
  private clarity() {
    const off = (Math.abs(this.angle - this.best) - AERIAL.clear) / (AERIAL.gone - AERIAL.clear);
    return (1 - clamp(off, 0, 1)) ** AERIAL.curve;
  }
  private drift(now: number, many: boolean) {
    const room = this.angle > .25 ? -1 : this.angle < -.25 ? 1 : this.random() < .5 ? -1 : 1;
    // (Away from where the dial stands, so that nothing gets better by itself; but through it where the scale ends too soon on that side for the picture to go.)
    const off = this.best - this.angle, away = Math.abs(off) > AERIAL.clear && .9 - Math.sign(off) * this.angle >= .65 ? Math.sign(off) : room;
    if (this.holder) {
      // Alone it stays where they found it; with somebody else in the room there is something to do for whoever is at it.
      if (!many || this.signal < KEY.picture) this.roams = false;
      else if (!this.roams && this.whole !== undefined && now - this.whole >= AERIAL.manyTicks) {
        this.roams = true;
        this.way = Math.abs(this.best) > .4 ? -Math.sign(this.best) : this.random() < .5 ? -1 : 1;
      }
      if (this.roams) this.best = clamp(this.best + this.way * AERIAL.wander / HZ, -.9, .9);
    } else if (now >= this.still) {
      this.way ||= away;
      if (Math.abs(this.best - this.angle) < AERIAL.far) this.best = clamp(this.best + this.way * AERIAL.drift / HZ, -.9, .9);
    }
    this.signal += (this.clarity() - this.signal) * .25;
    if (this.signal >= WHOLE) { this.found = true; this.whole ??= now; } else this.whole = undefined;
    if (this.signal >= AERIAL.dead) this.weak = 0; else if (!this.holder) this.weak++;
    this.loose = !this.holder && now >= this.still - AERIAL.looseTicks && this.signal >= KEY.picture;
  }

  private tugging(now: number, inside: readonly Step[]) {
    const tug = this.tug, laugh = this.laugh;
    if (!tug || tug.spent) return;
    if (laugh && now - laugh.since < KEY.laughTicks + KEY.lateTicks) {
      // One step a laugh; they have to let go for the next.
      if (this.given) { tug.spent = true; return; }
      // M-210: it comes with the finger, down and up again, as fast as that is.
      tug.n = tug.at === undefined ? tug.n + 1 : clamp(tug.at / KEY.full, 0, 1) * KEY.pullTicks;
      if (tug.n < KEY.pullTicks) return;
      this.given = tug.spent = true;
      if (++this.pulled >= KEY.need) this.key = now;
      return;
    }
    // M-210: what they began while she laughed is no mistake, only over: back to the top for the next.
    if (tug.at !== undefined && tug.n > 0) { tug.spent = true; return; }
    // (A finger that only waits on it does nothing.)
    if (tug.at !== undefined && tug.at < KEY.slack) { tug.quiet = 0; return; }
    // A whole pull wakes her however quick it was.
    tug.quiet += tug.at !== undefined && tug.at >= KEY.full ? 3 : 1;
    if (tug.quiet < KEY.quietTicks) return;
    tug.spent = true;
    if (++this.strikes > 1) { this.called = { who: tug.who }; this.blamed = true; return; }
    const at = inside.find((p) => p.character === tug.who) ?? GRANNY.string.arm;
    this.glance = { since: now, look: this.towards(at) };
  }

  /** The TV has gone off by itself. In the dark she leaves her chair, for a place nobody looks at. */
  private vanish(now: number, inside: readonly Step[], flat: Parlour) {
    let best: Point | undefined, least = Infinity;
    const closed = [...flat.closed];
    for (let x = 7.4; x <= 12; x += .15) for (let z = .4; z <= 4.1; z += .15) {
      const at = { x, z };
      if (roomAt(at) !== DOOR || blocked(at, closed) || apart(at, GRANNY) < .8) continue;
      // In view is worst, then too near, then too far.
      const view = Math.max(0, ...inside.map((p) => EVENING.away - this.aside(p, at))), near = Math.max(0, ...inside.map((p) => EVENING.near - apart(p, at)));
      const cost = view * 20 + near * 40 + Math.min(...inside.map((p) => apart(p, at)), 9);
      if (cost < least) { least = cost; best = at; }
    }
    this.seen = this.chased = 0;
    this.prey = undefined;
    this.act('lurk', now);
    flat.chair(false);
    const to = best ?? GRANNY.stand, them = this.nearest(inside) ?? GRANNY.post;
    Object.assign(this.granny, { x: to.x, z: to.z, yaw: Math.atan2(them.x - to.x, them.z - to.z), look: 0 });
  }
  /** How far off the middle of `p`'s picture `at` is, radians. */
  private aside(p: Step, at: Point) { return Math.abs(turn(p.yaw, Math.atan2(p.x - at.x, p.z - at.z))); }

  /** How far to her left her head turns for `at`. To her left only: somebody on her right is behind the longest turn she can make, or nearly in front of her. */
  private towards(at: Point) {
    const left = turn(GRANNY.yaw, Math.atan2(at.x - GRANNY.x, at.z - GRANNY.z));
    return Math.round((left >= 0 ? Math.min(RIGHT, left) : left < -Math.PI / 2 ? RIGHT : 0) * 100) / 100;
  }

  /** The TV's next programme. */
  private next(now: number, inside: readonly Step[]) {
    this.since = now;
    if (this.tv === 'show') {
      this.tv = 'warn';
      this.until = now + T.warnTicks;
      this.holder = this.tug = this.laugh = this.glance = undefined;
      // The show goes on from here after the break.
      this.stopped = (this.film.from + (now - this.film.at) / HZ) % GRANNY_FILMS.show;
      this.film = { at: now, from: GRANNY_FILMS.ads[this.breaks++ % GRANNY_FILMS.ads.length] };
      this.takes = this.takes.map((last, i) => (last + 1 + Math.floor(this.random() * ([2, 3, 3][i] - 1))) % [2, 3, 3][i]) as [number, number, number];
    } else if (this.tv === 'warn') {
      this.tv = 'adverts';
      this.until = now + T.advertTicks;
      // Her head turns to the nearest one in the room, or to the door.
      this.granny.look = this.towards(this.nearest(inside) ?? GRANNY.post);
    } else this.show(now);
  }
  private show(now: number) {
    this.tv = 'show';
    this.since = now;
    this.until = Infinity;
    // A poor picture, and time to get to the dial.
    this.weak = this.way = 0;
    this.whole = undefined;
    this.best = this.angle + (this.angle > .25 ? -1 : this.angle < -.25 ? 1 : this.random() < .5 ? -1 : 1) * (this.over ? 0 : AERIAL.off);
    this.signal = this.over ? 1 : this.clarity();
    this.still = now + AERIAL.stillTicks;
    this.laughAt = now + 2 * HZ;
    this.film = { at: now, from: Math.round(this.stopped * 100) / 100 };
  }

  private nearest(of: readonly Step[]) {
    const seen = of.filter((p) => !p.hidden).sort((a, b) => apart(a, this.granny) - apart(b, this.granny));
    return seen.find((p) => p.character === this.prey) ?? seen[0];
  }

  private move(now: number, inside: readonly Step[], players: readonly Step[], flat: Parlour) {
    const g = this.granny, into = now - g.since, spots = GRANNY.door;
    // M-119: in the dark, until somebody has her in the light of their torch, or long enough.
    if (g.act === 'lurk') {
      if (flat.hunted) { this.act('back', now, T.backTicks); return; }
      const at = this.nearest(inside);
      if (at) this.face(Math.atan2(at.x - g.x, at.z - g.z), .06);
      if (inside.some((p) => !p.hidden && (this.aside(p, g) < EVENING.cone || p.moved > .01))) this.seen++;
      const [least, most] = EVENING.lurk;
      if (into < most && (into < least || this.seen < EVENING.seenTicks)) return;
      // The torches fail, and she has them: everybody at once (Xer, 2026-12-25).
      const all = inside.filter((p) => !p.hidden);
      if (all.length) this.grab(all, now, flat, true); else { this.act('chase', now); this.emptied = false; }
      return;
    }
    if (g.act === 'stand') {
      const at = this.nearest(inside) ?? GRANNY.post;
      // She turns once she is off the chair.
      if (into > T.standTicks / 2) this.face(Math.atan2(at.x - g.x, at.z - g.z), .3);
      if (into >= T.standTicks) { this.act('chase', now); this.emptied = false; }
      return;
    }
    if (g.act === 'chase') {
      const prey = this.nearest(inside);
      if (prey && this.chased < T.chaseTicks) {
        this.chased++;
        this.emptied = false;
        this.run(prey, now, flat);
        const d = apart(g, prey);
        if (d > T.catch || d > .5 && !this.clear(g, prey, flat.closed)) return;
        // Not while Sebi is about: she has no time for it.
        if (flat.hunted) this.dark(prey.character, now);
        else this.grab([prey], now, flat);
        return;
      }
      // Round and round the table: she has had enough, everybody is out.
      if (prey) this.clearOut(inside, now, flat);
      if (!this.emptied) { this.emptied = true; this.patience = now + T.doorTicks; }
      if (this.run(spots.clear, now, flat)) { const left = this.patience - now; this.act('slam', now, left); this.shut = false; }
      else if (now >= this.patience) this.act('back', now, T.backTicks);
      return;
    }
    if (g.act === 'hold') { this.hold(now, players, flat); return; }
    if (g.act === 'throw') {
      this.glide(spots.push, T.throwTicks - into);
      this.face(0, .3);
      if (into < T.throwTicks) return;
      this.emptied = false;
      if (this.nearest(inside)) this.act('chase', now);
      else { this.act('slam', now, T.doorTicks); this.shut = false; }
      return;
    }
    if (g.act === 'slam') {
      this.face(GRANNY.post.yaw, .5);
      if (!this.shut) {
        // Out of the way of the leaf: it opens into the room.
        this.glide(spots.clear, T.slamAt - 2 - into);
        // Somebody is (back) inside.
        if (this.nearest(inside) && this.chased < T.chaseTicks) { this.act('chase', now); return; }
        if (into >= T.slamAt) {
          const hides = flat.hunted && inside.some((p) => p.hidden);
          if (!hides) this.clearOut(inside, now, flat);
          if (!inside.length && !g.out?.some((o) => o.dark && now - o.since < T.dark[0]) && flat.slam()) { this.shut = true; this.slammed = now; this.bolt = now + T.boltTicks; }
        }
      } else if (now >= this.slammed + 3) this.glide(spots.glass, this.slammed + 9 - now);
      if (this.shut ? now - this.slammed >= T.slamTicks - T.slamAt : now >= this.patience) this.act('back', now, T.backTicks);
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
    this.strikes = 0;
    flat.chair(true);
    this.show(now);
  }

  // ── M-106: by the throat ───────────────────────────────────────────────────────────────────────────────────────
  /** `last`: M-119, the end of her evening: in the dark she stands before each of them. One of them, by chance, is the one everybody else sees. */
  private grab(prey: readonly Step[], now: number, flat: Parlour, last = false) {
    const g = this.granny, to = GRANNY.door.throw, closed = flat.closed.filter((id) => id !== DOOR), [least, most] = T.hold;
    this.act('hold', now);
    this.prey = undefined;
    this.last = last;
    this.grasps = prey.map((p) => {
      const at = { x: p.x, z: p.z }, way: Point[] = [at], her = last ? this.before(p, closed) : g;
      // In the doorway already: from there.
      if (!(at.z > to.z - .1 && Math.abs(at.x - to.x) < .22)) {
        const rest = [...route(at, to), to];
        while (rest.length) {
          while (rest.length > 1 && this.clear(way.at(-1)!, rest[1], closed)) rest.shift();
          way.push(rest.shift()!);
        }
      }
      let far = 0;
      for (let i = 1; i < way.length; i++) far += apart(way[i - 1], way[i]);
      return { who: p.character, her, way, far, gap: Math.max(.3, apart(her, at)), from: p.yaw };
    });
    const shown = this.grasps[Math.floor(this.random() * prey.length) % prey.length];
    if (last) { Object.assign(g, shown.her); shown.her = g; }
    // All of them fly in the same tick.
    g.grip = { who: shown.who, out: now + Math.round(Math.min(most, Math.max(least, ...this.grasps.map((h) => (.8 + h.far / T.drag) * HZ)))) };
    this.hold(now, [], flat);
  }
  /** Where she stands in the dark before `p`: where they look, or as near to that as there is floor. */
  private before(p: Step, closed: readonly string[]) {
    for (const gap of [.8, .65, .5, .4]) for (let i = 0; i < 16; i++) {
      const a = p.yaw + Math.PI + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI / 8, at = { x: p.x + Math.sin(a) * gap, z: p.z + Math.cos(a) * gap };
      if (roomAt(at) === DOOR && this.clear(p, at, closed)) return { ...at, yaw: a + Math.PI };
    }
    return { x: p.x - Math.sin(p.yaw) * .35, z: p.z - Math.cos(p.yaw) * .35, yaw: p.yaw };
  }

  /** `far` metres along her way with them. */
  private along(way: readonly Point[], far: number): Point {
    for (let i = 1; i < way.length; i++) {
      const d = apart(way[i - 1], way[i]);
      if (far <= d && d) return { x: mix(way[i - 1].x, way[i].x, Math.max(0, far) / d), z: mix(way[i - 1].z, way[i].z, Math.max(0, far) / d) };
      far -= d;
    }
    return { ...way.at(-1)! };
  }

  private hold(now: number, players: readonly Step[], flat: Parlour) {
    const g = this.granny, { grip } = g;
    // Their phone is gone, or Sebi comes: she lets go, on free floor.
    if (!grip || flat.hunted) {
      for (const { who } of [...this.grasps]) this.letGo(who);
      this.act('back', now, T.backTicks);
      return;
    }
    const all = grip.out - g.since, into = now - g.since, k = Math.min(1, into / (all - 3)), closed = flat.closed.filter((id) => id !== DOOR);
    for (const h of this.grasps) {
      const { her } = h, far = h.far * (.75 * smooth(0, 1, k) + .25 * k), at = this.along(h.way, far);
      // She turns round them until they have their back to where they go.
      const a = this.along(h.way, far - .3), b = this.along(h.way, far + .3), long = apart(a, b) > .05;
      const want = long ? Math.atan2(b.x - a.x, b.z - a.z) : 0;
      const was = Math.atan2(at.x - her.x, at.z - her.z), yaw = was + clamp(turn(was, want), -.14, .14);
      let gap = mix(h.gap, .47, smooth(0, 1.3 * HZ, into));
      const spot = () => ({ x: at.x - Math.sin(yaw) * gap, z: at.z - Math.cos(yaw) * gap });
      while (gap > .34 && blocked(spot(), closed)) gap -= .04;
      const next = spot(), d = apart(her, next), most = T.speed / HZ;
      // (Not in the tick she takes them in: she has run in it.)
      if (into && !blocked(next, closed)) { const step = d > most ? most / d : 1; her.x += (next.x - her.x) * step; her.z += (next.z - her.z) * step; }
      her.yaw += clamp(turn(her.yaw, Math.atan2(at.x - her.x, at.z - her.z)), -.4, .4);
      h.from += clamp(turn(h.from, her.yaw), -.4, .4);
      flat.place(h.who, { ...at, yaw: h.from });
      // Whoever is in their way steps aside, no faster than they walk.
      for (const p of players) {
        if (p.hidden || p.held || this.has(p.character) || roomAt(p) !== DOOR) continue;
        for (const m of [at, her]) {
          const near = apart(p, m);
          if (near < ROOM) { const step = Math.min(.08, ROOM - near) / (near || 1); flat.push(p.character, (p.x - m.x) * step, (p.z - m.z) * step); break; }
        }
      }
    }
    // Through an open door.
    if (grip.out - now <= 8) this.unseal(flat);
    if (now < grip.out) return;
    // The one everybody sees last: she still looks after them.
    const landed: Point[] = [], flying = [...this.grasps].sort((a, b) => Number(a.who === grip.who) - Number(b.who === grip.who));
    for (const h of flying) {
      const to = flat.landing(h.who, landed);
      landed.push(to);
      this.flights.set(h.who, { from: h.way.at(-1)!, to, yaw: h.from });
    }
    g.out = [...g.out ?? [], ...flying.map(({ who }) => ({ who, since: now, ...(this.last ? { aside: who !== grip.who } : {}) }))];
    delete g.grip;
    this.grasps = [];
    this.act('throw', now);
  }

  /** Whom the dark has moved already: a chase elsewhere stops this for a while, so the very tick may be missed (M-128). */
  private readonly moved = new WeakSet<object>();
  /** Everybody she has put out, every tick: through the air and on the floor, or moved in the dark; then they are themselves again. */
  private thrown(now: number, flat: Parlour) {
    const g = this.granny;
    if (!g.out) return;
    for (const it of g.out) {
      const { who, since, dark } = it, into = now - since, flight = this.flights.get(who);
      if (dark) { if (into >= T.dark[0] && !this.moved.has(it)) { this.moved.add(it); flat.out(who); } continue; }
      if (!flight) continue;
      const k = 1 - (1 - Math.min(1, into / T.flyTicks)) ** 1.6;
      // They look back at the door.
      flight.yaw += Math.max(-.2, Math.min(.2, turn(flight.yaw, Math.atan2(flight.to.x - GRANNY.door.glass.x, flight.to.z - GRANNY.door.glass.z))));
      flat.place(who, { x: mix(flight.from.x, flight.to.x, k), z: mix(flight.from.z, flight.to.z, k), yaw: flight.yaw });
    }
    for (const { who, since, dark } of [...g.out]) if (now - since >= (dark ? T.dark[1] : T.upTicks)) this.letGo(who);
  }

  /** Out behind a black picture: nobody is ever moved while they see. */
  private dark(who: Character, now: number) {
    if (!this.has(who)) this.granny.out = [...this.granny.out ?? [], { who, since: now, dark: true }];
  }
  private clearOut(inside: readonly Step[], now: number, flat: Parlour) {
    for (const p of inside) if (!(p.hidden && flat.hunted)) this.dark(p.character, now);
  }

  /** There in `left` ticks. */
  private glide(to: Point, left: number) {
    const g = this.granny, d = apart(g, to), k = Math.min(1, 1 / Math.max(1, left), d ? T.speed / HZ / d : 1);
    g.x += (to.x - g.x) * k;
    g.z += (to.z - g.z) * k;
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
