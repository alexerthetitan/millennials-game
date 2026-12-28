// M-192: when the film of the Santas ends. Their bodies and their blood lie on the landing until a new game, and Sebi is still over them: he looks
// down the steps at whoever is at the building's door, gets up and runs up the stairs, on his own feet, round whoever stands in his way. He is
// not after anybody: his own game (server/sebi.ts) does not know of it. Pure data and steps, shared by server, pages and tools.
import { HZ } from '../constants.ts';
import { LANDING, STEP, stepHeight, WELL, type Point } from '../level/apartment.ts';
import { STREET } from './story.ts';

/** Where he kneels; `yaw`: atan2 of the way he looks (a pose's own yaw is half a turn on). Seconds: he looks up, gets up, sets off; the clip's length (tools/santas/feast.ts). */
export const FEAST = { x: LANDING.x + 1.5, z: LANDING.z + 1.72, yaw: 118 * Math.PI / 180, looks: .9, rises: 2.9, runs: 3.55, fades: 3.5, long: 3.9 } as const;
/** The eyes of whoever opened the door. */
export const DOOR_EYES = { x: STREET.x - .5, y: STREET.y + 1.6, z: STREET.z } as const;
/** `hurry`: somebody this near (m) has him up at once, once he has seen them. `room`: metres he keeps from people, less and less if he finds no way, and after `waits` seconds none: the way up opens when he is gone. */
const RUN = { speed: 3.4, starts: .45, hurry: 1.7, near: .3, room: [.6, .48, .38], waits: 4, turn: 9 } as const;

/** His way: over the landing, the flight up, round the half-landing, and up the next flight until the one above hides him. `y`: metres up there. */
const north = LANDING.z + .72, south = WELL.middle + .74, bend = WELL.x + WELL.run;
export const ROUTE: readonly (Point & { y: number })[] = [
  { x: WELL.x - .28, z: WELL.middle + .3, y: 0 }, { x: WELL.x + .1, z: north, y: 0 }, { x: bend, z: north, y: WELL.rise },
  { x: bend + .45, z: north + .3, y: WELL.rise }, { x: bend + .45, z: south - .3, y: WELL.rise }, { x: bend, z: south, y: WELL.rise }, { x: WELL.x + .35, z: south, y: WELL.storey - .2 },
];
/** How high he is on the way to point `leg`. */
export function feastHeight({ x }: Point, leg: number) {
  const up = Math.min(WELL.rise, Math.max(0, x - WELL.x) * WELL.rise / WELL.run);
  return leg < 1 ? 0 : leg <= 2 ? up : leg < ROUTE.length - 1 ? WELL.rise : WELL.storey - up;
}

/** The step or floor under a foot of his on that way, where the flat's own (level/motion.ts footing) knows only the flights beside the landing. */
export function feastFooting(at: Point, leg: number) {
  if (at.z < WELL.middle || leg < 3) return at.x >= bend && at.z < WELL.middle ? WELL.rise : at.z < WELL.middle ? stepHeight(at) : 0;
  return at.x >= bend ? WELL.rise : WELL.storey + STEP.rise + stepHeight(at);
}

export interface Feast { /** When it began (moved back when he has to hurry). */ since: number; x: number; z: number; yaw: number; leg: number; /** He runs since then. */ runs?: number; speed: number; gone?: true }
export const feast = (since: number): Feast => ({ since, x: FEAST.x, z: FEAST.z, yaw: FEAST.yaw - Math.PI, leg: 0, speed: 0 });

/** On the landing, or in the lane he is in; never into Adiță, who lies along the south side. */
const free = ({ x, z }: Point, leg: number) => leg > 1 || x > LANDING.x + .25 && z > LANDING.z + .25 && (x < WELL.x - .1 ? z < LANDING.z + 2.02 && x < WELL.x + .2 : z < WELL.middle - .2 && x < WELL.x + .5);
const ASIDE = [0, .25, -.25, .5, -.5, .8, -.8, 1.1, -1.1, 1.4, -1.4, 1.75, -1.75];
/** Where in the mouth of the flight up there is most room; nobody there: its middle. */
function gap(people: readonly Point[]) {
  const there = people.filter((p) => p.x > WELL.x - .9 && p.x < WELL.x + 1 && p.z < WELL.middle + .3);
  if (!there.length) return north;
  let best = north, most = -1;
  for (let z = LANDING.z + .27; z < WELL.middle - .2; z += .06) { const least = Math.min(.7, ...there.map((p) => Math.abs(p.z - z))) - .02 * Math.abs(z - north); if (least > most) { most = least; best = z; } }
  return best;
}
/** One tick. `people`: whoever is alive on the stairs. */
export function feastStep(it: Feast, tick: number, people: readonly Point[]) {
  if (it.gone) return;
  const t = (tick - it.since) / HZ;
  if (it.runs === undefined) {
    // He has seen them already: nothing jumps when the wait is cut short.
    if (t >= FEAST.looks + 1.3 && t < FEAST.rises && people.some((p) => Math.hypot(p.x - it.x, p.z - it.z) < RUN.hurry)) it.since = tick - Math.round(FEAST.rises * HZ);
    if (t < FEAST.runs) return;
    it.runs = tick;
  }
  it.speed = Math.min(RUN.speed, it.speed + RUN.speed / RUN.starts / HZ);
  const mouth = gap(people), on = (leg: number) => leg === 1 ? { ...ROUTE[1], z: mouth } : ROUTE[leg];
  let to: Point = on(it.leg);
  while (Math.hypot(to.x - it.x, to.z - it.z) < RUN.near || it.leg === 2 && it.x > to.x - .1 || it.leg === ROUTE.length - 1 && it.x < to.x + .1) {
    if (++it.leg >= ROUTE.length) { it.leg = ROUTE.length - 1; it.gone = true; return; }
    to = on(it.leg);
  }
  const way = Math.atan2(to.x - it.x, to.z - it.z), far = it.speed / HZ, near = people.filter((p) => Math.hypot(p.x - it.x, p.z - it.z) < 1.6 && it.leg <= 2);
  const late = (tick - it.runs) / HZ - RUN.waits, room = late < 0 ? RUN.room : late < 2 ? [.28] : [.12, 0];
  for (const [n, keep] of room.entries()) for (const off of ASIDE) {
    // With much room only a small way round: past somebody closely is better than back and forth before them.
    if (late < 0 && Math.abs(off) > .6 + .5 * n) continue;
    const at = { x: it.x + Math.sin(way + off) * far, z: it.z + Math.cos(way + off) * far };
    if (!free(at, it.leg) || near.some((p) => { const d = Math.hypot(p.x - at.x, p.z - at.z); return d < keep && d < Math.hypot(p.x - it.x, p.z - it.z) + .001; })) continue;
    it.x = at.x; it.z = at.z;
    const d = Math.atan2(-Math.sin(way + off - it.yaw), -Math.cos(way + off - it.yaw)), most = RUN.turn / HZ;
    it.yaw += Math.max(-most, Math.min(most, d));

    return;
  }
  it.speed = 0;
}
