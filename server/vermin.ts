// M-129: when the three animals before 16 °C come (shared/vermin.ts). Each one once in a story, started by whoever is there first, at least
// a minute after the last scare. What stands in its way only puts it off: the drawer is simply opened, and the next time will do. The washing
// machine's film waits for no minute (Xer, 2026-12-28: he got the item and no rat): only for the players to be free, and then it comes
// while somebody still stands at the open machine.
import { ACTS, type Character } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { move } from '../shared/level/motion.ts';
import { BRUSH, seesRun, VERMIN, type VerminView } from '../shared/vermin.ts';
import { Moment } from './moment.ts';
import type { Moments } from './moments.ts';

/** Where there is room for the arms, between the chair and the fridge; how they stand there (from facing the counter towards the window). */
const ROOM = { x: 9.68, z: 6.04, turn: 55, most: 82 };
/** The way back from the drawer for a player at `at` (of VERMIN.back's length 1, longer for whoever stood further along the counter), and how
 *  their body stands meanwhile. Measured on the skin of all four (logs/m129/node/cloud3.ts): straight back, the arms went through the chair. */
export function backWay(at: Point, closed: string[]): { way: Point; faces: number; twice: boolean } {
  const dx = at.x - ROOM.x, dz = at.z - ROOM.z, rad = Math.PI / 180, far = dx > .4 ? Math.max(1, Math.hypot(dx, dz) / VERMIN.back) : 1;
  const first = dx > .4 ? Math.max(ROOM.turn, Math.min(ROOM.most, Math.atan2(dx, dz) / rad)) : ROOM.turn;
  let best: { way: Point; faces: number; twice: boolean } | undefined, gone = -1;
  for (const turn of [first, 70, ROOM.most, 40, 25, 0]) {
    const s = Math.sin(turn * rad), c = Math.cos(turn * rad), way = { x: -s * far, z: -c * far };
    let p = at;
    for (let i = 0; i < 10; i++) p = move(p, way.x * VERMIN.back / 10, way.z * VERMIN.back / 10, closed);
    const got = -(p.x - at.x) * s - (p.z - at.z) * c;
    if (got > gone + .02) { best = { way, faces: Math.PI + turn * rad, twice: got > VERMIN.twice * VERMIN.back }; gone = got; }
  }
  return best!;
}

type Kind = 'roaches' | 'film' | 'run';
export interface VerminWorld {
  now: number;
  temperature: number;
  act: number;
  moments: Moments;
  /** Nothing else has the players: he is calm, no lecture, vote, visit or prison. */
  calm: boolean;
  /** The players are free, whatever he is about: nobody chased or held, no film, vote, visit or prison. */
  free: boolean;
  /** Who stands at the open washing machine with free hands. */
  washer?: Character;
  /** The living on their phones, not hidden or held. */
  players: readonly (Point & { who: Character; yaw: number; hall: boolean })[];
}

export class Vermin {
  /** What this story has had: it stays through a lost round. */
  private readonly had: Set<Kind>;
  brush?: Moment;
  /** Which way whoever has them on steps back. */
  way: Point = { x: 0, z: 0 };
  faces = Math.PI;
  twice = false;
  film?: { who: Character; since: number };
  private run?: { since: number };
  private silence = -Infinity;
  /** Which of them come: the tests ask for all. */
  plays: readonly Kind[];
  constructor(before?: Vermin) { this.had = new Set(before?.had); this.plays = before?.plays ?? VERMIN.plays; }

  private may(kind: Kind, { now, temperature, act, moments, calm }: VerminWorld) {
    return this.plays.includes(kind) && !this.had.has(kind) && act < 3 && temperature < ACTS.horror && calm && !this.brush && !this.film && !this.run && moments.free(now);
  }
  private begin(kind: Kind, { now, moments }: VerminWorld) { this.had.add(kind); moments.note(now, 'vermin'); }

  private films({ temperature, act, free }: VerminWorld) {
    return this.plays.includes('film') && !this.had.has('film') && act < 3 && temperature < ACTS.horror && free && !this.brush && !this.film && !this.run;
  }
  private rat(who: Character, world: VerminWorld) {
    this.begin('film', world);
    this.film = { who, since: world.now };
    this.silence = world.now + VERMIN.filmTicks + VERMIN.silentTicks;
    return 'film' as const;
  }

  /** Somebody has opened a piece of furniture. What it started, if anything. */
  opened(id: string, who: Character, world: VerminWorld): Kind | undefined {
    if (id === VERMIN.drawer && this.may('roaches', world)) {
      this.begin('roaches', world);
      this.brush = new Moment('brush', world.now, who, 0, BRUSH);
      return 'roaches';
    }
    return id === VERMIN.washer && this.films(world) ? this.rat(who, world) : undefined;
  }

  /** It was opened when they were not free: the film for whoever is still at it. */
  late(world: VerminWorld) { return world.washer && this.films(world) ? (this.rat(world.washer, world), world.washer) : undefined; }

  /** A tap of whoever has them on. False: it was not for this. */
  tap(who: Character, now: number) {
    if (this.brush?.who !== who) return false;
    if (now >= this.brush.since + VERMIN.climbTicks) this.brush.tap(who, now);
    return true;
  }

  /** Their hands are full: with the cockroaches, or in the washing machine. */
  holds(who: Character | null | undefined) { return !!who && (this.brush?.who === who || this.film?.who === who); }

  /** The washing machine's film and the seconds after it: the players keep quiet. */
  silent(now: number) { return now < this.silence; }

  /** Every tick. */
  tick(world: VerminWorld) {
    const { now, players } = world;
    // The flip is no place for them.
    if (world.act === 3) this.brush = this.film = this.run = undefined;
    if (this.brush) {
      // Caught, gone or off their phone: they are gone with it.
      if (!players.some((p) => p.who === this.brush!.who)) this.brush = undefined;
      else { this.brush.tick(now); if (this.brush.over(now)) this.brush = undefined; }
    }
    if (this.film && (now >= this.film.since + VERMIN.filmTicks || !players.some((p) => p.who === this.film!.who))) this.film = undefined;
    if (this.run && now >= this.run.since + VERMIN.runTicks) this.run = undefined;
    if (world.temperature >= VERMIN.runFrom && this.may('run', world) && players.some((p) => p.hall && (world.temperature >= VERMIN.runAnyway || seesRun(p)))) { this.begin('run', world); this.run = { since: now }; }
  }

  view(): VerminView | undefined {
    if (!this.brush && !this.film && !this.run) return undefined;
    return { ...(this.brush ? { brush: { ...this.brush.view(), who: this.brush.who!, faces: this.faces, ...(this.twice ? { twice: true as const } : {}) } } : {}), ...(this.film ? { film: this.film } : {}), ...(this.run ? { run: this.run } : {}) };
  }
}
