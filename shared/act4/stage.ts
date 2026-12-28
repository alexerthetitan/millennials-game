// M-166: where chase 8 is in the stairwell, and its cameras. Two shots, each one filmed scene (tools/moves/stairs): up the lower flight, and up the
// upper one onto the landing. In a scene's own metres both look along +z up the flight, z 0 is the edge of the landing above it, x to their left.
import { HZ } from '../constants.ts';
import { DANGER, type ChaseView } from '../chases.ts';
import { LANDING, STEP, WELL, type RoomId } from '../level/apartment.ts';
import { BLACK, type Act4Chase } from './chases.ts';
import { createClock } from './clock.ts';

const HALF = (WELL.middle - LANDING.z) / 2;
/** The lower flight goes up to the half-landing, the upper one comes back to the landing: both along the middle of their half. */
export const SHOTS = {
  lower: { x: WELL.x + WELL.run, z: WELL.middle - HALF - .035, yaw: -Math.PI / 2, y: WELL.rise },
  upper: { x: WELL.x, z: WELL.middle + HALF + .035, yaw: Math.PI / 2, y: 0 },
} as const;
export type ShotName = keyof typeof SHOTS;
/** Where the server has them meanwhile: on the landing. */
export const PLACES = { you: { x: 9.2, z: 12.4, yaw: Math.PI / 2 }, him: { x: 9.2, z: 11.2, yaw: Math.PI / 2 } } as const;
export const act4 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: Act4Chase } => it.id === 'stairs';
export const shotNow = (part: string): ShotName => ['run', 'choose', 'dark', 'still', 'past', 'found'].includes(part) ? 'lower' : 'upper';
/** The end of it: black. */
export const stairsBlack = (it: ChaseView | undefined, tick: number) => !!it && act4(it) && tick - it.at >= (BLACK[it.part] ?? Infinity);
/** The lamp's button on the half-landing's wall, in the lower scene's metres, and when on its clock their palm is on it (tools/moves/stairs/dark.ts). */
export const BUTTON = { x: .698, y: 1.12, z: 1, at: 1.42, dark: .3, faces: .4, bodies: .3 } as const;
/** What light is left on the wall behind them then, in the same metres (linear colour: about 15 of 255 on the TV). */
export const SPILL = { z: [-2, 1.17], y: [-.6, 1.5], colour: [.0115, .0165, .0135] } as const;
const clock = createClock();
/** The stairwell's lamp in this chase: its timer waits, only LIGHT puts it out. */
export function stairsLamp(it: ChaseView | undefined, tick: number) {
  if (!it || !act4(it)) return undefined;
  const at = clock(it);
  return at && (at.clip === 'StairsDark' || at.clip === 'StairsFound') && at.from + (tick - it.at) / HZ >= BUTTON.at ? BUTTON.dark : 1;
}

/** How much of their light the two bodies keep while it is out: as dark as the walls. */
export const stairsDim = (state: { tick: number; moment?: { kind: string } }) => state.moment?.kind === 'chase' && stairsLamp(state.moment as ChaseView, state.tick) === BUTTON.dark ? BUTTON.bodies : 1;

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
const LAND: Spot = [.5, .62, 2.3];
/** Out over the other flight, low, beside them: every shoe and every step's edge is in the picture. */
const BESIDE: Spot = [-1.95, -1.02, -1.75];
/** On the landing before their face: he comes up behind it, along the wall, and the hand comes in from above. */
const FACE: Spot = [-.1, 1.1, 1.85];
/** The first UP missed (by the clock its ring goes by: the server says so later): a cut to here, from above, he comes up the steps behind them with his head over theirs. */
const HIGH: Spot = [.6, 1.3, 1.9];
const CORNER: Spot = [-1.8, 1.6, 1.05];
const EYES: Record<string, Eye> = {
  // From the side: they run past, up the flight, the camera turns after them.
  run: { key: 'lower', at: BESIDE, to: [0, -.75, -2.6], fov: 62, end: { over: .4, to: [0, -.6, -2.2] } },
  choose: { key: 'lower', at: BESIDE, to: [0, -.6, -2.2], fov: 62, end: { over: 1, at: [-1.95, -1.1, -1.45], to: [0, .1, -.95], fov: 60 } },
  // LIGHT: on the half-landing, across from the button and the corner they stand in; he comes up into the picture, and goes out of it past the camera.
  dark: { key: 'lower:corner', at: CORNER, to: [.1, .95, 0], fov: 56 },
  still: { key: 'lower:corner', at: CORNER, to: [.1, .95, 0], fov: 56, end: { after: .4, over: 1.8, to: [.12, 1.14, .5], fov: 50 } },
  past: { key: 'lower:corner', at: CORNER, to: [.12, 1.14, .5], fov: 50, end: { after: .5, over: 1.2, to: [.4, .85, .8], fov: 36 } },
  found: { key: 'lower:corner', at: CORNER, to: [.12, 1.14, .5], fov: 50, end: { over: .5, to: [.2, 1.08, .6], fov: 44 } },
  // Low on the landing, over its edge: they run up at it, trip, and are past it or down before it.
  flight: { key: 'upper', at: LAND, to: [-.02, .25, 0], fov: 52 },
  trip: { key: 'upper', at: LAND, to: [-.02, .25, 0], fov: 52, end: { over: .6, to: [0, .2, .2], fov: 48 } },
  missed: { key: 'upper:high', at: HIGH, to: [-.05, .45, .2], fov: 44 },
  // Past the camera, and it stays on whoever comes after them.
  over: { key: 'upper', at: LAND, to: [0, .2, .2], fov: 48, end: { after: .15, over: .75, to: [0, 1.2, 0], fov: 52 } },
  // Closer to their face while they are down; he comes nearer behind it all the time.
  down: { key: 'upper:high', at: HIGH, to: [-.05, .45, .2], fov: 44, end: { over: .85, at: FACE, to: [.05, .66, .1], fov: 44 } },
  // Up in time: low on the landing again, they come past it, and his fist closes on nothing behind them.
  flee: { key: 'upper:up', at: LAND, to: [-.06, .62, .2], fov: 54, end: { after: .15, over: .55, to: [.06, 1.05, .3], fov: 58 } },
  taken: { key: 'upper:high', at: FACE, to: [.05, .66, .1], fov: 44 },
};
/** How high the steps are there: the tread under them. */
export function treadAt(shot: ShotName, x: number) { const { y } = SHOTS[shot], past = shot === 'upper' ? x - WELL.x : SHOTS.lower.x - x; return y - (past <= 0 ? 0 : Math.min(WELL.rise, STEP.rise * Math.ceil(past / STEP.run))); }
/** From a scene's own metres to the building's. */
export function inWell(shot: ShotName, x: number, z: number) { const { yaw, ...at } = SHOTS[shot], a = yaw - Math.PI, c = Math.cos(a), s = Math.sin(a); return { x: at.x + x * c + z * s, z: at.z - x * s + z * c }; }
export function stairsEye(it: ChaseView, tick = it.at) {
  const { key, at, to, fov, end } = EYES[it.part === 'trip' && it.marks?.some((mark) => mark.hit === false || mark.hit === undefined && tick > mark.at + DANGER.stairs.window + (it.eased ?? 0)) ? 'missed' : it.part] ?? EYES.flight, u = end ? Math.max(0, Math.min(1, ((tick - it.at) / HZ - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const shot = shotNow(it.part), { y } = SHOTS[shot], [ex, ey, ez] = at.map((v, i) => mix(v, end?.at?.[i])), [ax, ay, az] = to.map((v, i) => mix(v, end?.to?.[i])), eye = inWell(shot, ex, ez), aim = inWell(shot, ax, az);
  return { feed: 'hall' as RoomId, key: 'stairs:' + key, x: eye.x, y: ey + y, z: eye.z, tx: aim.x, ty: ay + y, tz: aim.z, fov: mix(fov, end?.fov), ...stairsLamp(it, tick) === BUTTON.dark ? { light: BUTTON.faces } : {} };
}
