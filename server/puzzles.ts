// M-042: the puzzle of one floor of the climb. Every screen gets the same `view` (M-051: no secrets). The Room feeds it the
// players' steps (tick) and makes the noise for each mistake (Slip).
import { ITEMS, LAMP, PUZZLE, RATS, ROACHES } from '../shared/constants.ts';
import { BALCONY, DOOR_ROOMS, doors, FRONT_OPEN, landmarks, onStairs, RED, roomAt, rooms, type Point, type RoomId } from '../shared/level/apartment.ts';
import { DIGIT_SPOTS, lights } from '../shared/level/digits.ts';
import { after, HANDLE_ROOMS, handlePlace, LAMP_DOOR, lampFoot, packWay, type LampColour } from '../shared/level/lamp.ts';
import { blocked, distanceTo, freeNear, pastBalcony } from '../shared/level/motion.ts';
import { inSweep } from '../shared/level/swing.ts';
import { DIGIT_ROOMS, type Floor } from '../shared/level/stairs.ts';
import type { Character } from '../shared/constants.ts';
import type { MistakeView, PuzzleView } from '../shared/protocol.ts';
import { Adverts, type Parlour } from './granny.ts';
import { route } from './navigation.ts';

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
/** The puzzle of floor `id`, from tick `now` on. `not`: the room the handle was in last time. */
export function puzzleOf(id: Floor['id'], now: number, random: () => number = Math.random, not?: RoomId): Puzzle {
  return id === 'unicorn' ? new Lamp(now, random, not) : id === 'bunica' ? new Adverts(now, random) : new Lock(random);
}

/** M-109, floor 1: one lamp, three colours. Yellow leads to the bathroom's door, which has no handle; blue to the room where it lies,
 *  another one each round; only red shows where it goes, and brings the plush animals on. There are no mistakes in it. */
export class Lamp implements Puzzle {
  colour: LampColour = 'plain';
  private since: number;
  private pressed = -Infinity;
  /** Somebody has stood before the door without a handle. */
  private found = false;
  readonly handle: { room: RoomId; x: number; z: number; by?: Character };
  open = false;
  /** The last tick something new was found, and since when the lamp fails. */
  private fresh?: number;
  private failing?: number;
  /** For how many ticks whoever has the handle has not moved. */
  private idle = 0;
  private readonly ways: Record<'yellow' | 'blue', number[]>;
  private readonly foot = lampFoot();

  constructor(now: number, random: () => number = Math.random, not?: RoomId) {
    this.since = now;
    const rooms = HANDLE_ROOMS.filter((id) => id !== not), first = Math.floor(random() * rooms.length);
    // A room the furniture has filled up is left out.
    let lies: Lamp['handle'] = { room: 'hall', ...this.foot };
    for (let i = 0; i < rooms.length; i++) {
      const room = rooms[(first + i) % rooms.length], at = handleSpot(room, this.foot, random);
      if (at) { lies = { room, ...at }; break; }
    }
    this.handle = lies;
    const place = handlePlace();
    this.ways = { yellow: this.lay({ x: place.x - .25, z: place.z + .3 }), blue: this.lay(this.handle) };
  }
  private lay(to: Point) { return packWay(straighten([this.foot, ...route(this.foot, to), to])); }

  /** The colour that helps them on now. */
  get need(): LampColour { return this.handle.by ? 'red' : this.found ? 'blue' : 'yellow'; }
  private turn(colour: LampColour, now: number) { this.colour = colour; this.since = now; this.failing = undefined; }

  /** USE on the lamp. False: right after the last press, so that two at once do not skip a colour. */
  press(now: number) {
    if (this.open || now - this.pressed < LAMP.pressTicks) return false;
    this.pressed = now;
    this.turn(after(this.colour), now);
    return true;
  }
  /** The handle off the floor: in the hand, not in the bag. */
  take(who: Character, now: number) {
    if (this.open || this.handle.by) return false;
    this.handle.by = who;
    this.fresh = now;
    this.idle = 0;
    return true;
  }
  /** Held long enough at the door, in red. */
  fit(who: Character) {
    if (this.open || this.handle.by !== who || this.colour !== 'red') return false;
    return this.open = true;
  }

  tick(now: number, players: readonly Step[], flat: Parlour): Slip[] {
    if (this.open) return [];
    const inside = players.filter((p) => !onStairs(p)), { handle } = this;
    if (handle.by) {
      const who = players.find((p) => p.character === handle.by);
      // A phone put down with it in hand must not keep the others here.
      if (!flat.hunted) this.idle = who?.moved || players.length < 2 ? 0 : this.idle + 1;
      // Caught or gone: it lies where they last stood in here.
      if (who && this.idle < LAMP.idleTicks) { if (!onStairs(who) && roomAt(who) !== RED.door) Object.assign(handle, { x: who.x, z: who.z }); }
      else {
        const at = freeNear(handle, [...flat.closed]);
        Object.assign(handle, { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100, room: roomAt(at), by: undefined });
        this.ways.blue = this.lay(handle);
        this.found = true;
        this.fresh = now;
      }
    }
    if (this.fresh === undefined) { if (inside.length) this.fresh = now; return []; }
    if (!this.found && this.colour !== 'plain' && inside.some((p) => distanceTo(p, door.box) < LAMP.doorNear && roomAt(p) === 'hall')) { this.found = true; this.fresh = now; }
    // Sebi is about: the clock stands still.
    if (flat.hunted) this.fresh++;
    if (this.failing !== undefined) { if (now >= this.failing + LAMP.flickerTicks) { this.turn(this.need, now); this.fresh = now; this.pressed = now + LAMP.settleTicks; } }
    else if (this.colour !== this.need && now >= this.fresh + LAMP.helpTicks && now >= this.pressed + LAMP.quietTicks) this.failing = now;
    return [];
  }

  /** A ghost's help: the lamp fails into the colour they need. */
  help(now: number) {
    if (this.open || this.failing !== undefined || this.colour === this.need) return false;
    this.failing = now;
    return true;
  }

  view(): PuzzleView {
    const { room, x, z, by } = this.handle, way = this.open ? undefined : this.colour === 'yellow' ? this.ways.yellow : this.colour === 'blue' && !by ? this.ways.blue : undefined;
    return { kind: 'lamp', colour: this.colour, since: this.since, need: this.need, ...(way ? { way } : {}), handle: { room, x, z, ...(by ? { by } : {}) },
      ...(this.failing === undefined ? {} : { flicker: this.failing }), ...(this.open ? { open: true } : {}) };
  }
}
const door = doors.find((d) => d.id === LAMP_DOOR)!;

/** Somewhere on the free floor of `room`, away from its door, where one can walk to from the lamp. */
export function handleSpot(room: RoomId, from: Point, random: () => number = Math.random): Point | undefined {
  const open = [FRONT_OPEN], ways = doors.filter((d) => DOOR_ROOMS.get(d.id)?.includes(room)), spots: { at: Point; far: number }[] = [];
  for (const area of rooms.find((r) => r.id === room)!.areas) for (let x = area.x + .3; x < area.x + area.w - .25; x += .15) for (let z = area.z + .3; z < area.z + area.d - .25; z += .15) {
    const at = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
    // The balcony is Sebi's room too, but outside.
    if (roomAt(at) !== room || blocked(at, open) || doors.some((d) => inSweep(d.id, at, .1)) || pastBalcony(landmarks.patrol[room], at, [BALCONY])) continue;
    const clear = [[.12, 0], [-.12, 0], [0, .12], [0, -.12]].every(([a, b]) => !blocked({ x: at.x + a, z: at.z + b }, open));
    if (clear) spots.push({ at, far: Math.min(...ways.map((d) => distanceTo(at, d.box))) });
  }
  const most = Math.max(...spots.map((s) => s.far)), good = spots.filter((s) => s.far >= most * .55);
  while (good.length) {
    const { at } = good.splice(Math.floor(random() * good.length), 1)[0], way = route(from, at);
    if (way.length && Math.hypot(way.at(-1)!.x - at.x, way.at(-1)!.z - at.z) < .2) return at;
  }
  return undefined;
}
/** The corners of a walk only: from each to the farthest one there is a clear line to. */
function straighten(path: readonly Point[]): Point[] {
  const out = [path[0]], open = [FRONT_OPEN];
  const clear = (a: Point, b: Point) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .05);
    for (let i = 1; i < n; i++) if (blocked({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }, open)) return false;
    return true;
  };
  for (let i = 0; i < path.length - 1;) {
    let to = i + 1;
    for (let k = path.length - 1; k > to; k--) if (clear(path[i], path[k])) { to = k; break; }
    out.push(path[to]);
    i = to;
  }
  return out;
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
