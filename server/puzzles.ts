// M-042: the puzzle of one floor of the climb. Everybody sees the floor, only some phones know what matters: `view` goes
// to every screen, `secret` to one phone. The Room says who is there (deal), feeds it their steps (tick) and makes the
// noise for each mistake (Slip).
import { HZ, PUZZLE } from '../shared/constants.ts';
import { doors, FRONT_OPEN, frontDoor, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { blocked, clearFloor, distanceTo } from '../shared/level/motion.ts';
import { DIGIT_ROOMS, GRANNY, type Floor } from '../shared/level/stairs.ts';
import type { Character } from '../shared/constants.ts';
import type { MistakeView, PuzzleView, SecretView } from '../shared/protocol.ts';
import { route } from './navigation.ts';

export type Slip = Pick<MistakeView, 'kind' | 'x' | 'z'>;
/** A living, connected player this tick; `moved`: metres they walked by themselves. */
export interface Step extends Point { character: Character; moved: number }

/** The hall's two ends of the walk the toys lie on: just inside the front door, and in front of the bathroom's. */
export const TOY_WALK = { from: { x: 7.95, z: 10.05 }, to: { x: 5.85, z: 4.05 } } as const;
const GRID = .05, LEFT = 5.2, TOP = 3.9, COLS = 66, ROWS = 128;
const spot = (i: number): Point => ({ x: LEFT + i % COLS * GRID, z: TOP + Math.floor(i / COLS) * GRID });
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** The hall's floor a player can stand on. Not kept: the furniture may move between two climbs (M-025). */
function hallFloor() {
  const free = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < free.length; i++) { const at = spot(i); free[i] = Number(roomAt(at) === 'hall' && !blocked(at, [FRONT_OPEN])); }
  return free;
}

/** The shortest walk through the hall that stays `clear` metres from every one of `avoid`; empty when there is none. */
export function quietPath(avoid: readonly Point[], clear: number = PUZZLE.quiet, from: Point = TOY_WALK.from, to: Point = TOY_WALK.to, free = hallFloor()): Point[] {
  const open = free.slice();
  const r = Math.ceil(clear / GRID);
  for (const at of avoid) {
    const x0 = Math.round((at.x - LEFT) / GRID), z0 = Math.round((at.z - TOP) / GRID);
    for (let z = Math.max(0, z0 - r); z <= Math.min(ROWS - 1, z0 + r); z++) for (let x = Math.max(0, x0 - r); x <= Math.min(COLS - 1, x0 + r); x++) {
      const dx = LEFT + x * GRID - at.x, dz = TOP + z * GRID - at.z;
      if (dx * dx + dz * dz < clear * clear) open[z * COLS + x] = 0;
    }
  }
  const nearest = (at: Point) => {
    let best = -1, distance = .5;
    const x0 = Math.round((at.x - LEFT) / GRID), z0 = Math.round((at.z - TOP) / GRID);
    for (let z = Math.max(0, z0 - 10); z <= Math.min(ROWS - 1, z0 + 10); z++) for (let x = Math.max(0, x0 - 10); x <= Math.min(COLS - 1, x0 + 10); x++) {
      const i = z * COLS + x, d = open[i] ? apart(spot(i), at) : Infinity;
      if (d < distance) { best = i; distance = d; }
    }
    return best;
  };
  const start = nearest(from), end = nearest(to);
  if (start < 0 || end < 0) return [];
  const parent = new Int32Array(open.length).fill(-1), queue = [start];
  parent[start] = start;
  for (let i = 0; i < queue.length && parent[end] < 0; i++) {
    const at = queue[i], x = at % COLS;
    for (const next of [x ? at - 1 : -1, x < COLS - 1 ? at + 1 : -1, at - COLS, at + COLS]) {
      if (next < 0 || next >= open.length || !open[next] || parent[next] >= 0) continue;
      parent[next] = at;
      queue.push(next);
    }
  }
  if (parent[end] < 0) return [];
  const path = [spot(end)];
  for (let at = end; at !== start; at = parent[at]) path.push(spot(parent[at]));
  return path.reverse();
}

/** A new floor of toys: all alike, half of them squeak. There is always a quiet path (0.8 m wide, both ways), and as a
 *  rule none past all the toys: somebody has to say which ones may be stepped on. */
export function layToys(random: () => number = Math.random): { toys: Point[]; squeaky: number[] } {
  const free = hallFloor(), walk = route(TOY_WALK.from, TOY_WALK.to);
  const leaves = [frontDoor, ...doors.map((d) => d.box)];
  // Room for a toy: off the walls and the doorways, along the walk.
  const places: Point[] = [];
  for (let i = 0; i < free.length; i++) {
    const at = spot(i);
    if (roomAt(at) === 'hall' && clearFloor(at, .11) && leaves.every((box) => distanceTo(at, box) > .32) && walk.some((p) => apart(p, at) < 1.1)) places.push(at);
  }
  const shuffled = () => {
    const list = [...places];
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
  let best: { toys: Point[]; squeaky: number[] } | undefined;
  for (let turn = 0; turn < 12; turn++) {
    const loud: Point[] = [], soft: Point[] = [];
    const fits = (at: Point) => [...loud, ...soft].every((o) => apart(o, at) >= PUZZLE.gap);
    let tries = 0;
    for (const at of shuffled()) {
      if (loud.length === PUZZLE.squeaky || tries >= 60) break;
      if (!fits(at)) continue;
      tries++;
      if (quietPath([...loud, at], PUZZLE.quiet, TOY_WALK.from, TOY_WALK.to, free).length) loud.push(at);
    }
    const want = PUZZLE.toys - PUZZLE.squeaky;
    let past = quietPath([...loud, ...soft], PUZZLE.step, TOY_WALK.from, TOY_WALK.to, free);
    while (past.length && soft.length < want) {
      const on = past.filter((at) => fits(at) && clearFloor(at, .11) && leaves.every((box) => distanceTo(at, box) > .32));
      if (!on.length) break;
      soft.push(on[Math.floor(random() * on.length)]);
      past = quietPath([...loud, ...soft], PUZZLE.step, TOY_WALK.from, TOY_WALK.to, free);
    }
    for (const at of shuffled()) if (soft.length < want && fits(at)) soft.push(at);
    // Mixed, so that a toy's number says nothing.
    const all = [...loud.map((at) => ({ at, loud: true })), ...soft.map((at) => ({ at, loud: false }))];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const laid = { toys: all.map((t) => t.at), squeaky: all.flatMap((t, i) => t.loud ? [i] : []) };
    if (!best || laid.toys.length > best.toys.length) best = laid;
    if (loud.length === PUZZLE.squeaky && soft.length === want && !past.length) return laid;
  }
  return best!;
}

export interface Puzzle {
  /** `living`: the living, connected players. Whoever knew something and is gone hands it on. */
  deal(living: readonly Character[]): void;
  /** One tick: the mistakes made in it. */
  tick(now: number, players: readonly Step[]): Slip[];
  /** For every screen, and for one phone. */
  view(): PuzzleView;
  secret(character: Character): SecretView | null;
  /** M-046: everything there is to know, for the ghosts. */
  all(): SecretView | null;
}
/** The puzzle of floor `id`, from tick `now` on. */
export function puzzleOf(id: Floor['id'], now: number, random: () => number = Math.random): Puzzle {
  return id === 'unicorn' ? new Toys(random) : id === 'bunica' ? new Adverts(now, random) : new Lock(random);
}

/** One phone knows; it stays with that player until they are gone. */
class Owner {
  who?: Character;
  private readonly random: () => number;
  constructor(random: () => number) { this.random = random; }
  deal(living: readonly Character[]) {
    if (living.length && (!this.who || !living.includes(this.who))) this.who = living[Math.floor(this.random() * living.length)];
  }
  get list() { return this.who ? [this.who] : []; }
}

/** Floor 1: some of the toys on the hall's floor squeak; one phone sees which. */
export class Toys implements Puzzle {
  private readonly owner: Owner;
  readonly toys: Point[];
  readonly squeaky: number[];
  /** The squeaky toys each player stands on: one squeaks again only after they stepped off it. */
  private under = new Map<Character, Set<number>>();

  constructor(random: () => number = Math.random) {
    this.owner = new Owner(random);
    ({ toys: this.toys, squeaky: this.squeaky } = layToys(random));
  }

  deal(living: readonly Character[]) { this.owner.deal(living); }

  tick(_now: number, players: readonly Step[]): Slip[] {
    const slips: Slip[] = [];
    for (const { character, x, z, moved } of players) {
      const was = this.under.get(character), on = new Set<number>();
      for (const i of this.squeaky) {
        const d = apart(this.toys[i], { x, z });
        if (d < PUZZLE.step || was?.has(i) && d < PUZZLE.step + .08) on.add(i);
      }
      this.under.set(character, on);
      const fresh = [...on].find((i) => !was?.has(i));
      if (fresh !== undefined && moved > 0) slips.push({ kind: 'toys', x: this.toys[fresh].x, z: this.toys[fresh].z });
    }
    return slips;
  }

  view(): PuzzleView {
    return { kind: 'toys', knows: this.owner.list, toys: this.toys.flatMap(({ x, z }) => [Math.round(x * 100), Math.round(z * 100)]) };
  }
  secret(character: Character): SecretView | null {
    return character === this.owner.who ? this.all() : null;
  }
  all(): SecretView { return { kind: 'toys', squeaky: [...this.squeaky] }; }
}

/** Floor 2: Bunica watches her show; in the adverts she turns around, and nobody may move in the living room. One phone
 *  sees the seconds left. */
export class Adverts implements Puzzle {
  private readonly owner: Owner;
  private readonly random: () => number;
  private tv: 'show' | 'warn' | 'adverts' = 'show';
  private since: number;
  private until: number;
  /** She calls out once per break. */
  private called = false;

  constructor(now: number, random: () => number = Math.random) {
    this.owner = new Owner(random);
    this.random = random;
    this.since = now;
    this.until = now + this.show();
  }
  private show() { const [a, b] = PUZZLE.show; return Math.round((a + this.random() * (b - a)) * HZ); }

  deal(living: readonly Character[]) { this.owner.deal(living); }

  tick(now: number, players: readonly Step[]): Slip[] {
    if (now >= this.until) {
      this.since = now;
      if (this.tv === 'show') { this.tv = 'warn'; this.until = now + PUZZLE.warnTicks; }
      else if (this.tv === 'warn') { this.tv = 'adverts'; this.until = now + PUZZLE.advertTicks; this.called = false; }
      else { this.tv = 'show'; this.until = now + this.show(); }
    }
    if (this.tv !== 'adverts' || this.called || now - this.since < PUZZLE.graceTicks) return [];
    // A real step: not the last centimetre of sliding along a wall.
    if (!players.some((p) => p.moved > .01 && roomAt(p) === 'living')) return [];
    this.called = true;
    return [{ kind: 'adverts', x: GRANNY.x, z: GRANNY.z }];
  }

  view(): PuzzleView { return { kind: 'adverts', knows: this.owner.list, tv: this.tv, since: this.since }; }
  secret(character: Character): SecretView | null {
    return character === this.owner.who ? this.all() : null;
  }
  all(): SecretView { return { kind: 'adverts', at: this.until + (this.tv === 'show' ? PUZZLE.warnTicks : 0) }; }
}

/** Floor 3: the key is behind a padlock. Its three digits are on the walls of three rooms, each seen by one phone only. */
export class Lock implements Puzzle {
  private readonly random: () => number;
  readonly digits: { room: RoomId; place: number; digit: number; who?: Character }[];
  open = false;
  private wait = 0;

  constructor(random: () => number = Math.random) {
    this.random = random;
    const free: RoomId[] = [...DIGIT_ROOMS];
    this.digits = [1, 2, 3].map((place) => ({ place, digit: Math.floor(random() * 10), room: free.splice(Math.floor(random() * free.length), 1)[0] }));
  }
  get code() { return this.digits.map((d) => d.digit).join(''); }

  /** Dealt around: a digit without an owner goes to one of those who see the fewest. */
  deal(living: readonly Character[]) {
    if (!living.length) return;
    for (const digit of this.digits) {
      if (digit.who && living.includes(digit.who)) continue;
      const seen = (c: Character) => this.digits.filter((d) => d !== digit && d.who === c).length;
      const fewest = Math.min(...living.map(seen)), list = living.filter((c) => seen(c) === fewest);
      digit.who = list[Math.floor(this.random() * list.length)];
    }
  }
  tick(): Slip[] { return []; }

  /** Three digits typed at the lock: right, wrong, or not taken (open already, or still resting). */
  enter(digits: string, now: number): 'open' | 'wrong' | undefined {
    if (this.open || now < this.wait) return undefined;
    if (digits === this.code) { this.open = true; return 'open'; }
    this.wait = now + PUZZLE.lockTicks;
    return 'wrong';
  }

  view(): PuzzleView {
    const knows = [...new Set(this.digits.flatMap((d) => d.who ?? []))];
    return { kind: 'lock', knows, open: this.open, ...(this.wait ? { wait: this.wait } : {}) };
  }
  secret(character: Character): SecretView | null { return this.told((d) => d.who === character); }
  all(): SecretView | null { return this.told(() => true); }
  private told(which: (digit: Lock['digits'][number]) => boolean): SecretView | null {
    const digits = this.digits.filter(which).map(({ room, place, digit }) => ({ room, place, digit }));
    return digits.length && !this.open ? { kind: 'lock', digits } : null;
  }
}
