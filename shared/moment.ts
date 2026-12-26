// A moment: every screen of the room shows the same film camera, and everybody taps against Sebi. The hammer in the kitchen is the first
// (M-115a); the door of the ending (M-115b) takes the same one: docs/cards/M-115-moment.md says how. The rules are in
// server/moment.ts, the bar and the full-screen page part in shared/momentbar.ts.
import type { PerspectiveCamera } from 'three';
import { HZ, REDROOM, type Character } from './constants.ts';
import { ANVIL, FINALE, TUG } from './finale.ts';
import { RED, type RoomId } from './level/apartment.ts';
import { FILM, type BedView } from './possessed.ts';
import { struggleEye } from './level/struggle.ts';
import type { ChaseView } from './chases.ts';
import { atDoor, type DoorView } from './door.ts';
import type { Snapshot } from './protocol.ts';
import { brushShot, filmShot } from './vermin.ts';

/** All of them are starting values. The bar runs from 0 (his) to 1 (theirs). */
export const MOMENT = {
  start: .4,
  /** One tap, shared by how many tap; at about 3 a second each it stands still. */
  tap: .08,
  /** What he takes a second, and in one thrust every `thrustTicks`. */
  pull: .15, thrust: .12, thrustTicks: 1.5 * HZ,
  /** Not won by then is lost. */
  ticks: 8 * HZ,
  /** Each one lost makes him so much weaker in the next. */
  easier: .85,
  /** Taps a second that count, for one player, and how many may come at once. */
  most: 10, burst: 3,
  /** Who has not tapped for this long no longer counts as pulling. */
  idleTicks: 1.5 * HZ,
  /** How long the picture stays after it is decided; nobody moves yet, and a late tap does nothing. */
  afterTicks: .7 * HZ,
  /** Lost: until after the blow (FINALE.strikeTicks). */
  lostTicks: 1.5 * HZ,
} as const;

/** M-129: 'brush' is one player's own, in the normal picture (shared/vermin.ts); the others have the film camera. */
export type MomentKind = 'hammer' | 'door' | 'brush';
export interface MomentView {
  kind: MomentKind;
  since: number;
  /** Who has a hand on it: seen in the picture. */
  who?: Character;
  bar: number;
  /** His last thrust. */
  thrust?: number;
  /** Decided at this tick. */
  end?: { tick: number; won: boolean };
  /** M-115b: who holds the door, his blows and when he listens. */
  door?: DoorView;
}

/** A film camera: its room's feed shows it. `key`: another one is a cut. */
export interface Shot { feed: RoomId; key: string; x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number }

/** His blows: low over the table, from the bench: the thermostat, his face and the hammer over it. */
const blows = (): Shot => ({ feed: 'kitchen', key: 'hammer', x: ANVIL.x + .5, y: 1.12, z: ANVIL.z - .85, tx: ANVIL.x - .14, ty: 1.13, tz: ANVIL.z + .55, fov: 62 });
/** In pieces: close over the table, his hands and the hammer behind it. */
const pieces = (): Shot => ({ feed: 'kitchen', key: 'hammer:pieces', x: ANVIL.x - .02, y: ANVIL.y + .62, z: ANVIL.z - .5, tx: ANVIL.x + .08, ty: ANVIL.y + .06, tz: ANVIL.z + .06, fov: 52 });
/** The pull: from the wall beside the bench, both of them from head to knee with the thermostat in the middle. It creeps in (`near`, 0 to 1);
 *  `lost`: it follows the thermostat back under the hammer. */
const hold = (near: number, shake: number, lost: number): Shot => {
  const to = { x: TUG.x - .25, y: 1.2, z: TUG.z }, on = (a: number, b: number) => a + (b - a) * lost;
  return { feed: 'kitchen', key: 'hammer:hold', x: TUG.x - .3, y: 1.4 + .15 * lost + shake, z: TUG.z - 1.16 + .12 * near - .12 * lost, tx: on(to.x, ANVIL.x - .3), ty: on(to.y, 1.12) + shake * .6, tz: on(to.z, ANVIL.z + .25), fov: 69 - 3 * near + 6 * lost };
};

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
/** A clock that runs on between two of the server's ticks, `by` ticks further than before: the pictures come oftener than
 *  the ticks, and what moves by the whole tick stands still in two of three. It never leaves the tick it is in. */
export const flowing = (was: number, by: number, tick: number) => Math.max(tick, Math.min(tick + 1, was + Math.max(0, by)));


/** M-128: beside the two of them, at the height of the arm he has; it creeps in while they pull, and stays on them when he drags them off. */
function struggle(it: ChaseView, tick: number, shake: number): Shot | undefined {
  if (!it.stand) return undefined;
  const near = Math.max(0, Math.min(1, (tick - it.since) / (4 * HZ))), { x, z, tx, tz } = struggleEye({ ...it.stand, far: it.stand.far * (1 - .1 * near) });
  return { feed: it.stand.room, key: 'struggle' + it.who, x, y: 1.35 + shake, z, tx, ty: 1.12 + shake * .5, tz, fov: 52 };
}

/** M-117, in the red room (the real one's coordinates). While it sits there: from the foot of the bed, low, creeping in as it bends forward. Getting up: from
 *  the door, where whoever is in there has to go. */
function possessed({ t, up }: BedView): Shot {
  const part = (from: number, to: number) => { const k = Math.min(1, Math.max(0, (t - from) / (to - from))); return k * k * (3 - 2 * k); };
  // It turns to the bed's side and puts its feet down: the camera goes along, then closer.
  const along = part(FILM.sat, FILM.seated), near = part(FILM.seated - 1.5, FILM.leant);
  const [x, y, z, tx, ty, tz, fov] = up ? [4.55, 1.45, 4.3, 3.4, .98, 1.6, 50] : [2.35 + .75 * along + .15 * near, 1.2, 3.7 - .15 * along - .35 * near, 2.95 + .7 * along, .92 + .08 * near, 1.35 + .2 * along, 46];
  return { feed: RED.door, key: up ? 'red:up' : 'red:sits', x: x + RED.dx, y, z, tx: tx + RED.dx, ty, tz, fov };
}
/** From when on the TV shows it: it is sitting up. */
const SITS = FILM.out + 3;
/** Caught in there: the picture is black, on the TV as on their phone. */
export const blackOut = (red: Snapshot['red'], tick: number) => !!red?.caught && tick >= red.caught.tick && tick - red.caught.tick < REDROOM.blackTicks;

/** M-115b: in Sebi's room, low before the door, at the height of who sits. In the quiet it creeps in, and a blow throws it back. */
function door(it: DoorView, tick: number, calm: boolean): Shot {
  const t = tick / HZ, seated = it.who.length > 2, last = it.blows.at(-1), quiet = it.quiet.at(-1);
  const since = last ? t - last.tick / HZ : 9, shake = last && !calm && since >= 0 && since < .4 ? last.hard * .03 * Math.sin(since * 55) * (1 - since / .4) : 0;
  const from = quiet ? t - quiet.from / HZ : -1, gone = quiet?.to === undefined ? 0 : t - quiet.to / HZ;
  const near = from <= 0 ? 0 : Math.min(1, (from - Math.max(0, gone)) / 3) * Math.max(0, 1 - Math.max(0, gone) * 4);
  const eye = atDoor(-.72 - (calm ? 0 : .08 * Math.sin(t * .4)), FAR[Math.max(1, Math.min(4, it.who.length)) - 1] - .25 * near), at = atDoor(-.03, .2);
  return { feed: 'sebi', key: 'door', x: eye.x, y: (seated ? 1 : 1.02) + shake, z: eye.z, tx: at.x, ty: (seated ? .84 : .86) + shake * .6, tz: at.z, fov: 45 };
}
/** Metres from the door, by how many hold it. */
const FAR = [2.75, 2.85, 2.95, 3.15];

const HUNTS: ReadonlySet<string | undefined> = new Set(['Hunt', 'EjectPlayer', 'Carry', 'LockUp', 'Lecture']);
/** Sebi is after somebody, or about to be: the TV is needed for its cameras and its warning. */
const hunting = (sebi: Snapshot['sebi']) => HUNTS.has(sebi?.state) || sebi?.cycle?.phase === 'signs' || sebi?.cycle?.phase === 'hunt';
/** The film camera of this tick (or between two of them), if any. `wall`: the TV: it goes there with his first blow already, while the phones still run to him. */
export function shotOf(state: Pick<Snapshot, 'moment' | 'vermin' | 'finale' | 'red' | 'sebi' | 'phase' | 'calm' | 'players'>, tick: number, wall: boolean): Shot | undefined {
  if (state.phase !== 'playing') return undefined;
  const it = state.moment;
  if (state.red?.broken) return pieces();
  // A short jolt after each thrust; none in a calm room.
  const jolt = (at?: number, size = .02) => { const t = at === undefined || state.calm ? 1 : (tick - at) / HZ; return t < 0 || t > .35 ? 0 : Math.sin(t * 60) * size * (1 - t / .35); };
  if (it?.kind === 'hammer') return hold(Math.max(0, Math.min(1, (tick - it.since) / (4 * HZ))), it.end && !it.end.won ? jolt(it.end.tick + FINALE.strikeTicks, .03) : jolt(it.thrust), it.end && !it.end.won ? smooth((tick - it.end.tick) / (.6 * HZ)) : 0);
  if (it?.kind === 'door' && it.door) return door(it.door, tick, !!state.calm);
  if (it?.kind === 'chase') return struggle(it, tick, jolt([...it.marks ?? []].reverse().find((mark) => mark.hit !== undefined)?.said));
  const f = state.finale;
  if (wall && f?.blows && state.red?.thermostat === 'table' && state.sebi?.state === 'Smash') return blows();
  if (wall && state.red?.bed && (state.red.bed.t >= SITS || state.red.bed.up)) return possessed(state.red.bed);
  if (wall && blackOut(state.red, tick)) return { ...possessed({ who: 'klax', t: FILM.up, up: true }), key: 'red:black' };
  // M-129: the washing machine and the cockroaches, on the TV only: the game goes on for everybody else, so once Sebi is after somebody the cameras are back.
  if (wall && state.vermin?.film && !hunting(state.sebi)) return filmShot((tick - state.vermin.film.since) / HZ, state.calm);
  const brush = state.vermin?.brush, on = wall && brush && !hunting(state.sebi) ? state.players.find((p) => p.character === brush.who) : undefined;
  if (on) return brushShot(on);
  return undefined;
}

/** Puts a page's camera there. Framed for 16:9: a narrower screen sees the same width. */
export function aim(camera: PerspectiveCamera, shot: Pick<Shot, 'x' | 'y' | 'z' | 'tx' | 'ty' | 'tz' | 'fov'>) {
  camera.position.set(shot.x, shot.y, shot.z);
  camera.fov = 2 * Math.atan(Math.tan(shot.fov * Math.PI / 360) * Math.max(1, 16 / 9 / camera.aspect)) * 180 / Math.PI;
  camera.lookAt(shot.tx, shot.ty, shot.tz);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
