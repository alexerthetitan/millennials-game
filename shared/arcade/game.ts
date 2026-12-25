// M-125: the rules of Marică's retro game, the real ones in small: open the radiators, he comes and shuts them, he throws out
// whoever he catches, and under a bed he sees nobody. One stick, no button, no words.
import { landmarks, type Point } from '../level/apartment.ts';
import { beds, CELL, ground, heaters, middle, type Ground } from './flat.ts';
import type { Way } from './sprites.ts';

/** Metres, seconds and degrees; all of them starting values. */
export const RULES = {
  from: 5, goal: 16, warm: .16, cold: .12, walk: 2.7, his: 1.75, chase: 2.35, faster: .15, reach: .85, open: .3, shut: .9, sees: 4.5, caught: .5, lost: 1.6, out: 1.1, won: 3, fine: 2, crawl: .25,
} as const;
/** The kitchen's stands behind the table: from further off, and a little more than in the real flat, where nobody walks in steps. */
const reachOf = (h: (typeof heaters)[number]) => 'reach' in h ? h.reach + .4 : RULES.reach;
export interface Walker extends Point { way: Way; /** Metres walked, for the feet. */ gone: number; moves: boolean }
export type Sound = 'open' | 'shut' | 'seen' | 'caught' | 'hide' | 'won';

export class Arcade {
  readonly marica: Walker = { ...landmarks.patrol.gaming, way: 'down', gone: 0, moves: false };
  readonly sebi: Walker & { mood: 'walks' | 'shuts' | 'chases'; } = { ...landmarks.patrol.sebi, way: 'down', gone: 0, moves: false, mood: 'walks' };
  readonly open = new Set<number>();
  degrees: number = RULES.from;
  level = 0;
  time = 0;
  /** Under which bed. */
  under?: string;
  /** He has them: until then nothing moves. */
  caughtUntil = 0;
  wonUntil = 0;
  readonly sounds: Sound[] = [];
  private readonly floor: Ground = ground();
  private touch = { id: -1, for: 0 };
  private crawl = 0;
  private lostAt = 0;
  private shutting = 0;
  private stroll = 0;

  private go(who: Walker, dx: number, dz: number) {
    const from = { x: who.x, z: who.z };
    if (this.floor.free({ x: who.x + dx, z: who.z })) who.x += dx;
    if (this.floor.free({ x: who.x, z: who.z + dz })) who.z += dz;
    const far = Math.hypot(who.x - from.x, who.z - from.z);
    who.gone += far;
    who.moves = far > 1e-4;
    if (Math.abs(dx) + Math.abs(dz) > 1e-6) who.way = Math.abs(dx) > Math.abs(dz) * .9 ? dx > 0 ? 'right' : 'left' : dz > 0 ? 'down' : 'up';
    return far;
  }
  private walk(to: Point, by: number) {
    const way = this.floor.way(this.sebi, to);
    if (!way) return 0;
    const dx = way.next.x - this.sebi.x, dz = way.next.z - this.sebi.z, far = Math.hypot(dx, dz) || 1, go = Math.min(by, far);
    this.go(this.sebi, dx / far * go, dz / far * go);
    return way.far;
  }
  private get faster() { return 1 + RULES.faster * this.level; }

  /** `stick`: -1 to 1 each way. */
  tick(dt: number, stick: { x: number; y: number }) {
    this.time += dt;
    const { marica: me, sebi: he } = this;
    if (this.wonUntil) {
      me.moves = he.moves = false;
      if (this.time < this.wonUntil) return;
      this.wonUntil = 0; this.level++; this.degrees = RULES.from; this.open.clear();
      Object.assign(he, landmarks.patrol.sebi, { mood: 'walks' });
      return;
    }
    if (this.caughtUntil) {
      me.moves = he.moves = false;
      if (this.time < this.caughtUntil) return;
      this.caughtUntil = 0;
      Object.assign(me, landmarks.patrol.hall);
      Object.assign(he, { mood: 'walks' });
      this.lostAt = this.time + RULES.fine;
    }
    const push = Math.min(1, Math.hypot(stick.x, stick.y));
    if (this.under) {
      me.moves = false;
      // Let go of the stick first, then any push crawls out.
      if (push < .3) this.crawl = -1; else if (this.crawl < 0) { this.under = undefined; this.crawl = 0; }
    } else if (push > .2) {
      const by = RULES.walk * dt / (Math.hypot(stick.x, stick.y) || 1) * push, dx = stick.x * by, dz = stick.y * by;
      this.go(me, dx, dz);
      // Pushed against a bed: under it.
      const ahead = { x: me.x + stick.x * .4, z: me.z + stick.y * .4 }, bed = me.moves && Math.abs(stick.x) > .3 && Math.abs(stick.y) > .3 ? undefined : beds().find(({ box: b }) => ahead.x > b.x && ahead.x < b.x + b.w && ahead.z > b.z && ahead.z < b.z + b.d);
      this.crawl = bed ? this.crawl + dt : 0;
      if (bed && this.crawl > RULES.crawl) { this.under = bed.id; this.crawl = 0; this.sounds.push('hide'); }
    } else { me.moves = false; this.crawl = 0; }

    // A radiator opens by itself while they stand at it.
    const at = this.under ? -1 : heaters.findIndex((h, i) => !this.open.has(i) && Math.hypot(middle(h.box).x - me.x, middle(h.box).z - me.z) < reachOf(h) && this.floor.sees(me, { x: middle(h.box).x + h.normal.x * .15, z: middle(h.box).z + h.normal.z * .15 }));
    this.touch = at < 0 ? { id: -1, for: 0 } : { id: at, for: this.touch.id === at ? this.touch.for + dt : 0 };
    if (at >= 0 && this.touch.for > RULES.open) { this.open.add(at); this.sounds.push('open'); }
    this.degrees = Math.max(RULES.from, this.degrees + (this.open.size ? this.open.size * RULES.warm : -RULES.cold) * dt);
    if (this.degrees >= RULES.goal) { this.wonUntil = this.time + RULES.won; this.sounds.push('won'); return; }

    const far = Math.hypot(me.x - he.x, me.z - he.z), seen = !this.under && this.time > this.lostAt - RULES.lost && far < RULES.sees && this.floor.sees(he, me);
    if (seen && this.time > this.lostAt || seen && he.mood === 'chases') {
      if (he.mood !== 'chases') this.sounds.push('seen');
      he.mood = 'chases';
      this.lostAt = this.time + RULES.lost;
    } else if (he.mood === 'chases' && (this.under || this.time > this.lostAt)) { he.mood = 'walks'; this.lostAt = 0; }
    if (he.mood === 'chases') {
      this.walk(me, RULES.chase * this.faster * dt);
      if (far < RULES.caught && !this.under) { this.caughtUntil = this.time + RULES.out; this.degrees = Math.max(RULES.from, this.degrees - 1); this.sounds.push('caught'); }
      return;
    }
    // The nearest one that is open, and shut it.
    let goal = -1, best = Infinity;
    for (const i of this.open) { const way = this.floor.way(he, this.front(i)); if (way && way.far < best) { best = way.far; goal = i; } }
    if (goal < 0) {
      const places = ['hall', 'living', 'sebi', 'kitchen', 'andrei', 'gaming'] as const;
      he.mood = 'walks';
      if (this.walk(landmarks.patrol[places[this.stroll % places.length]], RULES.his * .7 * dt) < .5) this.stroll++;
      return;
    }
    if (best > .35) { he.mood = 'walks'; this.shutting = 0; this.walk(this.front(goal), RULES.his * this.faster * dt); return; }
    he.mood = 'shuts'; he.moves = false;
    const n = heaters[goal].normal;
    he.way = n.x > 0 ? 'left' : 'right';
    this.shutting += dt;
    if (this.shutting > RULES.shut) { this.open.delete(goal); this.shutting = 0; this.sounds.push('shut'); }
  }
  /** Where one stands at a radiator: the nearest floor to it that can be walked to (the kitchen's is behind the table). */
  front(i: number): Point { return this.fronts[i]; }
  private readonly fronts: readonly Point[] = heaters.map((h) => {
    const m = middle(h.box), wall = { x: m.x + h.normal.x * .15, z: m.z + h.normal.z * .15 }, reach = reachOf(h);
    let best: Point = wall, near: number = reach - .05;
    // Middles of the cells that the ways lead to.
    const from = (v: number) => (Math.floor((v - reach) / CELL) + .5) * CELL;
    for (let x = from(m.x); x < m.x + reach; x += CELL) for (let z = from(m.z); z < m.z + reach; z += CELL) {
      const at = { x, z }, far = Math.hypot(x - m.x, z - m.z);
      if (far >= near || far < .4 || !this.floor.free(at) || !this.floor.sees(at, wall) || !this.floor.way(landmarks.patrol.hall, at)) continue;
      best = at; near = far;
    }
    return best;
  });
  /** For the trial's film and the tests: somebody who plays it fairly well. */
  bot(): { x: number; y: number } {
    if (this.under) return this.sebi.mood === 'chases' || Math.hypot(this.sebi.x - this.marica.x, this.sebi.z - this.marica.z) < RULES.sees && this.time % 9 < 7 ? { x: 0, y: 0 } : this.crawl < 0 ? { x: 0, y: -1 } : { x: 0, y: 0 };
    let to: Point | undefined, best = Infinity;
    const danger = (at: Point) => Math.max(0, 5 - Math.hypot(at.x - this.sebi.x, at.z - this.sebi.z)) * 2;
    heaters.forEach((_, i) => { if (this.open.has(i)) return; const front = this.front(i), way = this.floor.way(this.marica, front); if (way && way.far + danger(front) < best) { best = way.far + danger(front); to = front; } });
    if (this.sebi.mood === 'chases') {
      best = Infinity;
      for (const { box } of beds()) { const m = middle(box), way = this.floor.way(this.marica, m); if (way && way.far < best) { best = way.far; to = m; } }
      if (to && best < .3) { const d = { x: to.x - this.marica.x, y: to.z - this.marica.z }, l = Math.hypot(d.x, d.y); return Math.abs(d.y) > Math.abs(d.x) * .5 ? { x: 0, y: Math.sign(d.y) } : { x: d.x / l, y: 0 }; }
    }
    const way = to && this.floor.way(this.marica, to);
    if (!way) return { x: 0, y: 0 };
    const d = { x: way.next.x - this.marica.x, y: way.next.z - this.marica.z }, l = Math.hypot(d.x, d.y);
    return l < .02 ? { x: 0, y: 0 } : { x: d.x / l, y: d.y / l };
  }
}
