// M-042: the puzzle of one floor of the climb. Every screen gets the same `view` (M-051: no secrets). The Room feeds it the
// players' steps (tick) and makes the noise for each mistake (Slip).
import { ITEMS, PUZZLE, RAINBOW, RATS, ROACHES } from '../shared/constants.ts';
import { FRONT_OPEN, onStairs, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { DIGIT_SPOTS, lights } from '../shared/level/digits.ts';
import { blocked } from '../shared/level/motion.ts';
import { COLOURS } from '../shared/rainbow.ts';
import { DIGIT_ROOMS, type Floor } from '../shared/level/stairs.ts';
import type { Character } from '../shared/constants.ts';
import type { MistakeView, PuzzleView } from '../shared/protocol.ts';
import { Adverts, type Parlour } from './granny.ts';

export type Slip = Pick<MistakeView, 'kind' | 'x' | 'z'>;
/** A living, connected player this tick; `moved`: metres they walked by themselves; `held`: Sebi has them. */
export interface Step extends Point { character: Character; yaw: number; moved: number; hidden?: boolean; held?: boolean }

export interface Puzzle {
  /** One tick: the mistakes made in it. `flat`: what Bunica can do to it. */
  tick(now: number, players: readonly Step[], flat: Parlour): Slip[];
  view(): PuzzleView;
  /** A ghost's help for the living, once per ghost and floor. False when there is nothing it would do now. */
  help?(now: number): boolean;
}
/** The puzzle of floor `id`, from tick `now` on. */
export function puzzleOf(id: Floor['id'], now: number, random: () => number = Math.random): Puzzle {
  return id === 'unicorn' ? new Rainbow(now, random) : id === 'bunica' ? new Adverts(now, random) : new Lock(random);
}

/** Floor 1: the hall's squares, five colours, each on two of them at least. They light up, go grey, and the unicorn calls one:
 *  a round counts when all the living stand on it. It always ends: after RAINBOW.most rounds the door opens anyway. */
export class Rainbow implements Puzzle {
  private readonly random: () => number;
  readonly squares: Point[];
  private readonly flatSquares: readonly number[];
  colours: number[] = [];
  phase: 'idle' | 'show' | 'grey' | 'call' | 'check' = 'idle';
  call = 0;
  open = false;
  private since: number;
  private entered?: number;
  private wrong: Character[] = [];
  /** Not before this tick: they come out of hiding first (M-053). */
  private rest = 0;
  private counted = false;
  private glimpse = 0;
  private now: number;
  good = 0;
  rounds = 0;

  constructor(now: number, random: () => number = Math.random) {
    this.random = random;
    this.since = this.now = now;
    this.squares = hallSquares();
    this.flatSquares = this.squares.flatMap(({ x, z }) => [Math.round(x * 100), Math.round(z * 100)]);
  }

  /** The square somebody stands on (its number), or -1. */
  on(at: Point): number {
    let best = -1, near: number = RAINBOW.reach;
    this.squares.forEach((s, i) => {
      const d = Math.max(Math.abs(s.x - at.x), Math.abs(s.z - at.z));
      if (d <= near) { best = i; near = d; }
    });
    return roomAt(at) === 'hall' ? best : -1;
  }

  private to(phase: Rainbow['phase'], now: number) { this.phase = phase; this.since = now; }

  tick(now: number, players: readonly Step[], flat: Parlour): Slip[] {
    this.now = now;
    if (this.open) return [];
    const into = now - this.since;
    // M-053: Sebi is on the stairs: the round in play is off, nobody's mistake, until he has left. One that is over counts.
    if (flat.hunted) this.rest = now + RAINBOW.backTicks;
    if (flat.hunted && this.phase !== 'idle') {
      if (this.phase === 'check') this.open = this.done;
      this.wrong = [];
      this.to('idle', now);
      return [];
    }
    if (this.phase === 'idle') {
      if (this.entered === undefined) {
        if (players.some((p) => !onStairs(p))) this.entered = now;
        return [];
      }
      const all = players.length > 0 && players.every((p) => roomAt(p) === 'hall' || p.hidden || p.held);
      const ready = this.rounds ? into >= RAINBOW.restTicks : now >= this.entered + PUZZLE.helloTicks && (all || now >= this.entered + RAINBOW.startTicks);
      // Not while he is about, nor under a vote's card: it goes on after that.
      if (!ready || now < this.rest || flat.voting) return [];
      this.colours = this.deal();
      this.wrong = [];
      this.to('show', now);
    } else if (this.phase === 'show' && into >= RAINBOW.showTicks) this.to('grey', now);
    else if (this.phase === 'grey' && into >= RAINBOW.greyTicks) {
      const others = COLOURS.map((_, i) => i).filter((i) => !this.rounds || i !== this.call);
      this.call = others[Math.floor(this.random() * others.length)];
      this.to('call', now);
    } else if (this.phase === 'call' && into >= RAINBOW.runTicks) {
      // Whoever hides, or whom Sebi has, is not judged.
      const judged = players.filter((p) => !p.hidden && !p.held), off = judged.filter((p) => this.colours[this.on(p)] !== this.call);
      this.wrong = off.map((p) => p.character);
      this.counted = judged.length > 0 && !off.length;
      this.rounds++;
      if (this.counted) this.good++;
      this.to('check', now);
      if (off.length) return [{ kind: 'rainbow', x: off[0].x, z: off[0].z }];
    } else if (this.phase === 'check' && into >= RAINBOW.checkTicks) {
      this.open = this.done;
      this.to('idle', now);
    }
    return [];
  }
  private get done() { return this.good >= RAINBOW.need || this.rounds >= RAINBOW.most; }

  private deal() {
    const list = this.squares.map((_, i) => i < COLOURS.length * 2 ? i % COLOURS.length : Math.floor(this.random() * COLOURS.length));
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }

  /** A ghost's help: the colours once more, while the living run. */
  help(now: number) {
    if (this.phase !== 'call' || now < this.glimpse) return false;
    this.glimpse = now + RAINBOW.glimpseTicks;
    return true;
  }

  view(): PuzzleView {
    const lit = this.phase === 'show' || this.phase === 'check' || this.phase === 'call' && this.now < this.glimpse;
    return { kind: 'rainbow', phase: this.phase, since: this.since, squares: this.flatSquares, ...(lit ? { colours: [...this.colours] } : {}),
      ...(this.phase === 'call' || this.phase === 'check' ? { call: this.call } : {}), ...(this.phase === 'check' && this.wrong.length ? { wrong: [...this.wrong] } : {}),
      ...(this.phase === 'check' && this.counted ? { counted: true } : {}), ...(this.open ? { open: true } : {}) };
  }
}

/** Where the hall's squares may lie (their middles): the nook, the cross hall, both corridors. */
const SQUARES: readonly Point[] = [{ x: 5.4, z: 4.3 }, { x: 5.9, z: 5.2 }, { x: 5.9, z: 6.1 }, { x: 6.8, z: 6.05 }, { x: 7.85, z: 6.1 }, { x: 7.9, z: 5.2 },
  ...[7, 7.9, 8.8, 9.7].flatMap((z) => [{ x: 5.9, z }, { x: 7.85, z }])];
/** Those a player can stand on. Not kept: the furniture may move between two climbs (M-025). */
function hallSquares() {
  return SQUARES.filter((s) => {
    let free = 0;
    for (let x = -.4; x <= .41; x += .1) for (let z = -.4; z <= .41; z += .1) {
      const at = { x: s.x + x, z: s.z + z };
      if (roomAt(at) === 'hall' && !blocked(at, [FRONT_OPEN, 'bath'])) free++;
    }
    return free >= 8;
  });
}

/** Floor 3: the key is behind a padlock. Its three digits are on the walls of three rooms. */
export class Lock implements Puzzle {
  readonly digits: { room: RoomId; /** Which of the room's places (DIGIT_SPOTS). */ spot: number; place: number; digit: number; /** How far the cockroaches are off it, 0 to 1. */ gone: number; bare: boolean }[];
  open = false;
  /** A ghost's help: this digit stays bare until tick `until`. */
  private freed?: { place: number; until: number };
  /** M-054: sprayed: this wall stays free of them until then. */
  private sprayed?: { place: number; until: number };
  private readonly random: () => number;
  private wait = 0;
  /** After a wrong code every torch is out until then: no light, no fleeing. */
  private dark = 0;

  constructor(random: () => number = Math.random) {
    this.random = random;
    const free: (typeof DIGIT_ROOMS[number])[] = [...DIGIT_ROOMS];
    this.digits = [1, 2, 3].map((place) => {
      const digit = Math.floor(random() * 10), [room] = free.splice(Math.floor(random() * free.length), 1);
      return { place, digit, room, spot: Math.floor(random() * DIGIT_SPOTS[room].length), gone: 0, bare: false };
    });
  }
  get code() { return this.digits.map((d) => d.digit).join(''); }

  tick(now: number, players: readonly Step[]): Slip[] {
    if (this.open) return [];
    for (const d of this.digits) {
      const on = now < this.dark ? 0 : Math.min(2, players.filter((p) => !p.hidden && !p.held && lights(p, d)).length);
      const freed = [this.freed, this.sprayed].some((f) => f?.place === d.place && now < f.until);
      d.gone = freed ? 1 : Math.max(0, Math.min(1, d.gone + (on ? on / ROACHES.clearTicks : -1 / ROACHES.backTicks)));
      d.bare = d.gone > 1 - 1e-6 || d.bare && d.gone > ROACHES.cover;
    }
    return [];
  }

  /** The cockroaches leave one digit alone for a while. */
  help(now: number) {
    const covered = this.digits.filter((d) => !d.bare);
    if (this.open || !covered.length) return false;
    this.freed = { place: covered[Math.floor(this.random() * covered.length)].place, until: now + ROACHES.helpTicks };
    return true;
  }

  /** M-054: the spray on the wall of `room`. False when there is nothing on it to spray. */
  spray(room: RoomId, now: number) {
    const digit = this.digits.find((d) => d.room === room);
    if (this.open || !digit) return false;
    this.sprayed = { place: digit.place, until: now + ITEMS.bareTicks };
    return true;
  }

  /** Three digits typed at the lock: right, wrong, or not taken (open already, or still resting). */
  enter(digits: string, now: number): 'open' | 'wrong' | undefined {
    if (this.open || now < this.wait) return undefined;
    if (digits === this.code) { this.open = true; return 'open'; }
    this.wait = now + PUZZLE.lockTicks;
    this.dark = now + RATS.darkTicks;
    return 'wrong';
  }

  view(): PuzzleView {
    return { kind: 'lock', open: this.open, ...(this.wait ? { wait: this.wait } : {}), digits: this.open ? [] : this.digits
      // Sorted by room: their order must not tell the place in the code.
      .map(({ room, spot, gone, bare, place, digit }) => ({ room, spot, gone: Math.round(gone * 50) / 50, ...(bare ? { place, digit } : {}) })).sort((a, b) => a.room < b.room ? -1 : 1) };
  }
}
