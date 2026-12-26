// A moment: every screen of the room shows the same film camera, and everybody taps against Sebi. The hammer in the kitchen is the first
// (M-115a); the door of the ending (M-115b) takes the same one: docs/cards/M-115-moment.md says how. The rules are in
// server/moment.ts, the bar and the full-screen page part in shared/momentbar.ts.
import type { PerspectiveCamera } from 'three';
import { HZ, type Character } from './constants.ts';
import { ANVIL, TUG } from './finale.ts';
import type { RoomId } from './level/apartment.ts';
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
} as const;

/** M-129: 'brush' is one player's own, in the normal picture (shared/vermin.ts); the others have the film camera. */
export type MomentKind = 'hammer' | 'brush';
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
}

/** A film camera: its room's feed shows it. `key`: another one is a cut. */
export interface Shot { feed: RoomId; key: string; x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number }

/** His blows: low over the table, from the bench: the thermostat, his face and the hammer over it. */
const blows = (): Shot => ({ feed: 'kitchen', key: 'hammer', x: ANVIL.x + .5, y: 1.12, z: ANVIL.z - .85, tx: ANVIL.x - .14, ty: 1.13, tz: ANVIL.z + .55, fov: 62 });
/** The pull: from the wall beside the bench, both of them from head to knee with the thermostat in the middle. It creeps in (`near`, 0 to 1). */
const hold = (near: number, shake: number): Shot => ({ feed: 'kitchen', key: 'hammer:hold', x: TUG.x - .3, y: 1.4 + shake, z: TUG.z - 1.16 + .12 * near, tx: TUG.x - .25, ty: 1.14 + shake * .6, tz: TUG.z, fov: 66 - 3 * near });

const HUNTS: ReadonlySet<string | undefined> = new Set(['Hunt', 'EjectPlayer', 'Carry', 'LockUp', 'Lecture']);
/** Sebi is after somebody, or about to be: the TV is needed for its cameras and its warning. */
const hunting = (sebi: Snapshot['sebi']) => HUNTS.has(sebi?.state) || sebi?.cycle?.phase === 'signs' || sebi?.cycle?.phase === 'hunt';
/** The film camera of this tick, if any. `wall`: the TV: it goes there with his first blow already, while the phones still run to him. */
export function shotOf(state: Pick<Snapshot, 'moment' | 'vermin' | 'finale' | 'red' | 'sebi' | 'phase' | 'calm' | 'players'>, tick: number, wall: boolean): Shot | undefined {
  if (state.phase !== 'playing') return undefined;
  const it = state.moment;
  // A short jolt after each thrust; none in a calm room.
  const jolt = (at?: number, size = .02) => { const t = at === undefined || state.calm ? 1 : (tick - at) / HZ; return t < 0 || t > .35 ? 0 : Math.sin(t * 60) * size * (1 - t / .35); };
  if (state.vermin?.film) return filmShot((tick - state.vermin.film.since) / HZ, state.calm);
  if (it?.kind === 'hammer') return hold(Math.max(0, Math.min(1, (tick - it.since) / (4 * HZ))), jolt(it.thrust));
  const f = state.finale;
  if (wall && f?.blows && state.red?.thermostat === 'table' && state.sebi?.state === 'Smash') return blows();
  // M-129: the cockroaches, on the TV only: the game goes on for everybody else, so once Sebi is after somebody the cameras are back.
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
