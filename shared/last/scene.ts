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
export const CLIPS = { Run: 2.3, Left: 1.75, Right: 1.75, MidL: 1.7, MidR: 1.7, OverL: 1.75, OverR: 1.75, EndL: 1.7, EndR: 1.7, LastL: 1.75, LastR: 1.75, BackL: 1.5, BackR: 1.5, BackEL: 1.5, BackER: 1.5,
  Dodge: 2.35, Grabbed: 2.35, DodgeR: 2.35, GrabbedR: 2.35, Place: 4.6, Door: 3.4, Arm: 3.9, Choked: 2.1, Bursts: 4.6, Under: 4, Found: 1.9, Pull: 4.6, Takes: 2.9, Out: .5 } as const;
export type ClipName = keyof typeof CLIPS;
/** Who is in it besides Sebi: `a` has it, or is alone in the kitchen; `f` it is thrown to, or the friend; `g` whom else it could be thrown to;
 *  `h` who only stands there; `i` the friend, where that is the first of three, who has to get to the kitchen first. */
export type Role = 'a' | 'f' | 'g' | 'h' | 'i';
export const ROLES: Record<ClipName, readonly Role[]> = { Run: ['a', 'f', 'g'], Left: ['a', 'f', 'g'], Right: ['a', 'f', 'g'], MidL: ['a', 'f', 'g'], MidR: ['a', 'f', 'g'], OverL: ['a', 'f', 'g'], OverR: ['a', 'f', 'g'],
  EndL: ['a', 'f', 'g', 'h', 'i'], EndR: ['a', 'f', 'g', 'h', 'i'], LastL: ['a', 'f', 'g', 'h'], LastR: ['a', 'f', 'g', 'h'], BackL: ['a', 'g', 'h'], BackR: ['a', 'g', 'h'], BackEL: ['a', 'g', 'h'], BackER: ['a', 'g', 'h'],
  Dodge: ['a'], Grabbed: ['a'], DodgeR: ['a', 'g'], GrabbedR: ['a', 'g'],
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
interface Eye { key: string; room: RoomId; at: Spot; to: Spot; fov: number; end?: { over: number; at?: Spot; to?: Spot; fov?: number } }
/** All the throws in one picture, from the hall's south end: one friend near it on the left, one far off, the kitchen's way on the right. It never cuts:
 *  whoever is thrown to is where the picture had them all the time. */
const HALL: Eye = { key: 'hall', room: 'hall', at: [6.02, 2.05, 8.9], to: [5.88, 1.16, 5.4], fov: 38 };
const DOOR: Eye = { key: 'backs', room: 'kitchen', at: [10.75, 1.35, 6.3], to: [8.5, 1.02, 6.18], fov: 50, end: { over: 4, at: [10.35, 1.35, 6.3] } };
const TABLE: Eye = { key: 'table', room: 'kitchen', at: [10.95, .1, 5.95], to: [9.7, .5, 6.08], fov: 52, end: { over: 4, at: [10.88, .1, 5.95] } };
/** Seconds of `Bursts` and `Pull`: their hand goes to the fridge's door; it is open. The picture then is the push's (act5/fridge/stage.ts). */
const OPENS = 2.9, DOOR_OPENS = [3.12, 3.62] as const, OPENING: Eye = { key: 'open', room: 'kitchen', at: [9.33, 1.34, 6.95], to: [9.3, 1.24, 5.9], fov: 70 };
interface Take { clip: ClipName; /** Second of the clip the part begins at. */ from?: number; eye: Eye; /** Another picture from so many seconds of the clip on. */ cut?: { at: number; eye: Eye };
  /** The place in the cast of each role. */ who?: Partial<Record<Role, number>> }
const FIRST = { a: 0, f: 1, g: 2 } as const, SECOND = { a: 0, f: 2, g: 1 } as const, FOUR = { a: 0, f: 2, g: 1, h: 3 } as const, BACK = { a: 0, g: 1, h: 2 } as const, BACK4 = { a: 0, g: 1, h: 3 } as const, ONE = { a: 0, g: 1 } as const, PAIR = { a: 0, f: 1 } as const;
const AHEAD: Eye = { key: 'ahead', room: 'hall', at: [6.05, 1.45, 5.45], to: [8.6, 1.12, 6.1], fov: 52 };
const run = { clip: 'Run', eye: AHEAD, cut: { at: .95, eye: HALL } } as const;
/** In `Run` and the first throws `f` is on the left and `g` on the right, whoever gets it; after that `f` is the new one, `g` whoever threw it. */
type LastPart = string & { readonly last?: true };
/** As it flies: from the kitchen's door, at their face and hands. */
const CATCHES = { at: .7, eye: { key: 'catches', room: 'kitchen', at: [8.52, 1.45, 6.44], to: [9.25, 1.52, 6.08], fov: 74 } as Eye };
/** From behind the last friend in the kitchen, through its door: the one in the middle, he before them. Everybody stands where the hall's picture has them. */
const TO_KITCHEN: Eye = { key: 'end', room: 'kitchen', at: [10.4, 1.68, 6.52], to: [6.4, 1.2, 5.85], fov: 38 };
export const TAKES: Record<string, Take> = {
  run: { ...run, who: FIRST }, runs: { ...run, from: 23 / HZ, who: FIRST }, duo: { ...run, who: ONE }, duos: { ...run, from: 23 / HZ, who: ONE },
  left: { clip: 'Left', who: FIRST, eye: HALL }, right: { clip: 'Right', who: FIRST, eye: HALL }, right1: { clip: 'Right', who: ONE, eye: HALL },
  mid: { clip: 'MidL', eye: HALL, who: SECOND }, mids: { clip: 'MidL', from: 11 / HZ, eye: HALL, who: SECOND }, mid2: { clip: 'MidR', eye: HALL, who: SECOND }, mids2: { clip: 'MidR', from: 11 / HZ, eye: HALL, who: SECOND },
  pair: { clip: 'MidR', eye: HALL, who: ONE }, pairs: { clip: 'MidR', from: 11 / HZ, eye: HALL, who: ONE },
  across: { clip: 'OverL', eye: HALL, who: SECOND }, across2: { clip: 'OverR', eye: HALL, who: SECOND },
  end: { clip: 'EndL', eye: TO_KITCHEN, who: FOUR }, ends: { clip: 'EndL', from: 11 / HZ, eye: TO_KITCHEN, who: FOUR }, end2: { clip: 'EndR', eye: TO_KITCHEN, who: FOUR }, ends2: { clip: 'EndR', from: 11 / HZ, eye: TO_KITCHEN, who: FOUR },
  last: { clip: 'LastL', eye: TO_KITCHEN, who: FOUR, cut: CATCHES }, last2: { clip: 'LastR', eye: TO_KITCHEN, who: FOUR, cut: CATCHES },
  back: { clip: 'BackL', eye: HALL, who: BACK }, back2: { clip: 'BackR', eye: HALL, who: BACK }, back1: { clip: 'BackR', eye: HALL, who: ONE }, backe: { clip: 'BackEL', eye: HALL, who: BACK4 }, backe2: { clip: 'BackER', eye: HALL, who: BACK4 },
  slip: { clip: 'Dodge', eye: HALL, who: { a: 0 } }, slip2: { clip: 'DodgeR', eye: HALL, who: ONE },
  place: { clip: 'Place', who: { a: 0 }, eye: { key: 'place', room: 'kitchen', at: [9.28, 2.05, 6.58], to: [8.9, 1.3, 5.3], fov: 70 } },
  bangs: { clip: 'Place', from: 37 / HZ, who: { a: 0 }, eye: { key: 'place', room: 'kitchen', at: [9.28, 2.05, 6.58], to: [8.9, 1.3, 5.3], fov: 70 }, cut: { at: 2.6, eye: { key: 'bangs', room: 'kitchen', at: [10.55, 1.6, 5.75], to: [8.7, 1.12, 6], fov: 58 } } },
  backs: { clip: 'Door', eye: DOOR, who: { a: 0 } }, what: { clip: 'Door', from: 18 / HZ, eye: DOOR, who: { a: 0 } },
  // (From beside their neck: `eyeOf` puts it at its height.)
  arm: { clip: 'Arm', who: { a: 0 }, eye: { key: 'arm', room: 'kitchen', at: [9.7, .04, 6.42], to: [8.55, -.06, 6.08], fov: 48 } }, choked: { clip: 'Choked', who: { a: 0 }, eye: { key: 'arm', room: 'kitchen', at: [9.7, .04, 6.42], to: [8.55, -.06, 6.08], fov: 48 } },
  bursts: { clip: 'Bursts', who: PAIR, eye: { key: 'bursts', room: 'kitchen', at: [11.65, 1.6, 5.35], to: [8.9, .95, 5.75], fov: 62 }, cut: { at: OPENS, eye: OPENING } },
  dives: { clip: 'Under', who: PAIR, eye: TABLE }, table: { clip: 'Under', from: 48 / HZ, who: PAIR, eye: TABLE }, found: { clip: 'Found', who: { a: 0 }, eye: { key: 'found', room: 'kitchen', at: [11.2, .5, 6.03], to: [9.9, .5, 5.98], fov: 66 } },
  pull: { clip: 'Pull', who: PAIR, eye: { key: 'pull', room: 'kitchen', at: [8.75, .95, 6.45], to: [10.3, .55, 5.8], fov: 66 }, cut: { at: 2.2, eye: OPENING } },
  // The picture of the fall goes on (act5/fridge/stage.ts, `over`) and comes nearer: into the fridge, and their hands. Then from the front door: they
  // run at the picture, and it is over as they reach it.
  takes: { clip: 'Takes', who: PAIR, eye: { key: 'fridge:table', room: 'kitchen', at: [11.3, 1.5, 6.55], to: [9.8, .96, 5.85], fov: 58, end: { over: 1, at: [11, 1.5, 6.72], to: [9.75, .86, 5.75], fov: 57 } } },
  out: { clip: 'Out', who: PAIR, eye: { key: 'out', room: 'hall', at: [7.52, 1.35, 10.2], to: [7.95, 1, 6.6], fov: 48 } },
};
/** Their neck at the door, y and z: there he comes through. */
export const NECK = box.neck as unknown as Record<Character, readonly [number, number]>;
export const lastOne = (it: { kind: string; id?: string; part?: string } | undefined): it is ChaseView & { id: 'pass' | 'fridge'; part: LastPart } => it?.kind === 'chase' && (it.id === 'pass' || it.id === 'fridge') && !!it.part && it.part in TAKES;
/** The second of its clip. */
export const secondAt = (it: ChaseView, tick: number) => Math.min(CLIPS[TAKES[it.part].clip] - .001, (TAKES[it.part].from ?? 0) + Math.max(0, tick - it.at) / HZ);
export function lastEye(it: ChaseView, tick = it.at) {
  const take = TAKES[it.part], t = secondAt(it, tick), eye = take.cut && t >= take.cut.at ? take.cut.eye : take.eye, v = eye.end ? Math.min(1, t / eye.end.over) : 0, u = eye.key.startsWith('fridge') ? v * v * (3 - 2 * v) : v, up = eye.key === 'arm' ? NECK[it.who]?.[0] ?? 1.3 : 0;
  const [x, y, z] = eye.at.map((v, i) => v + ((eye.end?.at?.[i] ?? v) - v) * u), [tx, ty, tz] = eye.to.map((v, i) => v + ((eye.end?.to?.[i] ?? v) - v) * u);
  return { feed: eye.room, key: eye.key.includes(':') ? eye.key : 'last:' + eye.key, x, y: y + up, z, tx, ty: ty + up, tz, fov: eye.fov + ((eye.end?.fov ?? eye.fov) - eye.fov) * u };
}
/** Seconds of its end until the picture is black: he has them. */
export const lastBlack = (it: ChaseView | undefined, tick: number) => it?.id === 'fridge' && (it.part === 'choked' && tick - it.at >= 1.5 * HZ || it.part === 'found' && tick - it.at >= 1.25 * HZ);
/** How far the fridge's own door is open in it, 0 to 1. */
export function fridgeOpen(it: ChaseView, tick: number) {
  const [a, b] = DOOR_OPENS, t = secondAt(it, tick), v = Math.max(0, Math.min(1, (t - a) / (b - a)));
  if (it.part === 'bursts' || it.part === 'pull') return v * v * (3 - 2 * v);
  if (it.part !== 'place' && it.part !== 'bangs') return 0;
  const k = Math.max(0, Math.min(1, (secondAt(it, tick) - 2.1) / .5));
  return 1 - k * k * (3 - 2 * k);
}
/** Who is in the picture, and as what. */
export const rolesOf = (it: ChaseView) => Object.entries(TAKES[it.part].who ?? {}).flatMap(([is, n]) => { const role = is === 'f' && TAKES[it.part].clip.startsWith('End') && !it.cast?.[3] ? 'i' : is, who = n ? it.cast?.[n] : it.who; return who && ROLES[TAKES[it.part].clip].includes(role as Role) ? [[role as Role, who] as const] : []; });
/** Seconds into a throw: it leaves the hand, it is in the other's (tools/finale/shots.ts). */
export const THROW = { from: .25, lets: .72, there: .25 + 19 / HZ } as const;
/** The scenes with somebody beside the two of them. */
export const seenIn = (it: ChaseView): readonly Character[] => rolesOf(it).map(([, who]) => who);
/** Where everybody stands as a throw's picture ends (the poses of tools/finale/shots.ts): there play goes on. By place in the cast, and he. */
type Stands = { cast: readonly (readonly [x: number, z: number])[]; sebi: readonly [x: number, z: number] };
/** Where they are in the hall: at its south end and its north end, in the middle after a second catch, and out of his way beside the kitchen's passage. */
const SOUTH = [5.86, 6.92] as const, NORTH = [5.75, 4.45] as const, MIDDLE = [5.75, 5.45] as const, MIDDLE2 = [5.75, 5.85] as const, ASIDE = [6.35, 4.95] as const, ASIDE2 = [6.45, 6.8] as const, KITCHEN = [9.25, 6.2] as const;
export const PLACES = { SOUTH, NORTH, MIDDLE, MIDDLE2, ASIDE, ASIDE2, KITCHEN, /** He, before whoever has it at that end; before the one in the middle, come from that end. */ him: { south: [6.22, 6.28], north: [6.2, 5.1], middle: [6.17, 6.1], middle2: [6.15, 5.2] } } as const;
const { him } = PLACES;
export const AFTER: Record<string, Stands> = {
  left: { cast: [ASIDE, SOUTH, NORTH, ASIDE2], sebi: him.south }, right: { cast: [ASIDE2, SOUTH, NORTH], sebi: him.north }, right1: { cast: [ASIDE2, NORTH], sebi: him.north },
  across: { cast: [SOUTH, ASIDE, MIDDLE], sebi: him.middle }, across2: { cast: [NORTH, ASIDE2, MIDDLE2], sebi: him.middle2 },
  last: { cast: [MIDDLE, SOUTH, KITCHEN, ASIDE], sebi: [6.45, 5.95] }, last2: { cast: [MIDDLE2, NORTH, KITCHEN, ASIDE2], sebi: [6.45, 5.5] },
  back: { cast: [SOUTH, ASIDE, NORTH], sebi: [6.1, 6.4] }, back1: { cast: [NORTH, ASIDE2], sebi: [6.15, 5.3] }, back2: { cast: [NORTH, ASIDE2, SOUTH], sebi: [6.15, 5.3] },
  backe: { cast: [MIDDLE, SOUTH, KITCHEN, ASIDE], sebi: [6, 6.1] }, backe2: { cast: [MIDDLE2, NORTH, KITCHEN, ASIDE2], sebi: [6, 5.2] },
  slip: { cast: [[7.8, 5.85]], sebi: [6, 5.55] }, slip2: { cast: [[7.8, 5.85], ASIDE2], sebi: [6, 4.8] },
};
