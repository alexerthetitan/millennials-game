// M-130: what the chases of act 1 leave lying about, for the rest of the game (Xer: what has come down stays so): his slippers and the
// blanket. The server keeps it (server/room.ts: over every checkpoint, until a new game) and sends it with everything else, so every
// screen has it in one place, also one that comes later. They lie flat: nobody has to go round them.
import type { ChaseView } from '../chases.ts';
import { HZ } from '../constants.ts';
import { furniture, roomAt, walls, type Point } from '../level/apartment.ts';
import { distanceTo } from '../level/motion.ts';
import { crooked, released } from './bill.ts';
import { foldedAt, radiatorAt, type Lie } from './blanket.ts';
import { FLIES, LANDS, pair, reaches } from './slipper.ts';

export interface Left {
  /** The one he took up. Its fellow stays where the pair was. */
  shoe?: Lie;
  /** Folded on the floor, or over a radiator, so crooked (0 to 1). */
  blanket?: Lie & { lop?: number };
}
/** Metres it goes on past them; how far it springs back from a head; this far from a wall and from furniture it stops. */
const PAST = 2.6, BACK = .45, WALL = .2, CLEAR = .14;
/** Beside him, when it only drops out of his hand. */
const DROPS = .3;
/** The other one of the pair. */
export const fellow = (): Lie => { const { lies } = pair(); return { x: lies.x + .03, z: lies.z - .13, yaw: 1.75 }; };
/** The two before he bends for one. */
export const waits = (): Lie => ({ ...pair().lies, yaw: 1.5 });

const free = (p: Point) => !walls.some((wall) => distanceTo(p, wall) < CLEAR) && !furniture.some((f) => !f.hidden && f.height > .05 && distanceTo(p, f.box) < CLEAR);
/** Where it comes down, thrown from there to a head there: past them, or back off it. */
export function lands(from: Point, to: Point, bonk: boolean): Lie {
  const far = Math.hypot(to.x - from.x, to.z - from.z) || 1, dx = (to.x - from.x) / far, dz = (to.z - from.z) / far, there = roomAt(to), on = (m: number) => ({ x: to.x + dx * m, z: to.z + dz * m }), yaw = Math.atan2(dx, dz) + .7;
  const all: number[] = [];
  if (bonk) for (let m = -BACK; m > -far; m -= .05) all.push(m);
  else {
    let end = 0;
    while (end < PAST && roomAt(on(end + WALL)) === there) end += .1;
    for (let m = end; m > -far; m -= .05) all.push(m);
  }
  return { ...on(all.find((m) => free(on(m))) ?? all[0] ?? 0), yaw };
}

/** Told every tick of a chase, it knows what would stay if it ended there. */
export class Leaving {
  readonly left: Left = {};
  private flight?: { key: string; past: Lie; off: Lie };

  tick(it: ChaseView, tick: number, him: Lie, you: Lie, closed: readonly string[]) {
    if (!it.stand) return;
    if (it.id === 'bill') this.blanket(it, tick, closed); else if (it.id === 'slipper') this.shoe(it, tick, him, you);
  }
  private blanket(it: ChaseView, tick: number, closed: readonly string[]) {
    const { room, chose } = it.stand!, over = chose === 'cover';
    if (over && it.part !== 'cover') return;
    if (!over || released(it, tick) < 0) { this.left.blanket = foldedAt(room, it.stand!, closed); return; }
    const { x, z, yaw } = radiatorAt(room, it.stand!);
    this.left.blanket = { x, z, yaw, lop: crooked(it, tick) };
  }
  private shoe(it: ChaseView, tick: number, him: Lie, you: Lie) {
    const hits = reaches(it), age = hits === undefined ? -1 : tick - it.at - (hits - FLIES);
    if (it.part === 'aims') { this.flight = undefined; this.left.shoe = waits(); return; }
    if (age >= 0) {
      const mark = it.marks![0], key = it.part + (mark.at - it.at);
      if (this.flight?.key !== key) {
        // Where their head will be: out in the hall they run on.
        const on = it.part === 'door' ? 2.2 * FLIES / HZ : 0, to = { x: you.x - Math.sin(you.yaw) * on, z: you.z - Math.cos(you.yaw) * on };
        this.flight = { key, past: lands(him, to, false), off: lands(him, to, true) };
      }
      if (age <= FLIES + LANDS) this.left.shoe = mark.hit === false ? this.flight.off : this.flight.past;
    } else if (!this.flight || !['over', 'thud', 'caught'].includes(it.part)) {
      this.flight = undefined;
      const right = [1, .6, .3, 0].map((k) => ({ x: him.x + Math.cos(him.yaw) * DROPS * k, z: him.z - Math.sin(him.yaw) * DROPS * k })).find((p) => free(p) && roomAt(p) === roomAt(him)) ?? him;
      this.left.shoe = { x: right.x, z: right.z, yaw: him.yaw + .6 };
    }
  }
}
