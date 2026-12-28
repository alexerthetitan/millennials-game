// M-131: where the chased player and Sebi are in every part of act 2's chases, where the coffee table goes, and the cameras. The server
// walks them along these ways (server/act2.ts), so every screen draws the same with the movements they always have; the clips of the
import type { Character } from '../constants.ts';
// filmed version come on top. Metres on the plan. The cameras follow the rules of number 6 (docs/cards/M-131-act2.md).
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import { doors, furniture, RED, SHOVED, type Point, type RoomId } from '../level/apartment.ts';
import { fromNook, nookOf } from '../level/hiding.ts';
import { KICKED, type Act2Chase } from './chases.ts';
import { BALCONY_EYES, BALCONY_SCENE } from '../balcony/stage.ts';
import type { Act3Chase } from '../act3/chases.ts';
import { BOOKCASE, BOOKCASE_EYES } from '../act3/stage.ts';

/** A chase that is filmed on places of its own (M-145: act 3's too). */
export type StagedChase = Act2Chase | Act3Chase;

/** Be at `x`, `z` this many seconds into the part. */
export type Leg = readonly [seconds: number, x: number, z: number];
export interface Way {
  legs?: readonly Leg[];
  /** They look at `look` as they go, too. */
  faces?: true;
  /** Or a run: one smooth line through these, on from how they come into the part and never slower in a corner, over so many seconds
   *  (of the picture); at its end they go on that way (`ends`, metres a second), or stand. */
  /** `gathers`: from standing they come to their speed in so many seconds; half of them come on top of `over`. */
  course?: { through: readonly (readonly [x: number, z: number])[]; over: number; ends?: readonly [x: number, z: number]; gathers?: number };
  /** What they turn to once they are there (`from`, seconds: not before). */
  look?: Point & { from?: number };
  /** The picture cuts to it: they are on their way already, no turning round first. */
  going?: true;
  /** The player: the legs one after the other at so many m/s from wherever they are, whatever seconds they say. */
  pace?: number;
  /** Sebi: a mistake here he hears: he turns to this. */
  hears?: Point;
  /** Sebi: the mistakes bring him nearer here. */
  nearer?: true;
}
/** `far`: before the first part. `hides`: the hiding place they slip into, at so many seconds. */
export interface Scene { room: RoomId; you: Point & { yaw: number }; him: Point & { yaw: number }; parts: Readonly<Record<string, { you?: Way; him?: Way; hides?: { spot: string; at: number } }>> }

const redDoor = (() => { const { box } = doors.find((d) => d.id === RED.door)!; return { x: box.x + box.w / 2, z: box.z + box.d / 2 }; })();
/** In front of the living room's radiator, at the end with the knob (shared/heaters.ts). */
export const VALVE = { x: 11.02, z: 2.9 }, GLASS = { x: 11.82, z: 2.85 }, KNOB = [11.765, .735, 3.2] as const;
/** The race: the coffee table stands so much further from the sofa (metres), as long as the scene lasts: there is room to kick behind it. */
export const OUT_OF_SOFA = .3;
/** Behind the table, where their hips are as they kick it, and where the filmed dodging before it begins (racing.ts); he on the other side:
 *  where his long step begins and where his hips are after it. */
export const KICKS = { x: 9.85, z: 1.37 }, WARY = { x: 10.08, z: 1.6 }, STEPS = { x: 10.4, z: 3.65 }, ACROSS = { x: 10.23, z: 3.22 };
/** Where the filmed dive would begin, and which way it goes: over the table, down beside where they stood. */
export const DIVE = { x: 10.2, z: 3.65, yaw: 0 };
/** The foot is at the table so many seconds after the press; how far (metres) the table has gone after so many more: by the filmed foot, then it slides out. */
export const HIT = .145;
const PUSHED = [[0, 0], [.05, .22], [.08, .31], [.12, .41], [.15, .46], [.22, .5]] as const;
/** Where he comes down (the filmed dive is drawn; this is where he is afterwards). */
const LANDS: Way = { course: { through: [[10.35, 1.6]], over: .6 } };
/** Where he stands in front of the bed (first a little further off), in front of the curtain, and with his face at the cloth. */
const BED = { x: 2.88, z: 3.92 }, NIGH = { x: 2.95, z: 4 }, CURTAIN = { x: 2.4, z: 2.96 }, CLOTH = { x: 2.08, z: 2.94 };
/** Behind the curtain, between it and the wall. */
export const POCKET = { x: 1.1, z: 2.65 };
/** Where they lie under the bed; he bends down to it a little sideways, so that his face comes to the middle. */
const LAIR = { x: 2.9, z: 2.5 }, ASKEW = { x: 2.72, z: 2.5 };
/** Found there, he stops so far from it: his hands reach the rest. */
export const FOUND: Readonly<Record<string, Point & { far: number; look: Point }>> = { foundUnder: { ...LAIR, far: 1.27, look: ASKEW }, foundLow: { ...LAIR, far: 1.27, look: ASKEW }, foundBehind: { ...POCKET, far: 1.12, look: POCKET } };
/** His way out again, from his room into the hall. */
const OUT = [4.35, 4.3] as const, HALL = [5.45, 4.35] as const;

export const SCENES: Record<StagedChase, Scene> = {
  bookcase: BOOKCASE,
  balcony: BALCONY_SCENE,
  race: { room: 'living', you: { x: 5.55, z: 8.6, yaw: 0 }, him: { x: 5.95, z: 10.15, yaw: 0 }, parts: {
    // He stands for a moment: then he runs too.
    seen: { you: { course: { through: [[5.6, 7.5]], over: .7, ends: [.4, -3.6] } }, him: { course: { through: [[5.95, 9.5]], over: .7, ends: [0, -2.6] } } },
    run: { you: { course: { through: [[5.95, 6.15], [6.6, 5.6], [7.35, 5.46], [7.86, 5.05], [7.98, 4.35]], over: 1.1, ends: [.9, -3.4] } }, him: { course: { through: [[5.95, 8.4], [5.98, 7.2], [6.1, 6.35]], over: 1.1, ends: [1.2, -3.2] } } },
    into: { you: { course: { through: [[8.55, 3.5], [9.5, 3], [10.4, 2.88], [VALVE.x, VALVE.z]], over: 1, ends: [.4, 0] }, look: GLASS }, him: { course: { through: [[6.55, 5.65], [7.35, 5.42], [7.85, 5]], over: 1, ends: [.9, -2.9] } } },
    turn: { you: { look: GLASS }, him: { course: { through: [[7.98, 4.4], [8.3, 3.85]], over: .47, ends: [1.8, -2.2] } } },
    turned: { you: { look: GLASS }, him: { course: { through: [[8.9, 3.76], [9.5, 3.74]], over: .6, ends: [2.4, 0] } } },
    slips: { you: { look: GLASS }, him: { course: { through: [[8.9, 3.76], [9.55, 3.74]], over: .7, ends: [2.4, 0] } } },
    // They round the table's end; he after them, and sees that they are behind it.
    round: { you: { course: { through: [[11.1, 2.3], [10.95, 1.8], [10.5, 1.7], [WARY.x, WARY.z]], over: .9, ends: [-.35, .7], gathers: .4 } }, him: { course: { through: [[10.05, 3.78], [STEPS.x, STEPS.z]], over: .75, ends: [.25, -1.1] } } },
    across: { you: { legs: [[1.1, KICKS.x, KICKS.z]], look: ACROSS, faces: true }, him: { legs: [[.9, ACROSS.x, ACROSS.z]], look: KICKS, faces: true } },
    kick: { you: { look: ACROSS }, him: { look: KICKS } },
    kicked: { you: { look: ACROSS }, him: { look: KICKS } },
    out: { you: { course: { through: [[9.25, 1.55], [8.72, 2.15], [8.3, 3.2], [7.98, 4.3], [7.88, 4.95], [7.45, 5.5]], over: 1.5, ends: [-3, 1], gathers: .5 } }, him: LANDS },
    grabbed: { you: { look: ACROSS }, him: { look: KICKS } },
    taken: {},
  } },
  redDoor: { room: 'sebi', you: { x: 2.9, z: 4.1, yaw: -Math.PI / 2 }, him: { x: 5.9, z: 5.6, yaw: 0 }, parts: {
    steps: { you: { look: { x: 4.8, z: 4.3 } }, him: { legs: [[1.3, 5.85, 4.55], [2, 5.6, 4.36]] } },
    where: { you: { look: { x: 4.8, z: 4.3 } }, him: { legs: [[3, 5.02, 4.33]], nearer: true } },
    dive: { you: { legs: [[.55, 2.9, 3.1]] }, him: { legs: [[.8, 5.02, 4.33]] } },
    // Hidden a tick after the cut: the picture before it still has them.
    under: { hides: { spot: 'sebiBed', at: .05 }, him: { legs: [[.7, 5.02, 4.33], [1.4, OUT[0], OUT[1]], [2.7, 3.35, 3.8], [3, NIGH.x, NIGH.z], [5.2, NIGH.x, NIGH.z], [6, BED.x, BED.z]], look: { ...redDoor, from: 3.2 }, hears: LAIR } },
    // He turns round to where they are.
    underHush: { him: { look: ASKEW } },
    underStare: { him: { look: ASKEW } },
    underLeaves: { him: { legs: [[1, BED.x, BED.z], [2.35, ...OUT], [3.1, ...HALL]], look: redDoor } },
    slip: { you: { legs: [[.9, 1.6, 2.75]] }, him: { legs: [[.9, 5.02, 4.33]] } },
    behind: { hides: { spot: 'sebiCurtain', at: .05 }, him: { legs: [[.7, 5.02, 4.33], [1.3, OUT[0], OUT[1]], [2.8, 2.65, 3.08], [3.1, CURTAIN.x, CURTAIN.z]], look: POCKET } },
    // A step nearer.
    behindHush: { him: { legs: [[.45, CLOTH.x, CLOTH.z]], look: POCKET } },
    behindStare: { him: { look: POCKET } },
    behindLeaves: { him: { legs: [[.35, CLOTH.x, CLOTH.z], [1.95, ...OUT], [2.6, ...HALL]], look: redDoor } },
    foundUnder: {}, foundLow: {}, foundBehind: {},
  } },
};

/** So much nearer he is for every step he has come closer (metres), and never nearer than this before he has them. */
export const NEARER = .3, APART = .8, REACH = .75, GRABS = .88;
/** In the race he has nobody in the living room before he is through its door, here: his arm would go through the wall beside it. */
export const INSIDE = { x: 7.98, z: 4.28 };

export const act2 = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: StagedChase } => it.id in SCENES;

/** The coffee table's piece of furniture; the model keeps it apart from the rest of the room under this name. */
export const COFFEE_TABLE = 'coffeeTable';
/** Lying on it (looked up each time: the layout may move the piece). */
export function onCoffeeTable(p: Point & { y: number }) {
  const { x, z, w, d } = furniture.find((f) => f.id === COFFEE_TABLE)!.box;
  return p.y > .3 && p.x > x && p.x < x + w && p.z > z && p.z < z + d;
}
/** Metres from its place: out from the sofa, and then as far as it has been kicked. */
export function tableAt(it: Pick<ChaseView, 'id' | 'part' | 'at'>, tick: number): Point {
  if (it.id !== 'race') return { x: 0, z: 0 };
  // Missed, he pushes it at them with his legs as he throws himself over it.
  if (it.part === 'grabbed') { const k = Math.max(0, Math.min(1, (tick - it.at) / HZ / .28)); return { x: 0, z: OUT_OF_SOFA - .2 * k * k * (3 - 2 * k) }; }
  const s = it.part === 'kicked' ? (tick - it.at) / HZ - HIT : it.part === 'out' ? 9 : -1, i = PUSHED.findIndex(([at]) => at > s);
  if (i < 0) return SHOVED;
  if (i === 0) return { x: 0, z: OUT_OF_SOFA };
  const [a, from] = PUSHED[i - 1], [b, to] = PUSHED[i];
  return { x: 0, z: OUT_OF_SOFA + from + (to - from) * (s - a) / (b - a) };
}
/** So far (metres) it slides on, against the way the table went, and to the side; there it lies from then on (server/room.ts, `swept`). */
export const SWEPT = { far: .62, aside: -.3 } as const;
/** What lies on it goes over the edge before him: how far along (metres), how far to the side, and how much lower; seconds since his hands are at it. */
export function sweptOff(it: Pick<ChaseView, 'id' | 'part' | 'at'>, tick: number) {
  const s = it.id !== 'race' ? 0 : it.part === 'kicked' ? Math.max(0, (tick - it.at) / HZ - .36) : it.part === 'out' ? KICKED / HZ - .36 + (tick - it.at) / HZ : 0;
  const k = Math.min(1, s / .27);
  return { far: SWEPT.far * k, aside: SWEPT.aside * k, down: Math.max(0, 4.9 * s * s - .4 * s) };
}

/** He runs past them, or stands before them, and does not see them: his head follows nobody. */
export const unseeing = (it: ChaseView) => it.id === 'balcony' || it.id === 'redDoor' && !it.part.startsWith('found');

/** The picture is what he sees: he himself is not in it. */
export const hisEyes = (it: ChaseView) => it.id === 'redDoor' && it.part === 'where';
/** Whoever hides is in the picture all the same. */
/** Going in under or behind it, a tick before they are hidden: the camera is already where they are. */
export const goesIn = (it: ChaseView) => it.id === 'redDoor' && (it.part === 'under' || it.part === 'behind') || it.id === 'bookcase' && it.part === 'under';
export const seenHiding = (it: ChaseView) => it.id === 'redDoor' && ['behindHush', 'behindStare', 'behindLeaves'].includes(it.part);
/** The edge of the cloth nearest to him in the shots from behind it; and how it goes aside in his hands, so many seconds after he is there. */
export const EDGE = { x: 1.42, z: 2.56 } as const;
const TEAR = { from: .5, over: .45 } as const;
export const tears = (t: number) => {
  const part = (from: number, over: number) => { const u = Math.max(0, Math.min(1, (t - from) / over)); return u * u * (3 - 2 * u); };
  // It comes to his hand a little as that shuts on it, then goes as far as the arm does: he keeps hold of it.
  return { x: 0, z: .1 * part(.34, .16) - .32 * part(TEAR.from, TEAR.over) };
};
/** Where the cloth hangs for a camera that sees somebody behind it: metres from its own place, and turned (about its middle). From behind,
 *  its edge is in the picture; from the side it stands a little open to the camera, or it would be a post. `t`: seconds he has been at it. */
export function clothAt(it: ChaseView, t = 0): { x: number; z: number; turn: number } | undefined {
  if (it.id !== 'redDoor') return undefined;
  if (it.part === 'behind' || it.part === 'foundBehind') return { x: .3, z: -.33 + (it.part === 'behind' ? 0 : tears(t).z), turn: 0 };
  return seenHiding(it) ? { x: .32, z: 0, turn: .6 } : undefined;
}

/** A camera, and where it is after `over` seconds of the part. */
type Spot = readonly [x: number, y: number, z: number];
export interface Eye { feed: RoomId; at: Spot; to: Spot; fov: number; /** The same shot in several parts, though it stands elsewhere; the seconds of it that were in the parts before. */ key?: string; gone?: number;
  /** M-145: a jolt, at so many seconds, by so many metres (none in a calm room); and a cut to another camera in the middle of the part. */ jolt?: { at: number; by: number }; then?: { after: number; eye: Eye };
  /** The same as Shot's (moment.ts). */ lining?: number;
  end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number }; /** After that: he has hold of them, and pulls. */ pulled?: { after: number; over: number; by: Spot } }
const under = () => { const nook = nookOf('sebiBed')!, at = fromNook(nook, 0, nook.out + .25); return { at: [at.x, .13, at.z] as const, to: [at.x, .16, at.z + 1.5] as const }; };
const ALONG = (): Eye => ({ feed: 'sebi', at: [1.45, 1.54, 3.7], to: [1.52, 1.45, 2.65], fov: 54 });
const LOW = (): Eye => ({ feed: 'sebi', ...under(), fov: 62 }), HIGH = (): Spot => { const [x, , z] = under().at; return [x, .4, z + .9]; };
/** Beside the edge of the curtain (`clothAt`), against the wall. */
const behind = () => { const nook = nookOf('sebiCurtain')!, at = fromNook(nook, nook.side, nook.out - .08), out = fromNook(nook, nook.side, nook.out + 1.3); return { at: [at.x, 1.52, at.z] as const, to: [out.x, 1.58, out.z] as const }; };
const CORRIDOR: Eye = { feed: 'hall', at: [5.45, 1.5, 4.95], to: [5.95, 1.1, 8.5], fov: 50 };
/** He has them, close, from the side: against the wall (the shot of the dark goes on, nearer), behind the table, in the middle of the room. */
const HAS = {
  wall: { feed: 'living', at: [8.05, 1.4, 2.6], to: [8.35, 1.2, 4.6], fov: 55, end: { over: .8, to: [8.45, 1.3, 4.45], fov: 42 } },
  table: { feed: 'living', at: [10.4, 1.45, 2.85], to: [9.55, .9, 1.4], fov: 56, end: { over: .5, to: [9.55, 1.34, 1.4], fov: 52 } },
  // On their way round it.
  round: { feed: 'living', at: [11.2, 1.45, 3.4], to: [9.75, 1.2, 2.4], fov: 54, end: { over: 1, fov: 46 } },
  room: { feed: 'living', at: [9.75, 1.4, 4.4], to: [8.2, 1.2, 4.05], fov: 52, end: { over: 1, fov: 44 } },
} satisfies Record<string, Eye>;
/** From the window's corner: their hand on the radiator, and behind them the door he comes in at. */
const WINDOW: Omit<Eye, 'feed'> = { at: [11.6, 1.55, .85], to: [9.2, .85, 3.2], fov: 64 };
/** Across the table from the desk's side: they on the left, he on the right, the table between them. One shot to the end. */
const SIDE = { at: [7.55, 1.5, 1.05] as Spot, to: [10.1, .85, 2.35] as Spot, fov: 54 }, NEARER_SIDE = { to: [10, .93, 2.25] as Spot, fov: 48 };
/** Their hand on the radiator, and him in the door behind. */
const HAND: Omit<Eye, 'feed'> = { at: [11.62, 1.62, 4.18], to: [10.72, .8, 3.12], fov: 76 };
/** Close: the knob and the hand on it. */
const KNOBS = (): Eye => ({ feed: 'living', at: [11.12, .98, 3.98], to: [11.7, .76, 3.14], fov: 46 });
const EYES: Record<StagedChase, Record<string, (who: Character) => Eye>> = {
  bookcase: BOOKCASE_EYES,
  balcony: BALCONY_EYES,
  race: {
    // It turns after them as they come round the corner.
    seen: () => CORRIDOR, run: () => ({ ...CORRIDOR, end: { after: .85, over: 1, to: [7.9, 1.15, 5.2], fov: 58 } }), 
    into: () => ({ feed: 'living', ...WINDOW, end: { after: .3, over: .7, to: [10.1, .9, 3.3] } }),
    turn: () => ({ feed: 'living', ...HAND }), turned: KNOBS, slips: KNOBS,
    round: () => ({ feed: 'living', ...SIDE }), across: () => ({ feed: 'living', ...SIDE, end: { over: 1.1, ...NEARER_SIDE } }),
    kick: () => ({ feed: 'living', ...SIDE, ...NEARER_SIDE }), kicked: () => ({ feed: 'living', ...SIDE, ...NEARER_SIDE }),
    out: () => ({ feed: 'living', ...SIDE, ...NEARER_SIDE, end: { over: .9, to: [9.7, .75, 2.75], fov: 62 } }),
    // From between the two, on the same side: his whole arm and the fist on their shirt.
    // (Higher for a hat and for tall hair.)
    grabbed: (who) => { const up = who === 'rada' || who === 'marica' ? .1 : 0; return { feed: 'living', at: [8.2, 1.5 + up, 2.75], to: [10.15, 1.13 + up, 2.2], fov: 46, end: { over: 1.6, to: [10.15, 1.16 + up, 2.15], fov: 42 + 20 * up } }; },
    taken: () => HAS.wall,
  },
  redDoor: {
    steps: () => ({ feed: 'sebi', at: [1.9, 1.6, 3], to: [4.6, 1.15, 4.2], fov: 50 }),
    // What he sees as he comes to the door: them, the curtain on the left and the bed on the right.
    where: () => ({ feed: 'hall', at: [5.3, 1.68, 4.42], to: [2.45, .95, 2.85], fov: 54, end: { over: 3, at: [5.02, 1.68, 4.33] } }),
    // From the other end of the bed, low: they go down towards it, and he is on his way in the door behind.
    dive: () => ({ feed: 'sebi', at: [1.3, .95, 3.3], to: [3.4, .62, 3.15], fov: 62 }),
    // It looks up as he comes down to it.
    under: () => LOW(), underHush: () => ({ ...LOW(), end: { after: .2, over: .8, to: HIGH(), fov: 68 } }), underStare: () => ({ ...LOW(), to: HIGH(), fov: 68 }), underLeaves: () => ({ ...LOW(), to: HIGH(), fov: 68, end: { after: .5, over: .9, to: LOW().to, fov: 62 } }),
    foundLow: () => ({ ...LOW(), to: HIGH(), fov: 68, pulled: { after: 1.6, over: .4, by: [.03, .06, .2] } }),
    foundUnder: () => ({ ...LOW(), end: { after: .3, over: .6, to: HIGH(), fov: 68 }, pulled: { after: 1.6, over: .4, by: [.03, .06, .2] } }),
    slip: () => ({ feed: 'sebi', at: [3.3, 1.45, 1.9], to: [1.7, 1.05, 3.1], fov: 58 }),
    behind: () => ({ feed: 'sebi', ...behind(), fov: 58 }),
    // Along the curtain: the cloth between the two faces.
    behindHush: ALONG, behindStare: ALONG, behindLeaves: ALONG,
    // Back against the wall, as his hands come in.
    foundBehind: () => { const { at, to } = behind(); return { feed: 'sebi', at, to, fov: 58, end: { after: .1, over: .5, to: [to[0], 1.4, to[2]], fov: 64 } }; },
  },
};
/** M-145: a cut inside a part falls on a whole tick of the server's: the bodies change with it, in the same picture (the phone's camera runs on between two). */
export const cutsBy = (it: { at: number }, tick: number, after: number) => (Math.floor(tick) - it.at) / HZ >= after;
/** Has this part a camera of its own (the bookcase's struggle has M-128's)? */
export const ownEye = (id: StagedChase, part: string) => part in EYES[id];
/** The camera of this part. The same `key`: no cut. */
export function act2Eye(it: ChaseView & { id: StagedChase }, tick = it.at, you?: Point, calm = false) {
  // Before the picture parts, whoever is caught is seen where they are.
  const part = it.part, whole: Eye = part === 'taken' && you ? HAS[you.z < 2.9 && you.z > 1.5 ? 'round' : you.z < 2.9 ? 'table' : you.z > 4.1 ? 'wall' : 'room'] : EYES[it.id][part](it.who), later = (eye: Eye, from: number): [Eye, number] => eye.then && cutsBy(it, tick, from + eye.then.after - 1e-6) ? later(eye.then.eye, from + eye.then.after) : [eye, from], [eye, from] = later(whole, 0), { end } = eye;
  const t = (tick - it.at) / HZ - from + (eye.gone ?? 0);
  const u = end ? Math.max(0, Math.min(1, (t - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = eye.at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = eye.to.map((v, i) => mix(v, end?.to?.[i]));
  const { pulled, jolt } = eye, p = pulled ? Math.max(0, Math.min(1, (t - pulled.after) / pulled.over)) ** 2 : 0, [px, by, pz] = pulled?.by ?? [0, 0, 0];
  const s = jolt && !calm ? t - jolt.at : -1, py = by * p + (s > 0 ? jolt!.by * Math.exp(-s * 5) * Math.sin(s * 46) : 0);
  return { feed: eye.feed, key: [it.id, eye.key ?? eye.at].join(), x: x + px * p, y: y + py, z: z + pz * p, tx: tx + px * p, ty: ty + py, tz: tz + pz * p, fov: mix(eye.fov, end?.fov), ...(eye.lining === undefined ? {} : { lining: eye.lining }) };
}
