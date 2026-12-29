// A moment: every screen of the room shows the same film camera, and everybody taps against Sebi. The hammer in the kitchen is the first
// (M-115a); the door of the ending (M-115b) takes the same one: docs/cards/M-115-moment.md says how. The rules are in
// server/moment.ts, the bar and the full-screen page part in shared/momentbar.ts.
import { burstEye, bursting } from './reddoor/scene.ts';
import type { PerspectiveCamera } from 'three';
import type { ChaseView } from './chases.ts';
import { HZ, REDROOM, type Character } from './constants.ts';
import { ANVIL, FINALE, SMITH } from './finale.ts';
import { RED, type RoomId } from './level/apartment.ts';
import { FILM, type BedView } from './possessed.ts';
import { onCase } from './level/motion.ts';
import { backing, gone, shoulderEye } from './level/shoulder.ts';
import { heard } from './act1/slipper.ts';
import { act2, act2Eye } from './act2/stage.ts';
import { friendSeen } from './friendplace.ts';
import { act4, stairsEye } from './act4/stage.ts';
import { asStruggle } from './act3/stage.ts';
import { railChase, railEye } from './rail/stage.ts';
import { act5, ankleEye } from './act5/stage.ts';
import { roachChase, roachEye } from './roachman/stage.ts';
import { atFridge, fridgeEye } from './act5/fridge/stage.ts';
import { lastEye, lastOne, seenIn } from './last/scene.ts';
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
  /** M-115a, the hammer: the choice and the push, only for `who`; no bar. */
  chase?: ChaseView;
  /** The hammer, lost: a hand on it, a push at the wrong moment, or nothing at all. */
  how?: 'take' | 'missed' | 'late';
  /** M-115b: who holds the door, his blows and when he listens. */
  door?: DoorView;
}

/** The choices and presses on the screens now: a chase's, or the hammer's. */
export const chaseOf = (it?: MomentView | ChaseView) => it?.kind === 'chase' ? it : it?.chase;

/** A film camera: its room's feed shows it. `key`: another one is a cut. `light`: of the TV's film lamp, for this picture. */
export interface Shot { feed: RoomId; key: string; x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number; light?: number; /** M-145: how light Marica's jacket is drawn, where one looks up into it. */ lining?: number }
/** Where a film camera stands and looks. */
export type Frame = Omit<Shot, 'feed' | 'key' | 'light' | 'lining'>;

/** His blows: low over the table, from the bench: the thermostat, his face and the hammer over it. */
const blows = (): Shot => ({ feed: 'kitchen', key: 'hammer', x: ANVIL.x + .5, y: 1.12, z: ANVIL.z - .85, tx: ANVIL.x - .14, ty: 1.13, tz: ANVIL.z + .55, fov: 62 });
/** In pieces: close over the table, his hands and the hammer behind it. */
const pieces = (): Shot => ({ feed: 'kitchen', key: 'hammer:pieces', x: ANVIL.x - .02, y: ANVIL.y + .62, z: ANVIL.z - .5, tx: ANVIL.x + .08, ty: ANVIL.y + .06, tz: ANVIL.z + .06, fov: 52 });
/** The choice: from the wall beside the bench, both of them from head to knee. It creeps in (`near`, 0 to 1); `lost`: it goes down to the hand
 *  under the hammer, and after the blow up again to their faces. */
const choice = (near: number, shake: number, lost: number): Shot => {
  const on = (a: number, b: number) => a + (b - a) * lost;
  return { feed: 'kitchen', key: 'hammer:choice', x: on(SMITH.x - .55, ANVIL.x - .35), y: 1.42 + .1 * lost + shake, z: ANVIL.z - .85 + .1 * near, tx: on(SMITH.x - .5, ANVIL.x - .22), ty: on(1.2, .98) + shake * .6, tz: on(SMITH.z - .1, ANVIL.z + .2), fov: 74 - 3 * near - 8 * lost };
};
/** Pushed: from low over the counter, close at their side: the hands on him, the way back and the fall go across one picture. It leans
 *  over the edge after him; under the wall cupboards (their edge is 1.45 up, .35 out): so it starts low, looking up. */
const falls = (u: number, shake: number): Shot => {
  // The eye goes down after the shoulders do: his face stays in the picture from the touch to the floor.
  const goes = smooth((u - .12) / .5), sinks = smooth((u - .2) / .5), on = (a: number, b: number) => a + (b - a) * goes;
  return { feed: 'kitchen', key: 'hammer:fall', x: SMITH.x + on(-.28, -.24), y: on(1.18, 1.42) + shake, z: SMITH.z + on(.62, .32), tx: SMITH.x + on(-.06, .56), ty: 1.5 - 1.08 * sinks - shake, tz: SMITH.z + on(-.1, -.12), fov: on(74, 64), light: .65 };
};
/** On the floor: from where they stand, down at him; it creeps in on his face. */
const hate = (near: number): Shot => ({ feed: 'kitchen', key: 'hammer:hate', x: SMITH.x - .42 + .2 * near, y: 1.3 - .1 * near, z: SMITH.z + .06, tx: SMITH.x + .55, ty: .74, tz: SMITH.z - .16, fov: 44 - 8 * near, light: .42 });

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
/** A clock that runs on between two of the server's ticks, `by` ticks further than before: the pictures come oftener than
 *  the ticks, and what moves by the whole tick stands still in two of three. It never leaves the tick it is in. */
export const flowing = (was: number, by: number, tick: number) => Math.max(tick, Math.min(tick + .999, was + Math.max(0, by)));

/** Seconds after the push: the cut to his fall, he hits the floor, the cut to his face. */
const CUTS = { fall: .24, lands: .88, hate: 1.95 } as const;

/** M-128: beside the two of them, at the height of his shoulder, on the side they hang on; it creeps in while they fight, and goes along as
 *  he carries them. `up`: metres the floor under them is higher (the fallen case). */
function struggle(it: ChaseView, tick: number, shake: number, up: number): Shot | undefined {
  if (!it.stand) return undefined;
  // M-130: a chase in its own place brings its shots.
  const { eye } = it.stand;
  if (eye) {
    const { from, to = from } = eye, share = Math.max(0, Math.min(1, (tick - eye.since) / (eye.ticks ?? 1))), k = share * share * (3 - 2 * share), at = (name: keyof Frame) => from[name] + (to[name] - from[name]) * k;
    return { feed: eye.room ?? it.stand.room, key: it.id + it.since + eye.key, x: at('x'), y: at('y') + shake, z: at('z'), tx: at('tx'), ty: at('ty') + shake * .5, tz: at('tz'), fov: at('fov') };
  }
  const near = smooth((tick - it.since) / (4 * HZ)), off = backing(it, tick), { x, z, tx, tz } = shoulderEye({ ...it.stand, far: it.stand.far * (1 - .05 * near) }, gone(it, tick), off);
  // (Back on the floor: their feet are in it too.)
  const down = it.part === 'loose' ? smooth((tick - it.at) / HZ / .5) : 0;
  return { feed: it.stand.room, key: 'struggle' + it.who, x, y: 1.45 + .1 * off + up + shake, z, tx, ty: 1.2 - .2 * down + .1 * off + up + shake * .5, tz, fov: 60 + 6 * down + 8 * Math.max(0, 2.1 - it.stand.far) / .6 };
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
/** M-196: and until when: then the room is back, or nobody at the TV sees who is searching in there. */
const SEEN = FILM.sat + 1;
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
export const hunting = (sebi: Snapshot['sebi']) => HUNTS.has(sebi?.state) || sebi?.cycle?.phase === 'signs' || sebi?.cycle?.phase === 'hunt';
/** The film camera of this tick (or between two of them), if any. `wall`: the TV: it goes there with his first blow already, while the phones still run to him. */
export function shotOf(state: Pick<Snapshot, 'moment' | 'vermin' | 'finale' | 'red' | 'sebi' | 'phase' | 'calm'> & Partial<Pick<Snapshot, 'players' | 'closed'>>, tick: number, wall: boolean): Shot | undefined {
  if (state.phase !== 'playing') return undefined;
  const it = state.moment;
  if (state.red?.broken) return pieces();
  // A short jolt after each thrust; none in a calm room.
  const jolt = (at?: number, size = .02) => { const t = at === undefined || state.calm ? 1 : (tick - at) / HZ; return t < 0 || t > .35 ? 0 : Math.sin(t * 60) * size * (1 - t / .35); };
  if (it?.kind === 'hammer') {
    const u = it.end ? (tick - it.end.tick) / HZ : 0, lost = it.end && !it.end.won;
    // Cut just before their hands land on him; and once more when he has sat up.
    if (it.end?.won && u >= CUTS.fall) return u < CUTS.hate ? falls(u - CUTS.fall, jolt(it.end.tick + CUTS.lands * HZ, .04)) : hate(smooth((u - CUTS.hate) / 3));
    return choice(Math.max(0, Math.min(1, (tick - it.since) / (4 * HZ))), lost ? jolt(it.end!.tick + FINALE.strikeTicks, .03) : 0, lost ? smooth(u / .6) * (1 - .85 * smooth((u - FINALE.strikeTicks / HZ - .15) / .5)) : 0);
  }
  // M-140: his hand on somebody's ear: the TV only, the phones play on.
  // M-201: and as he tears somebody out of their hiding place.
  const grab = state.sebi?.grab?.film ?? state.sebi?.flung?.film;
  if (wall && grab && !it && tick >= grab.since && tick < grab.until) {
    const k = smooth((tick - grab.since) / (grab.until - grab.since)), at = (name: keyof Frame) => grab.from[name] + (grab.to[name] - grab.from[name]) * k;
    return { feed: grab.room, key: 'grab' + grab.since, x: at('x'), y: at('y'), z: at('z'), tx: at('tx'), ty: at('ty'), tz: at('tz'), fov: at('fov') };
  }
  if (it?.kind === 'door' && it.door) return door(it.door, tick, !!state.calm);
  const hung = it?.kind === 'chase' ? asStruggle(it) : undefined;
  if (hung) return struggle(hung, tick, jolt([...hung.marks ?? []].reverse().find((mark) => mark.hit !== undefined)?.said), 0);
  if (it?.kind === 'chase' && act2(it)) return act2Eye(it, tick, state.players?.find((p) => p.character === it.who), state.calm);
  if (it?.kind === 'chase' && act4(it)) return stairsEye(it, tick);
  if (it?.kind === 'chase' && railChase(it)) return railEye(it, tick);
  if (it?.kind === 'chase' && act5(it)) return ankleEye(it, tick);
  if (it?.kind === 'chase' && roachChase(it)) return roachEye(it, tick);
  if (it?.kind === 'chase' && atFridge(it)) return fridgeEye(it, tick);
  if (lastOne(it)) return lastEye(it, tick);
  if (bursting(it)) return burstEye(it, tick);
  if (it?.kind === 'chase') {
    // (The slipper from his hand: when it hits them, not when they were too late.)
    const hits = it.id === 'slipper' && (it.part === 'cut' && it.marks?.[0]?.hit === false || it.part === 'round' && it.marks?.[1]?.hit === false) ? it.at + heard(it)! : undefined;
    return struggle(it, tick, jolt(hits ?? [...it.marks ?? []].reverse().find((mark) => mark.hit !== undefined)?.said), it.stand ? onCase(it.stand, state.closed ?? []) : 0);
  }
  const f = state.finale;
  if (wall && f?.blows && state.red?.thermostat === 'table' && state.sebi?.state === 'Smash') return blows();
  if (wall && state.red?.bed && (state.red.bed.t >= SITS && state.red.bed.t < SEEN || state.red.bed.up)) return possessed(state.red.bed);
  if (wall && blackOut(state.red, tick)) return { ...possessed({ who: 'klax', t: FILM.up, up: true }), key: 'red:black' };
  // M-129: the washing machine and the cockroaches, on the TV only: the game goes on for everybody else, so once Sebi is after somebody the cameras are back.
  if (wall && state.vermin?.film && !hunting(state.sebi)) return filmShot((tick - state.vermin.film.since) / HZ, state.calm, state.vermin.film.who);
  const brush = state.vermin?.brush, on = wall && brush && !hunting(state.sebi) ? state.players?.find((p) => p.character === brush.who) : undefined;
  if (on) return brushShot(on);
  return undefined;
}

/** M-184: a chase is filmed with the two of them only; whoever is still running out of its room is seen doing it. (The red door's has all of them in it, M-160.) */
export function leftOut({ moment, players }: Pick<Snapshot, 'moment' | 'players'>): Character[] {
  // (M-197: nor do those who are in the finale's.)
  const cast = lastOne(moment) ? seenIn(moment) : moment?.kind === 'chase' && moment.id === 'fridge' ? moment.cast ?? [] : [];
  return moment?.kind === 'chase' && moment.id !== 'burst' ? players.filter((p) => p.character !== moment.who && !cast.includes(p.character) && p.character !== friendSeen(moment) && !p.flees).map((p) => p.character) : [];
}

/** Puts a page's camera there. Framed for 16:9: a narrower screen sees the same width. */
export function aim(camera: PerspectiveCamera, shot: Pick<Shot, 'x' | 'y' | 'z' | 'tx' | 'ty' | 'tz' | 'fov'>) {
  camera.position.set(shot.x, shot.y, shot.z);
  camera.fov = 2 * Math.atan(Math.tan(shot.fov * Math.PI / 360) * Math.max(1, 16 / 9 / camera.aspect)) * 180 / Math.PI;
  camera.lookAt(shot.tx, shot.ty, shot.tz);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
