// M-074: where a hidden player's eye is, and which way is out. Picture only: the rules (who is hidden, Sebi's checks, the way out) stay in
// server/ and motion.ts. It follows the F2 layout like the colliders do.
import { centreOf, currentLayout, defaultBox } from './layout.ts';
import { blocked, hideSpots, spotRoom, standSpot, throughWall } from './motion.ts';
import { roomAt, type Point } from './apartment.ts';

/** `doors`: behind a wardrobe's two leaves, ajar. `cloth`: between two hanging cloths. `under`: on the floor below a bed's edge. */
export type NookKind = 'doors' | 'cloth' | 'under';
export interface Nook {
  id: string;
  kind: NookKind;
  /** The middle of the piece; `turn` about y takes local +z to the way out (a camera that looks out has yaw `turn` + π). */
  x: number;
  z: number;
  turn: number;
  /** The eye: metres along local x, up, and towards the way out from the middle. */
  side: number;
  eye: number;
  out: number;
  /** Metres from the eye to the crack, the gap or the bed's edge. */
  gap: number;
  /** How far the head can go to a side when it follows Sebi. */
  room: number;
  /** The way in, seconds, where it is not HIDING.into's. */
  into?: number;
}

/** `past`: the eye's place out of the collider's front edge. */
const BASE: Readonly<Record<string, { kind: NookKind; front: Point; past: number; eye: number; side?: number; gap: number; room?: number; as?: string; into?: number }>> = {
  gamingWardrobe: { kind: 'doors', front: { x: 0, z: 1 }, past: -.048, eye: 1.44, gap: .176, room: .33 },
  // Its doors end at 1.60 m.
  livingWardrobe: { kind: 'doors', front: { x: 0, z: 1 }, past: -.045, eye: 1.4, gap: .134, room: .19 },
  // An open rack: between the coats at its south end.
  builtInWardrobe: { kind: 'cloth', front: { x: -1, z: 0 }, past: .147, eye: 1.42, side: .31, gap: .18, room: .2 },
  redCurtain: { kind: 'cloth', front: { x: 1, z: 0 }, past: 0, eye: 1.42, gap: .18, room: .2 },
  sebiBed: { kind: 'under', front: { x: 0, z: 1 }, past: -.17, eye: .115, gap: .19 },
  // M-080. Standing in the tub, and between the balcony curtain and the wall.
  bathCurtain: { kind: 'cloth', front: { x: 0, z: 1 }, past: -.173, eye: 1.52, side: .04, gap: .13, room: .2, as: 'bathtub', into: 1.9 },
  sebiCurtain: { kind: 'cloth', front: { x: 1, z: 0 }, past: -.16, eye: 1.45, side: .02, gap: .13, room: .2, into: 1.9 },
  redBed: { kind: 'under', front: { x: 0, z: 1 }, past: -.17, eye: .115, gap: .19, as: 'sebiBed' },
  // Closed to the floor: the eye is just outside, and the edge above it is drawn (shared/covers.ts).
  andreiBed: { kind: 'under', front: { x: 0, z: -1 }, past: .042, eye: .115, gap: .19 },
  gamingBed: { kind: 'under', front: { x: 0, z: -1 }, past: .067, eye: .115, gap: .19 },
};

export function nookOf(id: string): Nook | undefined {
  const base = BASE[id], spot = hideSpots.find((s) => s.id === id);
  if (!base || !spot) return undefined;
  const piece = base.as ?? id, box = defaultBox(piece) ?? spot.box, middle = centreOf(spot.box);
  const rot = (currentLayout()?.pieces.find((p) => p.id === piece)?.rot ?? 0) * Math.PI / 180;
  return {
    id, kind: base.kind, x: middle.x, z: middle.z, turn: Math.atan2(base.front.x, base.front.z) + rot,
    side: base.side ?? 0, eye: base.eye, out: (base.front.x ? box.w : box.d) / 2 + base.past, gap: base.gap, room: base.room ?? 0, ...(base.into ? { into: base.into } : {}),
  };
}

/** A place in the nook's own axes (`side` along local x, `out` towards the way out), on the floor plan. */
export const fromNook = (n: Pick<Nook, 'x' | 'z' | 'turn'>, side: number, out: number): Point =>
  ({ x: n.x + side * Math.cos(n.turn) + out * Math.sin(n.turn), z: n.z - side * Math.sin(n.turn) + out * Math.cos(n.turn) });
export const toNook = (n: Pick<Nook, 'x' | 'z' | 'turn'>, at: Point) => {
  const x = at.x - n.x, z = at.z - n.z;
  return { side: x * Math.cos(n.turn) - z * Math.sin(n.turn), out: x * Math.sin(n.turn) + z * Math.cos(n.turn) };
};

/** Metres from the eye to where Sebi stands at his check, where he has to be straight before it to be in the gap (M-080). */
const BEFORE: Readonly<Record<string, number>> = { bathCurtain: .73, sebiCurtain: .7, gamingWardrobe: .55, builtInWardrobe: .55 };
/** The gap he looks into there: not always the middle of the piece. */
export function gapSpot(id: string): Point | undefined {
  const nook = BEFORE[id] ? nookOf(id) : undefined;
  return nook && fromNook(nook, nook.side, nook.out);
}
/** Where he looks into a hiding place from: before its gap, or at the nearest free floor (`standSpot`) as at every other place. Which
 *  place he goes to, and when, does not depend on it. */
export function checkSpot(id: string, from: Point): Point {
  const nook = BEFORE[id] && nookOf(id), at = nook && fromNook(nook, nook.side, nook.out + BEFORE[id]);
  return at && roomAt(at) === spotRoom.get(id) && !blocked(at, []) && !throughWall(at, hideSpots.find((s) => s.id === id)!.box) ? at : standSpot(id, from);
}

/** M-080: the meshes of the curtains that move (shared/curtains.ts), by hiding place. */
export const CURTAINS: Readonly<Record<string, RegExp>> = { bathCurtain: /^bath__(bathtub_curtain|decor__curtain_rail)/, sebiCurtain: /^sebi__decor__curtain_south/ };
/** The two wardrobes with doors. */
export const DOORED = Object.keys(BASE).filter((id) => BASE[id].kind === 'doors');
/** The crack between the leaves while somebody is inside (metres; Xer, 2026-12-23), and how far they swing (radians). */
export const CRACK = .05, WIDE = 1.75;
/** How far a leaf of this width stands open for the crack. */
export const ajar = (width: number) => Math.acos(1 - CRACK / (2 * width));

/** M-074's times, seconds. The doors are the same on every screen; the eye is the own phone's. */
export const HIDING = {
  open: .45, hold: 1.45, close: .5,
  /** Coming out by yourself, and thrown open when he finds you. */
  leave: .3, stay: .8, burst: .12, gape: 1.4,
  /** The way in, and the way out (control is back after it). */
  into: { doors: 1.5, cloth: 1.3, under: 1.7 }, back: .75,
  /** Found: the crack bursts open before the eye is back on its feet. */
  found: .24, up: .22,
} as const;
