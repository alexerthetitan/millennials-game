// M-201: once in the story, from 16 °C on: he has gone, it is quiet, and he tears somebody out of the place they hide in. It is no catch:
// he lets go, stands a moment, and is after them; the place rests, so they have to find another one. When: server/scares.ts ('hiding').
// Where the two clips stand, how they move and the TV's picture of it: here. The bodies: shared/players/catching.ts (the arm pull of M-067, longer).
import { HZ, type Character } from '../shared/constants.ts';
import { roomAt, type Point } from '../shared/level/apartment.ts';
import { fromNook, nookOf } from '../shared/level/hiding.ts';
import { blocked, spotRoom } from '../shared/level/motion.ts';
import { FLING } from '../shared/players/fling.ts';
import type { FlungView, Intent, Strike } from '../shared/protocol.ts';
import { find } from './takes.ts';

export interface Fling { who: Character; strike: Strike & { kind: 'pull' }; view: FlungView }

/** How the two go in the clips, by the clips' own seconds: metres along his way and to its right from the middle (tools: the hips of Pull_* and PullVictim). */
const THEIRS = [[.6, -.77, -.05], [1.4, -.74, -.04], [1.7, -.57, -.05], [2, -.31, -.13], [2.5, .13, -.34]] as const;
const HIS = [[.6, .3, .12], [1, .09, .19], [1.4, .26, .18], [1.7, .37, .1], [2, .57, .01], [2.5, .89, -.05]] as const;
/** Clear floor from where they come out: to his back at the end of it. */
const END = FLING.out / HZ, LONG = 1.6, STEP = .05;

function along(path: readonly (readonly [number, number, number])[], since: number) {
  const t = Math.min(FLING.clip.to, FLING.clip.from + since * FLING.clip.rate);
  const i = Math.max(0, path.findLastIndex(([at]) => at <= t)), a = path[i], b = path[Math.min(path.length - 1, i + 1)], k = b === a ? 0 : (t - a[0]) / (b[0] - a[0]);
  return { on: a[1] + (b[1] - a[1]) * k, right: a[2] + (b[2] - a[2]) * k };
}
/** Where one of them stands `t` seconds in. */
function stands(on: Intent, path: typeof THEIRS | typeof HIS, t: number): Point {
  const p = along(path, t), sin = Math.sin(on.yaw), cos = Math.cos(on.yaw);
  // (A clip looks along its z; its x is then to the left of whoever walks that way.)
  return { x: on.x - sin * p.on - cos * p.right, z: on.z - cos * p.on + sin * p.right };
}
export const places = (on: Intent, t: number) => ({ theirs: stands(on, THEIRS, t), his: stands(on, HIS, t) });

/** The way he pulls them out of `spot`: as straight as there is floor for it. None: not from there. */
export function wayOut(spot: string, closed: string[]): Intent | undefined {
  const nook = nookOf(spot);
  if (!nook) return undefined;
  let best: Intent | undefined, least = Infinity;
  for (const past of [.3, .4, .5, .6]) for (let turn = -90; turn <= 90; turn += 15) {
    const cost = Math.abs(turn) + past * 10;
    if (cost >= least) continue;
    const from = fromNook(nook, nook.side, nook.out + past), yaw = nook.turn + Math.PI + turn * Math.PI / 180, on = { x: from.x - Math.sin(yaw) * .77, z: from.z - Math.cos(yaw) * .77, yaw };
    const free = (p: Point) => !blocked(p, closed) && roomAt(p) === spotRoom.get(spot);
    let clear = true;
    for (let d = 0; clear && d <= LONG; d += STEP) clear = free({ x: from.x - Math.sin(yaw) * d, z: from.z - Math.cos(yaw) * d });
    // (The last bit swings them a little aside: where there is a wall they stay before it.)
    if (!clear || !free(places(on, END).his) || !free(places(on, END * .6).theirs)) continue;
    // (He begins with his back to something: only where there is no better way.)
    const all = cost + (free(places(on, 0).his) ? 0 : 200);
    if (all < least) { best = on; least = all; }
  }
  return best;
}

/** Somebody stands where the two of them go. */
export const inWay = (at: Point, on: Intent) => [0, .3, .6, END].some((t) => Object.values(places(on, t)).some((p) => Math.hypot(p.x - at.x, p.z - at.z) < .7));

export function fling(who: Character, spot: string, closed: string[], now: number, eyes: Character[] = []): Fling | undefined {
  const on = wayOut(spot, closed), room = spotRoom.get(spot);
  if (!on || !room) return undefined;
  const { his, theirs } = places(on, .3), mid = { x: (his.x + theirs.x) / 2, z: (his.z + theirs.z) / 2 };
  const from = find({ room, closed, y: 1.4, who: [his, theirs], of: mid, near: 1.5, far: 2.6, apart: [his, theirs], way: [his, places(on, END).his, places(on, END).theirs],
    see: [{ ...his, y: 1.6 }, { ...theirs, y: 1.5, w: 2 }, { ...mid, y: .7 }] });
  return { who, strike: { kind: 'pull', ...on, out: true }, view: { who, tick: now, until: now + FLING.out, yaw: on.yaw, ...(eyes.length ? { eyes } : {}), film: { room, since: now, until: now + FLING.film, from, to: from } } };
}
