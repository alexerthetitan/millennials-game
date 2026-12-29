// M-197: the finale with the thermostat in hand: which clip each part shows, from which second of it, who is who in it, and the cameras. The poses are
// tools/finale/shots.ts, baked by tools/finale/bake.ts; the rules are chases.ts and act5/fridge/chase.ts. Metres; degrees only in the poses.
import { HZ, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { RoomId } from '../level/apartment.ts';
import { LIES, toRoom } from '../act5/fridge/fall.ts';
import box from './box.json' with { type: 'json' };

/** What the clips are measured from, in the hall and in the kitchen alike. */
export const SPOT = { x: 8, z: 6 } as const;
/** Seconds of each clip. */
export const CLIPS = { Run: 2.3, Left: 1.75, Right: 1.75, Mid: 1.7, Over: 1.75, End: 1.7, Last: 1.75, Back: 1.5, Dodge: 2.35, Grabbed: 2.35,
  Place: 4.1, Door: 3.4, Arm: 3.9, Choked: 2.1, Bursts: 4.6, Under: 4, Found: 1.9, Pull: 4.6, Takes: 2.9, Out: .5 } as const;
export type ClipName = keyof typeof CLIPS;
/** Who is in it besides Sebi: `a` has it, or is alone in the kitchen; `f` it is thrown to, or the friend; `g` whom else it could be thrown to. */
export type Role = 'a' | 'f' | 'g';
export const ROLES: Record<ClipName, readonly Role[]> = { Run: ['a', 'f', 'g'], Left: ['a', 'f', 'g'], Right: ['a', 'f', 'g'], Mid: ['a', 'f', 'g'], Over: ['a', 'f', 'g'], End: ['a', 'f', 'g'], Last: ['a', 'f'], Back: ['a', 'g'], Dodge: ['a'], Grabbed: ['a'],
  Place: ['a'], Door: ['a'], Arm: ['a'], Choked: ['a'], Bursts: ['a', 'f'], Under: ['a', 'f'], Found: ['a'], Pull: ['a', 'f'], Takes: ['a', 'f'], Out: ['a', 'f'] };
/** His hand is at their neck: he has these with each of the four. */
export const HIS_OWN: ReadonlySet<ClipName> = new Set(['Arm', 'Choked']);

type Spot = readonly [x: number, y: number, z: number];
/** Where they put it: on this shelf of the fridge as it stands. */
export const IN_FRIDGE = [8.86, 1.165, 5.595] as const; // (Before the painted inside, act5/fridge/inside.ts: on its lowest shelf.)
/** Where it is in there at that tilt (radians): as the fridge goes over it slides along its shelf, down to what is now the bottom. */
export function inFridge(tilt: number): { at: Spot; turn: readonly [number, number, number, number] } {
  const u = Math.max(0, Math.min(1, (tilt / LIES - .3) / .6)), k = u * u, [x, y, z] = IN_FRIDGE, to = toRoom({ x: x + .2 * k, y, z: z + .02 * k }, tilt);
  return { at: [to.x, to.y, to.z], turn: [0, 0, Math.sin(-tilt / 2), Math.cos(tilt / 2)] };
}
/** It has gone over: it lies there, open, its door on him. */
export const hasFallen = (it: { part: string }) => it.part === 'takes' || it.part === 'out';
interface Eye { key: string; room: RoomId; at: Spot; to: Spot; fov: number; end?: { over: number; at?: Spot; to?: Spot } }
/** From the kitchen's side: they run away from it, one friend on the left, one on the right. */
const RUNS: Eye = { key: 'behind', room: 'hall', at: [8.2, 2.2, 5.5], to: [6, 1, 5.55], fov: 72 };
/** Over their shoulder, back to the kitchen: he is before them, the friends behind him. */
const ROUND: Eye = { key: 'round', room: 'hall', at: [5.45, 1.75, 4.95], to: [6.95, 1.1, 5.75], fov: 66 };
const DOOR: Eye = { key: 'backs', room: 'kitchen', at: [10.75, 1.35, 6.3], to: [8.5, 1.02, 6.18], fov: 50, end: { over: 4, at: [10.35, 1.35, 6.3] } };
const TABLE: Eye = { key: 'table', room: 'kitchen', at: [10.95, .1, 5.95], to: [9.7, .5, 6.08], fov: 52, end: { over: 4, at: [10.88, .1, 5.95] } };
/** Seconds of `Bursts` and `Pull`: their hand goes to the fridge's door; it is open. The picture then is the push's (act5/fridge/stage.ts). */
const OPENS = 2.9, DOOR_OPENS = [3.12, 3.62] as const, OPENING: Eye = { key: 'open', room: 'kitchen', at: [9.33, 1.34, 6.95], to: [9.3, 1.24, 5.9], fov: 70 };
interface Take { clip: ClipName; /** Second of the clip the part begins at. */ from?: number; eye: Eye; /** Another picture from so many seconds of the clip on. */ cut?: { at: number; eye: Eye };
  /** The place in the cast of each role. */ who?: Partial<Record<Role, number>> }
const FIRST = { a: 0, f: 1, g: 2 } as const, SECOND = { a: 0, f: 2, g: 1 } as const, ONE = { a: 0, g: 1 } as const, PAIR = { a: 0, f: 1 } as const;
const AHEAD: Eye = { key: 'ahead', room: 'hall', at: [6.05, 1.45, 5.45], to: [8.6, 1.12, 6.1], fov: 52 };
const FROM_KITCHEN: Eye = { key: 'kitchen', room: 'kitchen', at: [10.55, 1.66, 6.22], to: [8.6, 1.14, 5.98], fov: 56 };
const run = { clip: 'Run', eye: AHEAD, cut: { at: 1.1, eye: RUNS } } as const, FLEE: Eye = { key: 'flees', room: 'hall', at: [7.72, 1.35, 10.05], to: [7.98, .9, 7.4], fov: 50 };
const END: Eye = { ...ROUND, key: 'end', to: [7.2, 1.1, 5.8] };
const SOUTH: Eye = { key: 'left', room: 'hall', at: [5.4, 1.65, 4.75], to: [6.5, 1.1, 6], fov: 66 }, NORTH: Eye = { key: 'right', room: 'hall', at: [5.45, 1.65, 7], to: [6.2, 1.1, 5.2], fov: 66 };
/** In `Run` and the first throws `f` is on the left and `g` on the right, whoever gets it; after that `f` is the new one, `g` whoever threw it. */
type LastPart = string & { readonly last?: true };
export const TAKES: Record<string, Take> = {
  run: { ...run, who: FIRST }, runs: { ...run, from: 23 / HZ, who: FIRST }, duo: { ...run, who: ONE }, duos: { ...run, from: 23 / HZ, who: ONE },
  left: { clip: 'Left', who: FIRST, eye: SOUTH }, right: { clip: 'Right', who: FIRST, eye: NORTH }, right1: { clip: 'Right', who: ONE, eye: NORTH },
  mid: { clip: 'Mid', eye: ROUND, who: SECOND }, mids: { clip: 'Mid', from: 11 / HZ, eye: ROUND, who: SECOND }, pair: { clip: 'Mid', eye: ROUND, who: ONE }, pairs: { clip: 'Mid', from: 11 / HZ, eye: ROUND, who: ONE },
  across: { clip: 'Over', eye: ROUND, who: SECOND }, end: { clip: 'End', eye: END, who: SECOND }, ends: { clip: 'End', from: 11 / HZ, eye: END, who: SECOND }, last: { clip: 'Last', eye: FROM_KITCHEN, who: SECOND, /* (As it flies: from the door, at their face and hands.) */ cut: { at: .85, eye: { key: 'catches', room: 'kitchen', at: [9, 1.4, 6.6], to: [9.42, 1.5, 5.7], fov: 66 } } },
  back: { clip: 'Back', eye: { key: 'back', room: 'hall', at: [5.45, 1.72, 4.95], to: [6.6, 1.25, 5.85], fov: 66 }, who: SECOND }, slip: { clip: 'Dodge', eye: FLEE, who: { a: 0 } },
  place: { clip: 'Place', who: { a: 0 }, eye: { key: 'place', room: 'kitchen', at: [9.28, 2.05, 6.58], to: [8.9, 1.3, 5.3], fov: 70 } },
  bangs: { clip: 'Place', from: 27 / HZ, who: { a: 0 }, eye: { key: 'place', room: 'kitchen', at: [9.28, 2.05, 6.58], to: [8.9, 1.3, 5.3], fov: 70 }, cut: { at: 2.1, eye: { key: 'bangs', room: 'kitchen', at: [10.55, 1.6, 5.75], to: [8.7, 1.12, 6], fov: 58 } } },
  backs: { clip: 'Door', eye: DOOR, who: { a: 0 } }, what: { clip: 'Door', from: 18 / HZ, eye: DOOR, who: { a: 0 } },
  // (From beside their neck: `eyeOf` puts it at its height.)
  arm: { clip: 'Arm', who: { a: 0 }, eye: { key: 'arm', room: 'kitchen', at: [9.7, .04, 6.42], to: [8.55, -.06, 6.08], fov: 48 } }, choked: { clip: 'Choked', who: { a: 0 }, eye: { key: 'arm', room: 'kitchen', at: [9.7, .04, 6.42], to: [8.55, -.06, 6.08], fov: 48 } },
  bursts: { clip: 'Bursts', who: PAIR, eye: { key: 'bursts', room: 'kitchen', at: [11.65, 1.6, 5.35], to: [8.9, .95, 5.75], fov: 62 }, cut: { at: OPENS, eye: OPENING } },
  dives: { clip: 'Under', who: PAIR, eye: TABLE }, table: { clip: 'Under', from: 48 / HZ, who: PAIR, eye: TABLE }, found: { clip: 'Found', who: { a: 0 }, eye: { key: 'found', room: 'kitchen', at: [11.2, .5, 6.03], to: [9.9, .5, 5.98], fov: 66 } },
  pull: { clip: 'Pull', who: PAIR, eye: { key: 'pull', room: 'kitchen', at: [8.75, .95, 6.45], to: [10.3, .55, 5.8], fov: 66 }, cut: { at: 2.2, eye: OPENING } },
  // Over the fallen fridge: into it, and their hands. Then from the front door: they run at the picture, and it is over as they reach it.
  takes: { clip: 'Takes', who: PAIR, eye: { key: 'takes', room: 'kitchen', at: [11, 1.5, 6.72], to: [9.75, .86, 5.75], fov: 57 } },
  out: { clip: 'Out', who: PAIR, eye: { key: 'out', room: 'hall', at: [7.52, 1.35, 10.2], to: [7.95, 1, 6.6], fov: 48 } },
};
/** Their neck at the door, y and z: there he comes through. */
export const NECK = box.neck as unknown as Record<Character, readonly [number, number]>;
export const lastOne = (it: { kind: string; id?: string; part?: string } | undefined): it is ChaseView & { id: 'pass' | 'fridge'; part: LastPart } => it?.kind === 'chase' && (it.id === 'pass' || it.id === 'fridge') && !!it.part && it.part in TAKES;
/** The second of its clip. */
export const secondAt = (it: ChaseView, tick: number) => Math.min(CLIPS[TAKES[it.part].clip] - .001, (TAKES[it.part].from ?? 0) + Math.max(0, tick - it.at) / HZ);
export function lastEye(it: ChaseView, tick = it.at) {
  const take = TAKES[it.part], t = secondAt(it, tick), eye = take.cut && t >= take.cut.at ? take.cut.eye : take.eye, u = eye.end ? Math.min(1, t / eye.end.over) : 0, up = eye.key === 'arm' ? NECK[it.who]?.[0] ?? 1.3 : 0;
  const [x, y, z] = eye.at.map((v, i) => v + ((eye.end?.at?.[i] ?? v) - v) * u), [tx, ty, tz] = eye.to.map((v, i) => v + ((eye.end?.to?.[i] ?? v) - v) * u);
  return { feed: eye.room, key: 'last:' + eye.key, x, y: y + up, z, tx, ty: ty + up, tz, fov: eye.fov };
}
/** Seconds of its end until the picture is black: he has them. */
export const lastBlack = (it: ChaseView | undefined, tick: number) => it?.id === 'fridge' && (it.part === 'choked' && tick - it.at >= 1.5 * HZ || it.part === 'found' && tick - it.at >= 1.25 * HZ);
/** How far the fridge's own door is open in it, 0 to 1. */
export function fridgeOpen(it: ChaseView, tick: number) {
  const [a, b] = DOOR_OPENS, t = secondAt(it, tick), v = Math.max(0, Math.min(1, (t - a) / (b - a)));
  if (it.part === 'bursts' || it.part === 'pull') return v * v * (3 - 2 * v);
  if (it.part !== 'place' && it.part !== 'bangs') return 0;
  const k = Math.max(0, Math.min(1, (secondAt(it, tick) - 1.6) / .5));
  return 1 - k * k * (3 - 2 * k);
}
/** Who is in the picture, and as what. */
export const rolesOf = (it: ChaseView) => Object.entries(TAKES[it.part].who ?? {}).flatMap(([role, n]) => { const who = n ? it.cast?.[n] : it.who; return who && ROLES[TAKES[it.part].clip].includes(role as Role) ? [[role as Role, who] as const] : []; });
/** Seconds into a throw: it leaves the hand, it is in the other's (tools/finale/shots.ts). */
export const THROW = { from: .25, lets: .72, there: .25 + 19 / HZ } as const;
/** The scenes with somebody beside the two of them. */
export const seenIn = (it: ChaseView): readonly Character[] => rolesOf(it).map(([, who]) => who);
/** Where everybody stands as a throw's picture ends (the poses of tools/finale/shots.ts): there play goes on. By place in the cast, and he. */
type Stands = { cast: readonly (readonly [x: number, z: number])[]; sebi: readonly [x: number, z: number] };
const NEAR = [6.95, 5.75] as const, LEFT = [5.55, 6.5] as const, RIGHT = [5.3, 4.2] as const, DOORWAY = [7.75, 6.15] as const, CORNER = [7.75, 5.02] as const;
const RAN_LEFT = [5.88, 7.13] as const, RAN_RIGHT = [5.89, 4.13] as const;
export const AFTER: Record<string, Stands> = {
  left: { cast: [NEAR, RAN_LEFT, RIGHT], sebi: [7.5, 6] }, right: { cast: [NEAR, LEFT, RAN_RIGHT], sebi: [7.3, 5.4] }, right1: { cast: [NEAR, RAN_RIGHT], sebi: [7.3, 5.4] },
  across: { cast: [[5.72, 5.72], DOORWAY, [7.98, 5.69]], sebi: [6.7, 5.7] }, last: { cast: [[5.85, 6.02], CORNER, [9.5, 5.65]], sebi: [7.55, 5.95] },
  back: { cast: [[5.65, 5.7], DOORWAY], sebi: [6.63, 5.95] }, slip: { cast: [[7.88, 8.9]], sebi: [7.9, 7.3] },
};
