// M-128: where the short struggle on his shoulder is played (players/shouldered.ts), and its camera. He may catch them anywhere, so the server
// looks for the nearest floor where he can take them up, walk off with them and lose them, with room for the camera beside them; every screen
// goes by what it found. Nothing of the clips is loaded here: how far he gets is worked out from the presses, for the server and the camera too.
import { CHASE, type ChaseView, type Stand } from '../chases.ts';
import { TICK_MS } from '../constants.ts';
import { carriedOn, LIFTED } from '../players/carrying.ts';
import { onStairs, roomAt, type Point } from './apartment.ts';
import { along, clearPath, HEAD, within } from './clearance.ts';
import { FEET, FEET_OFF, HELD, LOOSE, TAKEN } from './shoulderpath.ts';
import { PLACES } from './shoulderplaces.ts';
import { blocked, freeNear, onCase } from './motion.ts';

/** The second of the lift the scene begins at: he is bending down to them. */
export const BEGINS = .3;
/** Thrown back in quick steps; nearly over on one leg: seconds of each clip, how fast it is played, and where it takes him (metres to his
 *  left and ahead; tests/m128-chase.test.ts holds it to the clips). */
export const REELS = [{ long: .7, rate: .8, left: .13, ahead: -.65 }, { long: 1.3, rate: 1.15, left: -.27, ahead: .89 }] as const;
/** Seconds in which the walk stops and a stagger comes in, and goes out into the walk again. */
const IN = .16, OUT = .3;
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };

/** Seconds from the press to the knee in his chest: the leg is drawn back by then, and he staggers from there. */
export const LANDS = .11;
/** The last ring missed, and only that one: so long after it one more knee gets them off. */
const SLIPS = .24;
export interface Told { /** Seconds since the scene began. */ t: number; /** Each ring: when it began to close, and how it went and when (a hit: when the knee lands). */ rings: readonly { from: number; hit?: boolean; at?: number; /** No press: every page knows of it beforehand. */ sure?: true }[]; /** The hit that freed them. */ loose?: number }
/** The scene as seconds and presses. `t`: seconds since it began. */
export function told(it: ChaseView, t: number): Told {
  const s = (tick: number) => (tick - it.since) * TICK_MS / 1000;
  const list = ((it.part === 'held' ? it.marks : it.before) ?? []).map(({ at, from, hit, said }) => ({ from: s(from ?? at - CHASE.lead), hit, at: hit === undefined ? undefined : s(said ?? at) + (hit ? LANDS : 0) }));
  // The last press frees them there and then, not when the part is over. (The last one missed, and only that one: they slip off after it.)
  const last = list.at(-1), late = it.part === 'loose' && !last?.hit, loose = late ? s(it.at) + SLIPS : last?.hit ? last.at : undefined;
  return { t, rings: late ? [...list, { from: s(it.at), hit: true, at: loose, sure: true }] : list, loose };
}
const halted = (from: number, till: number, t: number) => Math.min(smooth((t - from) / IN), till === Infinity ? 1 : 1 - smooth((t - till + OUT) / OUT));
/** The second of the carry he is at, and each stagger so far: which, how long ago, and how much of him is in it. He stands while one lasts
 *  and goes on out of it; one may come into the one before. */
export function pacing({ t, rings, loose }: Told) {
  let n = 0, c = BEGINS;
  const reels = rings.flatMap(({ hit, at }) => {
    if (!hit || at === undefined || t < at) return [];
    const kind = at === loose ? 0 : n++ % REELS.length, till = at === loose ? Infinity : at + REELS[kind].long / REELS[kind].rate;
    return [{ kind, at, till, since: t - at, weight: halted(at, till, t) }];
  });
  if (!reels.length) return { c: c + t, reels };
  const pace = (when: number) => 1 - reels.reduce((most, { at, till }) => Math.max(most, halted(at, till, when)), 0);
  for (let at = 0, was = 1; at < t;) { const next = Math.min(t, at + .025), is = pace(next); c += (was + is) / 2 * (next - at); at = next; was = is; }
  return { c, reels };
}

/** From the film's 0 (he stands about there, and looks along the yaw) they stand so far ahead. */
const THEIRS = .55, HIS_LEFT = .38, THEIR_LEFT = .02;
const forward = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
const put = (on: Pick<Stand, 'x' | 'z' | 'yaw'>, left: number, ahead: number) => along(on, [[left, ahead]])[0];
export function shouldering(on: Pick<Stand, 'x' | 'z' | 'yaw'>) {
  return { sebi: { ...put(on, HIS_LEFT, -.2), yaw: on.yaw }, victim: { ...put(on, THEIR_LEFT, THEIRS), yaw: on.yaw } };
}

/** Loose: where he is in the end and where they have run to. */
export const parted = (on: Pick<Stand, 'x' | 'z' | 'yaw'>) => ({ sebi: { ...put(on, .4, .7), yaw: on.yaw }, victim: { ...put(on, .2, 2.4), yaw: on.yaw } });

/** Metres ahead where the picture's middle is, from their grip to where they run. */
const MIDDLE = .3, AFTER = .7;
/** Metres he has got with them. The camera goes along with it. */
export function gone(it: ChaseView, tick: number) {
  const story = told(it, (tick - it.since) * TICK_MS / 1000), { c, reels } = pacing(story), from = { x: 0, z: 0, yaw: Math.PI };
  const walked = carriedOn(from, Math.max(LIFTED, c)).z, steps = reels.reduce((sum, { kind, since }) => sum + REELS[kind].ahead * smooth(since * REELS[kind].rate / REELS[kind].long), 0);
  return walked + steps + (story.loose === undefined ? 0 : AFTER * smooth((story.t - story.loose - .2) / 1.1));
}
/** The camera's angle from straight ahead of him: from his side the hand that holds them is behind their thigh, and his arm ends in a stump. */
export const ASIDE = 40 / 180 * Math.PI;
/** Metres the camera goes back while they jump off, or their head leaves the picture. */
const BACKS = .5;
/** How far it has gone back. */
export const backing = (it: ChaseView, tick: number) => { const { t, loose } = told(it, (tick - it.since) * TICK_MS / 1000); return loose === undefined ? 0 : smooth((t - loose + .1) / .4); };
/** Where the camera stands, before him on the side they hang on, and what it looks at: it goes most of the way with them (`still`: none of it).
 *  `off`, 0 to 1: they are getting off, towards it, and it goes back for them. */
export function shoulderEye(on: Stand, went = 0, off = 0) {
  const far = on.far + BACKS * off, way = forward(on.yaw - on.side * (ASIDE + (on.behind ?? 0))), to = put(on, .2, MIDDLE + went), from = put(on, .2, MIDDLE + (on.still ? .45 : went * .8));
  return { x: from.x + way.x * far, z: from.z + way.z * far, tx: to.x, tz: to.z };
}

/** Just inside the front door: on the landing there is no room for it. */
const INSIDE = { x: 8, z: 9 };
/** The camera at best, and at least; it goes over what is no higher than EYE_OVER. */
export const FAR = 2.1, NEAR = 1.5, EYE_OVER = 1.1;
const EDGE = .12;
/** Metres the camera's middle gets to: until he has lost them or not, and by the end. */
const WENT = [[0, 0], [.8, 0], [.8, 1], [1.6, 1]] as const;
/** The picture is free of walls: every place it is taken from, and everything between that and the two of them. */
export function clear(on: Stand, closed: string[]) {
  return WENT.every(([went, off]) => {
    const { x, z, tx, tz } = shoulderEye(on, went, off);
    if (blocked({ x, z }, closed, HEAD, EYE_OVER) || ![[EDGE, 0], [-EDGE, 0], [0, EDGE], [0, -EDGE]].every(([dx, dz]) => within({ x: x + dx, z: z + dz }, on.room))) return false;
    return [-.55, 0, .55].every((beside) => { const to = put(on, .2, MIDDLE + went + beside); return Array.from({ length: 16 }, (_, i) => i / 16).every((k) => !blocked({ x: x + (to.x - x) * k, z: z + (to.z - z) * k }, closed, .04, EYE_OVER)); }) && within({ x: tx, z: tz }, on.room);
  });
}
/** It fits there, with the doors as they are now: heads and hands over low furniture, feet not, and nobody on the fallen bookcase.
 *  (`short`: no room where they
 *  are said to stand afterwards; the way they run in the picture is free all the same.) */
export const fits = (on: Stand, closed: string[]) => [...Object.values(shouldering(on)), ...on.short ? [] : Object.values(parted(on))].every((p) => !blocked(p, closed)) && Object.values(shouldering(on)).every((p) => within(p, on.room))
  && clearPath(on, HELD, closed, on.room) && clearPath(on, FEET, closed, undefined, 0) && clearPath(on, TAKEN, closed) && clearPath(on, LOOSE, closed) && clearPath(on, FEET_OFF, closed, undefined, 0)
  && along(on, FEET).every((p) => !onCase(p, closed)) && clear(on, closed);
/** Where the last picture has them, in metres to his left and ahead. */
const LAST = { sebi: [.25, 1.12], victim: [-.5, 3.1] } as const;
/** Where they are once the picture is over: where it left them, or as far along their way as there is floor; and he where he got up. */
export function freed(on: Stand, closed: string[]) {
  const { sebi, victim } = parted(on), start = put(on, .2, .9), ways = [1, .8, .6, .4, .2, 0].map((k) => ({ x: start.x + (victim.x - start.x) * k, z: start.z + (victim.z - start.z) * k }));
  const free = (p: Point) => within(p) && !blocked(p, closed), last = put(on, ...LAST.victim), his = put(on, ...LAST.sebi);
  // (Nothing between that and the start of their way: not through a wall into the next room.)
  const there = Array.from({ length: 13 }, (_, i) => i / 12).every((k) => free({ x: start.x + (last.x - start.x) * k, z: start.z + (last.z - start.z) * k }));
  const at = there ? last : ways.find(free) ?? freeNear(start, closed);
  return { sebi: { ...there && free(his) ? his : freeNear(sebi, closed), yaw: on.yaw }, victim: { ...at, yaw: on.yaw } };
}
/** The nearest of the places that were looked for beforehand (tools/level/shoulder.ts): in their room, else in another one, behind a shut door only if nothing else is left. */
export function shoulderAt(at: Point, closed: string[]): Stand {
  const near = onStairs(at) ? INSIDE : at, room = roomAt(near), far = (on: Stand) => Math.hypot(on.x - near.x, on.z - near.z) + (on.room === room ? 0 : closed.includes(on.room) ? 40 : 20);
  const all = [...PLACES].sort((a, b) => far(a) - far(b));
  return all.find((on) => fits(on, closed)) ?? all[0];
}
