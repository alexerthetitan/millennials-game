// M-128: where the short struggle is played. He may catch them anywhere, so the server looks for the nearest floor with room for both of
// them and for the camera beside them, in one room and with nothing between; every screen goes by what it found.
import type { ChaseView, Stand } from '../chases.ts';
import { HZ } from '../constants.ts';
import { inRed, onStairs, roomAt, type Point, type RoomId } from './apartment.ts';
import { along, clearPath, HEAD, within, type Path } from './clearance.ts';
import { blocked, freeAlong, freeNear } from './motion.ts';

/** From the middle: he stands this far ahead, they this far behind (his filmed grip, the clips Pull_* and PullVictim). */
const HIS = .45, THEIRS = .7;
/** Floor they need ahead and behind, first all of it (he drags them off, they stumble away), then as little as will do; and how far off
 *  the camera stands: at best, and at least. */
const WHOLE = { ahead: 1.8, behind: 1.9 }, SHORT = { ahead: 1.2, behind: 1 }, FAR = 1.7, NEAR = 1.4;
/** The camera goes over what is no higher than this: a counter too. */
const EYE_OVER = 1.1;
const STEP = .3, REACH = 5, EDGE = .12;
/** Where heads and hands get to until he has gone as far as on little floor, and after that; metres to his left and ahead of the middle.
 *  Bent forward, his are half a metre before his feet as he drags them off, and the player's head comes round beside him. Taken from the
 *  clips (pathOf and thin in tests/clip-path.ts; tests/m128-chase.test.ts holds both of them to it), and the player's own as they stumble back. */
const REACHED = [
  [[0.32, 1.03], [-0.26, 0.94], [-0.40, 1.04], [-0.12, -0.76], [0.24, 0.97], [-0.26, -0.64], [-0.37, -0.29], [-0.26, 1.06], [-0.41, 1.17], [-0.40, 1.52], [-0.25, 1.43], [-0.33, -0.57], [-0.40, 0.93], [0.32, 1.13], [-0.36, -0.46], [-0.45, -0.19], [-0.65, 0.23], [-0.27, 1.18], [-0.18, -0.72], [-0.42, 1.31], [-0.27, 1.29], [-0.42, 1.42], [-0.67, 0.37], [0.28, 1.27], [-0.36, -0.37], [-0.41, 1.60], [-0.26, 1.52], [-0.57, -0.02], [-0.25, 0.86], [-0.26, 1.36], [0.22, 1.45], [0.16, 1.56], [0.09, 1.67], [-0.53, -0.12], [-0.61, 0.02], [-0.63, 0.08], [-0.63, 0.13], [0.25, 1.35], [-0.61, 0.23], [-0.35, -0.54], [-0.71, 0.42], [-0.48, -0.20], [0.21, 0.90], [-0.39, 0.89], [0.26, 0.99], [0.33, 1.00], [-0.26, 0.97], [-0.41, 1.09], [-0.41, 1.22], [0.28, 1.23], [-0.63, 0.32], [-0.56, -0.07], [-0.26, 1.10], [0.33, 1.03], [-0.27, 1.20], [-0.41, 1.34], [-0.17, -0.68], [-0.31, -0.60], [-0.59, -0.02], [.2, -1.05]],
  [[-0.12, 1.99], [-0.42, 1.69], [-0.27, 1.63], [-0.46, 1.82], [-0.30, 1.75], [-0.07, 1.87], [-0.48, 1.92], [-0.32, 1.85], [-0.74, 0.47], [0.03, 1.76], [-0.81, 0.53], [-0.44, 1.75], [-0.26, 1.56], [-0.85, 0.66], [-0.88, 0.74], [-0.89, 0.82], [-0.84, 0.59], [-0.29, 1.69], [-0.11, 1.92], [-0.14, 2.02], [-0.40, 1.60], [-0.02, 1.81], [-0.48, 1.96], [-0.33, 1.89], [-0.88, 0.67], [-0.91, 0.75], [-0.92, 0.83], [.36, -1.9]],
] as const;
const PATHS: Record<'whole' | 'short', Path> = { short: REACHED[0], whole: REACHED.flat() };
const forward = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

export function struggling({ x, z, yaw }: Pick<Stand, 'x' | 'z' | 'yaw'>) {
  const f = forward(yaw), at = (d: number) => ({ x: x + f.x * d, z: z + f.z * d, yaw });
  return { sebi: at(HIS), victim: at(-THEIRS) };
}
/** Metres the two of them have gone his way, by how far they have got (-1 to 2); dragged off (on little floor); and torn loose. */
const WENT = [.5, 0, -.35, -.4], DRAGGED = 1.2, BIT = .8, AWAY = -.3;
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
/** Here the hall has room for it with every door shut. */
const HALL = { x: 5.67, z: 5.62 };
/** His face and theirs, held and at the end of the drag (on the whole floor, on little of it): nothing may stand between them and the camera. */
const FACES = { held: [[-.3, .98], [-.36, -.4]], whole: [[-.3, 1.95], [-.88, .74]], short: [[-.35, 1.57], [-.72, .42]] } as const;
const sees = (eye: Point, at: Point, closed: string[]) => Array.from({ length: 24 }, (_, i) => i / 24).every((k) => !blocked({ x: eye.x + (at.x - eye.x) * k, z: eye.z + (at.z - eye.z) * k }, closed, .06, EYE_OVER));
/** The picture is free of walls from one end of it to the other: every place it is taken from, and everything between that and them. */
export function clear(stand: Stand, closed: string[]) {
  const from = stand.short ? WENT[3] : AWAY, to = stand.short ? BIT : DRAGGED;
  return Array.from({ length: 9 }, (_, i) => from + (to - from) * i / 8).every((went) => {
    const { x, z, tx, tz } = struggleEye(stand, went), end = FACES[stand.short ? 'short' : 'whole'], k = Math.max(0, went / to);
    if (along(stand, FACES.held.map(([left, ahead], i) => [left + (end[i][0] - left) * k, ahead + (end[i][1] - ahead) * k] as const)).some((p) => !sees({ x, z }, p, closed))) return false;
    // (A wall that stands inside the hall's rectangle is a solid, not an edge.)
    if (blocked({ x, z }, closed, HEAD, EYE_OVER)) return false;
    return [[EDGE, 0], [-EDGE, 0], [0, EDGE], [0, -EDGE]].every(([dx, dz]) => within({ x: x + dx, z: z + dz }, stand.room))
      && Array.from({ length: 20 }, (_, i) => i / 20).every((k) => { const p = { x: x + (tx - x) * k, z: z + (tz - z) * k }; return within(p, stand.room) && !blocked(p, closed, .02, EYE_OVER); });
  });
}
export function struggleAt(at: Point, closed: string[]): Stand {
  const near = onStairs(at) ? INSIDE : at;
  const here = within(near, roomAt(near)) ? roomAt(near) : undefined;
  return here && (standIn(near, closed, WHOLE, here) || standIn(near, closed, SHORT, here) || standIn(here === 'hall' ? HALL : near, closed, SHORT, here, NEAR, STEP / 3)) || standIn(near, closed, WHOLE) || standIn(near, closed, SHORT) || standIn(HALL, closed, SHORT, 'hall', NEAR, STEP / 3) || standIn(near, closed, SHORT, undefined, 0) || { ...freeNear(near, closed), yaw: 0, room: roomAt(freeNear(near, closed)), side: 1, far: NEAR, short: true, still: true };
}
/** `only`: in this room. `least`: metres the camera has. `step`: metres from one try to the next; at a finer one he may also stand between the eight directions. */
function standIn(near: Point, closed: string[], floor: typeof WHOLE, only?: RoomId, least = NEAR, step = STEP): Stand | undefined {
  const red = inRed(near);
  let best: Stand | undefined, most = 0;
  const tries: Point[] = [];
  for (let x = -REACH; x <= REACH; x += step) for (let z = -REACH; z <= REACH; z += step) tries.push({ x: near.x + x, z: near.z + z });
  tries.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
  for (const at of tries) {
    if (inRed(at) !== red || onStairs(at)) continue;
    const room = roomAt(at);
    // Next door, not behind a shut door.
    if ((only ? room !== only : closed.includes(room)) || !within(at, room) || blocked(at, closed)) continue;
    const turns = step < STEP ? 16 : 8;
    for (let i = 0; i < turns; i++) {
      const yaw = i * 2 * Math.PI / turns;
      // Nobody's head or hand in a wall, a pane or anything that stands there.
      if (!clearPath({ ...at, yaw }, floor === SHORT ? PATHS.short : PATHS.whole, closed, room)) continue;
      if (freeAlong(at, yaw, floor.ahead, closed) < floor.ahead || freeAlong(at, yaw + Math.PI, floor.behind, closed) < floor.behind) continue;
      // (Their faces are on his right.)
      for (const side of [1] as const) {
        const stand = { x: at.x, z: at.z, yaw, room, side, far: FAR }, eye = struggleEye(stand), far = freeAlong({ x: eye.tx, z: eye.tz }, yaw - side * Math.PI / 2, FAR, closed, HEAD, EYE_OVER);
        const seen = struggleEye({ ...stand, far });
        if (far <= most || [seen, struggling(stand).sebi, struggling(stand).victim].some((p) => roomAt(p) !== room || !within(p, room))) continue;
        const whole: Stand = { ...stand, far: Math.round(far * 100) / 100, ...floor === SHORT ? { short: true } : {} }, still: Stand = { ...whole, still: true };
        const it = clear(whole, closed) ? whole : clear(still, closed) ? still : undefined;
        if (!it) continue;
        best = it;
        most = far;
      }
      if (most >= FAR) return best;
    }
    // Near enough beats a little more room further off.
    if (best && most >= NEAR) return best;
  }
  return most >= least ? best : undefined;
}
