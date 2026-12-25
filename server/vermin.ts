// M-129: when the three animals before 16 °C come (shared/vermin.ts). Each one once in a story, started by whoever is there first, at least
// a minute after the last scare. What stands in its way only puts it off: the drawer or the machine is simply opened, and the next time will do.
import { ACTS, type Character } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { containerById } from '../shared/level/items.ts';
import { move } from '../shared/level/motion.ts';
import { BRUSH, seesRun, VERMIN, type VerminView } from '../shared/vermin.ts';
import { Moment } from './moment.ts';
import type { Moments } from './moments.ts';

/** The way back from the drawer for a player at `at`: straight back, or as little to a side as the table behind them asks for. */
export function backWay(at: Point, closed: string[]): Point {
  const { front } = containerById(VERMIN.drawer)!;
  let best: Point = front, far = 0;
  for (const turn of [0, .5, -.5, 1, -1, 1.5, -1.5]) {
    const c = Math.cos(turn), s = Math.sin(turn), way = { x: front.x * c - front.z * s, z: front.x * s + front.z * c };
    let p = at;
    for (let i = 0; i < 10; i++) p = move(p, way.x * VERMIN.back / 10, way.z * VERMIN.back / 10, closed);
    const gone = (p.x - at.x) * way.x + (p.z - at.z) * way.z;
    if (gone > far + .02) { best = way; far = gone; }
  }
  return best;
}

type Kind = 'roaches' | 'film' | 'run';
export interface VerminWorld {
  now: number;
  temperature: number;
  act: number;
  moments: Moments;
  /** Nothing else has the players: he is calm, no lecture, vote, visit or prison. */
  calm: boolean;
  /** The living on their phones, not hidden or held. */
  players: readonly (Point & { who: Character; yaw: number; hall: boolean })[];
}

export class Vermin {
  /** What this story has had: it stays through a lost round. */
  private readonly had: Set<Kind>;
  brush?: Moment;
  /** Which way whoever has them on steps back. */
  way: Point = { x: 0, z: 0 };
  film?: { who: Character; since: number };
  private run?: { since: number };
  constructor(before?: Vermin) { this.had = new Set(before?.had); }

  private may(kind: Kind, { now, temperature, act, moments, calm }: VerminWorld) {
    return !this.had.has(kind) && act < 3 && temperature < ACTS.horror && calm && !this.brush && !this.film && !this.run && moments.free(now);
  }
  private begin(kind: Kind, { now, moments }: VerminWorld) { this.had.add(kind); moments.note(now, 'vermin'); }

  /** Somebody has opened a piece of furniture. What it started, if anything. */
  opened(id: string, who: Character, world: VerminWorld): Kind | undefined {
    if (id === VERMIN.drawer && this.may('roaches', world)) {
      this.begin('roaches', world);
      this.brush = new Moment('brush', world.now, who, 0, BRUSH);
      return 'roaches';
    }
    if (id === VERMIN.washer && this.may('film', world)) {
      this.begin('film', world);
      this.film = { who, since: world.now };
      return 'film';
    }
    return undefined;
  }

  /** A tap of whoever has them on. False: it was not for this. */
  tap(who: Character, now: number) {
    if (this.brush?.who !== who) return false;
    if (now >= this.brush.since + VERMIN.climbTicks) this.brush.tap(who, now);
    return true;
  }

  /** Every tick but the film's own. */
  tick(world: VerminWorld) {
    const { now, players } = world;
    // The flip is no place for them.
    if (world.act === 3) this.brush = this.run = undefined;
    if (this.brush) {
      // Caught, gone or off their phone: they are gone with it.
      if (!players.some((p) => p.who === this.brush!.who)) this.brush = undefined;
      else { this.brush.tick(now); if (this.brush.over(now)) this.brush = undefined; }
    }
    if (this.run && now >= this.run.since + VERMIN.runTicks) this.run = undefined;
    if (world.temperature >= VERMIN.runFrom && this.may('run', world) && players.some((p) => p.hall && (world.temperature >= VERMIN.runAnyway || seesRun(p)))) { this.begin('run', world); this.run = { since: now }; }
  }
  /** The film's own ticks, while nothing else moves. Whoever was in it, once it is over. */
  roll(now: number): Character | undefined {
    if (!this.film || now < this.film.since + VERMIN.filmTicks) return undefined;
    const { who } = this.film;
    this.film = undefined;
    return who;
  }

  view(): VerminView | undefined {
    if (!this.brush && !this.film && !this.run) return undefined;
    return { ...(this.brush ? { brush: { ...this.brush.view(), who: this.brush.who! } } : {}), ...(this.film ? { film: this.film } : {}), ...(this.run ? { run: this.run } : {}) };
  }
}
