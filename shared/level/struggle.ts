// M-128: where the short struggle is played. He may catch them anywhere, so the server looks for the nearest floor with room for both of
// them and for the camera beside them, in one room and with nothing between; every screen goes by what it found.
import type { ChaseView, Stand } from '../chases.ts';
import { HZ } from '../constants.ts';
import { inRed, onStairs, roomAt, rooms, type Point, type RoomId } from './apartment.ts';
import { blocked, freeAlong, freeNear } from './motion.ts';

/** From the middle: he stands this far ahead, they this far behind (his filmed grip, the clips Pull_* and PullVictim). */
const HIS = .45, THEIRS = .7;
/** Floor they need ahead and behind, first all of it (he drags them off, they stumble away), then as little as will do; and how far off
 *  the camera stands: at best, and at least. */
const WHOLE = { ahead: 1.8, behind: 1.9 }, SHORT = { ahead: 1.2, behind: 1 }, FAR = 2.4, NEAR = 1.4;
const STEP = .3, REACH = 5, EDGE = .12;
/** Inside one of its walls' rectangles: roomAt() names a room for any point, also for one outside the flat. */
export const within = (at: Point, room: RoomId) => inRed(at) || !!rooms.find((r) => r.id === room)?.areas.some((a) => at.x >= a.x && at.x <= a.x + a.w && at.z >= a.z && at.z <= a.z + a.d);
const forward = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

export function struggling({ x, z, yaw }: Pick<Stand, 'x' | 'z' | 'yaw'>) {
  const f = forward(yaw), at = (d: number) => ({ x: x + f.x * d, z: z + f.z * d, yaw });
  return { sebi: at(HIS), victim: at(-THEIRS) };
}
/** Metres the two of them have gone his way, by how far they have got (-1 to 2); dragged off (on little floor); and torn loose. */
const WENT = [.5, 0, -.35, -.4], DRAGGED = 1.45, BIT = .8, AWAY = -.55;
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
/** How far they have got after this press (0 to 3, they begin at 1): a hit takes them on, a miss back. */
export const farther = (far: number, hit: boolean) => hit ? Math.min(3, far + 1) : Math.max(0, Math.min(2, far) - 1);
function pulled(marks: ChaseView['marks'], tick: number) {
  let went = 0, far = 1;
  for (const { hit, said, at } of marks ?? []) if (hit !== undefined) { far = farther(far, hit); went += (WENT[far] - went) * smooth((tick - (said ?? at)) / HZ / .6); }
  return went;
}
/** Where the camera looks for them, metres his way: each part goes on from where the one before it ended. */
export function gone(it: ChaseView, tick: number) {
  if (it.part === 'held') return pulled(it.marks, tick);
  const from = pulled(it.before, it.at), t = Math.max(0, (tick - it.at) / HZ), short = it.stand?.short;
  return it.part === 'taken' ? from + ((short ? BIT : DRAGGED) - from) * smooth(t / 1.7) : from + ((short ? WENT[3] : AWAY) - from) * smooth(t / .9);
}
/** Where the camera stands, and what it looks at: the middle between the two. `went`: metres they have gone his way; it goes half of it
 *  and turns after them for the rest, so that it needs less floor than they do (`still`: all of it). */
export function struggleEye({ x, z, yaw, side, far, still }: Stand, went = 0) {
  const f = forward(yaw), mid = (HIS - THEIRS) / 2, on = (d: number) => ({ x: x + f.x * (mid + d), z: z + f.z * (mid + d) }), off = forward(yaw - side * Math.PI / 2);
  const to = on(went), from = on(still ? 0 : went / 2);
  return { x: from.x + off.x * far, z: from.z + off.z * far, tx: to.x, tz: to.z };
}

/** Just inside the front door: on the landing there is no room for it. */
const INSIDE = { x: 8, z: 9 };
/** The picture is free of walls from one end of it to the other: every place it is taken from, and everything between that and them. */
export function clear(stand: Stand) {
  return [stand.short ? WENT[3] : AWAY, 0, WENT[0], stand.short ? BIT : DRAGGED].every((went) => {
    const { x, z, tx, tz } = struggleEye(stand, went);
    return [[EDGE, 0], [-EDGE, 0], [0, EDGE], [0, -EDGE]].every(([dx, dz]) => within({ x: x + dx, z: z + dz }, stand.room))
      && Array.from({ length: 20 }, (_, i) => i / 20).every((k) => within({ x: x + (tx - x) * k, z: z + (tz - z) * k }, stand.room));
  });
}
export function struggleAt(at: Point, closed: string[]): Stand {
  const near = onStairs(at) ? INSIDE : at;
  const here = within(near, roomAt(near)) ? roomAt(near) : undefined;
  return here && (standIn(near, closed, WHOLE, here) || standIn(near, closed, SHORT, here)) || standIn(near, closed, SHORT) || { ...freeNear(near, closed), yaw: 0, room: roomAt(freeNear(near, closed)), side: 1, far: NEAR, short: true, still: true };
}
/** `only`: in this room. */
function standIn(near: Point, closed: string[], floor: typeof WHOLE, only?: RoomId): Stand | undefined {
  const red = inRed(near);
  let best: Stand | undefined, most = 0;
  const tries: Point[] = [];
  for (let x = -REACH; x <= REACH; x += STEP) for (let z = -REACH; z <= REACH; z += STEP) tries.push({ x: near.x + x, z: near.z + z });
  tries.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
  for (const at of tries) {
    if (inRed(at) !== red || onStairs(at) || blocked(at, closed)) continue;
    const room = roomAt(at);
    // Next door, not behind a shut door.
    if ((only ? room !== only : closed.includes(room)) || !within(at, room)) continue;
    for (let i = 0; i < 8; i++) {
      const yaw = i * Math.PI / 4;
      if (freeAlong(at, yaw, floor.ahead, closed) < floor.ahead || freeAlong(at, yaw + Math.PI, floor.behind, closed) < floor.behind) continue;
      // (Their faces are on his right.)
      for (const side of [1] as const) {
        const stand = { x: at.x, z: at.z, yaw, room, side, far: FAR }, eye = struggleEye(stand), far = freeAlong({ x: eye.tx, z: eye.tz }, yaw - side * Math.PI / 2, FAR, closed);
        const seen = struggleEye({ ...stand, far });
        if (far <= most || [seen, struggling(stand).sebi, struggling(stand).victim].some((p) => roomAt(p) !== room || !within(p, room))) continue;
        const whole: Stand = { ...stand, far: Math.round(far * 100) / 100, ...floor === SHORT ? { short: true } : {} }, still: Stand = { ...whole, still: true };
        const it = clear(whole) ? whole : clear(still) ? still : undefined;
        if (!it) continue;
        best = it;
        most = far;
      }
      if (most >= FAR) return best;
    }
    // Near enough beats a little more room further off.
    if (best && most >= NEAR) return best;
  }
  return best && (!only || most >= NEAR) ? best : undefined;
}
