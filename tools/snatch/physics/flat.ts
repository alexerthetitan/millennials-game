// The flat as still boxes: the same walls and furniture the server's collision uses, so nothing rolls through a wall.
import { doors, furniture, rooms, walls, windows } from '../../../shared/level/apartment.ts';
import type { Physics } from './engine.ts';

export function buildFlat(p: Physics) {
  const solid: { x: number; z: number; w: number; d: number; high: number }[] = [];
  const put = (r: { x: number; z: number; w: number; d: number }, y: number, h: number) => { if (r.w > .001 && r.d > .001) { p.fixed({ x: r.x, z: r.z, w: r.w, d: r.d, y, h }); if (y >= 0) solid.push({ x: r.x, z: r.z, w: r.w, d: r.d, high: y + h }); } };
  put({ x: -2, z: -2, w: 18, d: 18 }, -.5, .5);
  for (const w of walls) put(w, 0, 2.6);
  // Rugs are drawn 1.5 cm high: things lie on them.
  for (const f of furniture) if (!f.hidden && f.kind !== 'thermostat') put(f.box, 0, f.height);
  for (const d of doors) if (d.id !== 'kitchen') put(d.box, 0, 2.05);
  p.system.OptimizeBroadPhase();
  /** Where a line from (x, z) meets a box grown by `r`: metres in and out, and whether it comes in through an x side. */
  const meet = (b: typeof solid[number], x: number, z: number, dx: number, dz: number, r = 0) => {
    const across = (from: number, d: number, low: number, size: number) => Math.abs(d) < 1e-6 ? (from > low && from < low + size ? [-Infinity, Infinity] : [Infinity, -Infinity]) : [(low - from) / d, (low + size - from) / d].sort((a, b) => a - b);
    const [a0, a1] = across(x, dx, b.x - r, b.w + 2 * r), [b0, b1] = across(z, dz, b.z - r, b.d + 2 * r);
    return { enter: Math.max(a0, b0), leave: Math.min(a1, b1), side: a0 > b0 };
  };
  return {
    boxes: solid.length + 1,
    /** Metres of free floor from a point along a unit direction, up to `most`. */
    room(x: number, z: number, dx: number, dz: number, most: number) {
      let far = most;
      for (const b of solid) {
        const { enter, leave } = meet(b, x, z, dx, dz);
        if (enter <= leave && leave > 0) far = Math.min(far, Math.max(0, enter));
      }
      return far;
    },
    /** How far to move a body so that a part of it at `to` is not in a wall or a tall thing, seen from where it may stand. */
    outside(from: { x: number; z: number }, to: { x: number; y: number; z: number }, r: number) {
      const by = { x: 0, z: 0 }, dx = to.x - from.x, dz = to.z - from.z;
      for (const b of solid) {
        if (b.high < to.y) continue;
        const { enter, leave, side } = meet(b, from.x, from.z, dx, dz, r);
        if (enter < 0 || enter > leave || enter > 1) continue;
        const k = side ? 'x' : 'z', d = (enter - 1) * (side ? dx : dz);
        if (Math.abs(d) > Math.abs(by[k])) by[k] = d;
      }
      return by;
    },
  };
}
export type Flat = ReturnType<typeof buildFlat>;
