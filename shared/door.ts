// M-115b: the door at the end. The thermostat hangs again at 23 °C, Sebi's door falls shut, and everybody holds it with their backs and
// taps while he throws himself against it. Between the blows he goes quiet and listens: whoever touches the screen then, or moves the
// phone, is heard. The numbers, the order of the blows, who stands where, and the way from the scene to the flat. The rules:
// server/door.ts; the bodies: shared/players/door/holding.ts. All numbers are starting values, to tune by playing.
import { HZ, type Character } from './constants.ts';
import { hinges } from './level/swing.ts';

export const DOOR_ID = 'sebi';
export const DOOR = {
  /** The bar runs from 0 (his) to 1 (theirs): held to the end of the script is won. */
  start: .5,
  /** One tap, shared by how many tap: about 4 a second each is enough, alone too. */
  tap: .06,
  /** What he takes a second, and in a blow of strength 1. */
  pull: .1, blow: .13,
  /** Each one lost makes him so much weaker in the next, so many times at most. */
  easier: .1, steps: 3,
  /** It is quiet: a tap still on its way, or a phone still in motion, is not heard yet. */
  graceTicks: HZ,
  /** Heard: so long after it he strikes, so hard, and so much of the bar is gone besides. */
  heardTicks: 5, heard: 1.5, heardCosts: .12, /** And the blow after that one comes so soon. */ heardNext: .9 * HZ,
  /** How long the picture stays once it is decided. */
  wonTicks: 1.5 * HZ, lostTicks: 1.2 * HZ,
  /** The blow he comes through with. */
  through: 1.6,
} as const;

/** What a phone calls moving (client/still.ts): metres a second squared off its own rest, and degrees a second, `jolts` times within
 *  `within` ms, `apart` ms between two (a phone reports 60 times a second: one knock is many readings). A hand that trembles stays under it. To be tuned on real phones. */
export const STILL = { push: 2.2, spin: 55, jolts: 3, apart: 100, within: 600, /** Pixels of mouse within that time. */ mouse: 90 } as const;

/** `blow`: how hard, 1 is a full one, `after` so many ticks. `quiet`: he listens for so long. */
export type DoorStep = { blow: number; after: number } | { quiet: number };
const s = (seconds: number) => Math.round(seconds * HZ);
/** Another one each time round, never chance. */
export const SCRIPTS: readonly (readonly DoorStep[])[] = [
  [{ blow: .8, after: s(1.6) }, { blow: .9, after: s(1.3) }, { blow: 1, after: s(1.2) }, { quiet: s(3.8) }, { blow: .8, after: s(.2) },
    { blow: .9, after: s(1.4) }, { blow: 1, after: s(1.2) }, { quiet: s(2.8) }, { blow: 1, after: s(.2) }, { blow: 1, after: s(1.1) }, { blow: 1.2, after: s(1.1) }],
  [{ blow: .8, after: s(1.6) }, { blow: 1, after: s(1.4) }, { quiet: s(3.2) }, { blow: .8, after: s(.2) }, { blow: .9, after: s(1.2) },
    { blow: 1, after: s(1.1) }, { blow: .9, after: s(1.2) }, { quiet: s(3.6) }, { blow: 1, after: s(.2) }, { blow: 1.2, after: s(1.2) }],
];
/** After the last blow. */
export const DOOR_REST = s(1.4);

export interface DoorView {
  /** At the door, in the order of their places (`doorRows`). */
  who: Character[];
  /** So far: at which tick, how hard. */
  blows: { tick: number; hard: number }[];
  quiet: { from: number; to?: number }[];
  /** The last one he heard. */
  heard?: { who: Character; tick: number };
}
/** He listens at this tick. */
export const listening = (it: Pick<DoorView, 'quiet'>, tick: number) => it.quiet.some(({ from, to }) => tick >= from && (to === undefined || tick < to));

/** Half of the shoulders with idle arms, metres. */
const WIDE: Record<Character, number> = { klax: .27, alex: .27, rada: .275, marica: .3 };
export interface DoorPlace { who: Character; /** Metres from the middle of the leaf towards the hinge. */ x: number; seated: boolean }
/** Who stands at the door and who sits before them: the leaf takes two backs. The side wall is only 15 cm from the hinge: everybody keeps to the handle. */
export function doorRows(who: readonly Character[]): DoorPlace[] {
  const [a, b] = who, pair = b ? Math.max(.295, (WIDE[a] + WIDE[b]) / 2 + .01) : 0, seated = who.slice(2);
  return [
    ...a ? [{ who: a, x: b ? -pair - .06 : .12, seated: false }] : [], ...b ? [{ who: b, x: pair - .06, seated: false }] : [],
    ...seated.map((it, i) => ({ who: it, x: seated.length === 1 ? -.045 : i ? .235 : -.35, seated: true })),
  ];
}
/** The hinge, and the side wall, from the middle of the leaf. */
export const HINGE = .41, SIDE = .561;

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A hit: all its speed at the first moment, none at the end (`up` seconds). A soft start and a stop read as a jerk. */
export const struck = (d: number, up: number) => 1 - (1 - Math.max(0, Math.min(1, d / up))) ** 2;
/** How far the leaf stands open (radians) at `t` seconds: in at once, pushed back slowly. */
export function doorGap(t: number, blows: readonly { t: number; hard: number }[]) {
  let open = 0;
  for (const { t: at, hard } of blows) { const d = t - at; if (d >= 0) open = Math.max(open, hard * .16 * struck(d, .18) * (1 - smooth(.12, .75 + .35 * hard, d))); }
  return open;
}

/** A place in the flat: `x` from the middle of the leaf towards the hinge, `z` metres into the room from its face. */
export function atDoor(x: number, z: number) {
  const { x: hx, z: hz, along, out } = hinges.get(DOOR_ID)!, far = HINGE - x;
  return { x: hx + along.x * far + out.x * z, z: hz + along.z * far + out.z * z };
}
/** The way into the room, as a body's yaw. */
export const doorYaw = () => { const { out } = hinges.get(DOOR_ID)!; return Math.atan2(-out.x, -out.z); };
