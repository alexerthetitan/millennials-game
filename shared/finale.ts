// M-115a: the first half of the ending. The thermostat hangs again at 16 °C and the flat heats by itself to 20; then Sebi takes it to
// the kitchen table for his hammer, somebody snatches it, and from there it only heats in a hand, up to 23. The numbers and
// the kitchen spot: the server and the screens go by the same ones. All of them are starting values, to tune by playing.
import { HZ, type Character } from './constants.ts';
import { furniture, type Point } from './level/apartment.ts';
import { onLayout } from './level/layout.ts';

export const FINALE = {
  /** The rush: so long a degree, up to `rushTo`, whatever is open. */
  rushTicks: 5 * HZ, rushTo: 20,
  /** In a hand: so long a degree. */
  holdTicks: 20 * HZ,
  /** M-180: after the fridge: he drags himself off and leaves them alone for so long, and it heats slower, so that a minute lies between that chase and the last one. */
  restTicks: 55 * HZ, lateTicks: 30 * HZ,
  /** One blow every so often, the first after `firstTicks`; each costs a degree, and one at `breaksAt` breaks it. */
  blowTicks: 6 * HZ, firstTicks: 4 * HZ, breaksAt: 16,
  /** Kept from them, he strikes: so long the hammer is on its way down. */
  strikeTicks: 17,
  /** In pieces: so long it is seen like that before the round is lost. */
  brokenTicks: 1.4 * HZ,
  /** A hand glows from `glowTicks` on and lets go at `burnTicks`; empty, it cools as fast as it warmed. */
  glowTicks: 8 * HZ, burnTicks: 12 * HZ,
  /** Snatched from under his hammer: he catches nobody for so long. */
  graceTicks: 4 * HZ,
  /** M-180: every further time he is pushed over he is out of breath for so much longer, up to `tiredMost`: nobody is stuck in this for good. */
  tiredTicks: 4 * HZ, tiredMost: 24 * HZ,
  /** Pushed over: so long after it the thermostat is in their hand. */
  snatchTicks: 32,
  /** They have stepped back with it by then (the picture is on his face): he needs the room to get up. */
  awayTicks: 48,
  /** And so long he is on the floor: the two last parts of the scene (shared/chases.ts). */
  lieTicks: 106,
  /** Ticks after the push: the hands are on him; the chair goes; the hammer is on the table; he hits the floor; and his teeth slip on each other, at uneven times. */
  meetsTicks: 6, chairTicks: 10, knockTicks: 16, landsTicks: 17, grindTicks: [48, 57, 63, 76, 82, 95, 101],
  /** Metres a second: to fetch it, with it in his hand, and after whoever has it. */
  fetch: 2.4, carry: 1.7, chase: 1.9,
  /** A throw: within `aim` radians of the middle, `reach` metres at most; at nobody it lands `far` metres on. */
  aim: 25 * Math.PI / 180, reach: 8, far: 3, flight: 9, leastTicks: 6,
  /** From the table; what they set up for him counts this near. */
  take: 1.35, lure: 7,
  /** A door barred against him holds so long. */
  barTicks: 8 * HZ,
  /** Alone, with nobody to throw it to: he runs slower and strikes less often, and it heats faster. */
  soloChase: 1.4, soloBlowTicks: 16 * HZ, soloHoldTicks: 7 * HZ,
  /** How long a goal stays on the screens. */
  askTicks: 3 * HZ,
} as const;

/** Where it lies under his hammer, and where he stands to it: south of the table, where no chair is between them. */
export const ANVIL = { x: 0, y: .75, z: 0 }, SMITH = { x: 0, z: 0, yaw: 0 };
/** Where whoever grabs it stands: past the corner of the table, to his left. */
export const GRIP = { x: 0, z: 0 };
/** Metres they stumble back from GRIP, along the counter, when the hammer has come down (players/wrestling.ts plays the steps). */
export const STUMBLE = .6;
const onTable = () => {
  const { x, z, d } = furniture.find((f) => f.id === 'kitchenTable')!.box;
  Object.assign(SMITH, { x: x + .24, z: z + d + .29 });
  // As far from him as the hammer of his clip comes down (players/wrestling.ts).
  Object.assign(ANVIL, { x: SMITH.x - .04, z: SMITH.z - .64 });
  Object.assign(GRIP, { x: x - .53, z: z + d + .08 });
};
onTable();
onLayout(onTable);

/** It is in the air: from where, to where (it follows whoever it was thrown to), since `tick`. */
export interface Flight { from: Point; to: Point; who?: Character; tick: number; ticks: number }
export interface FinaleView {
  phase: 'rush' | 'chase';
  since: number;
  /** The goal of the moment, since `tick`. */
  ask?: { what: 'smash' | 'home'; tick: number };
  /** The next blow falls at this tick; how many have fallen. */
  next?: number;
  blows: number;
  /** One is left: no slow walk with it. */
  alone?: true;
  /** He was pushed over at this tick; he gets up once the picture is gone. */
  fell?: number;
  air?: Flight;
}

/** Where it is on its way, 0 to 1 of it: an arc. */
export function flying({ from, to, tick, ticks }: Flight, now: number) {
  const k = Math.max(0, Math.min(1, (now - tick) / ticks));
  return { x: from.x + (to.x - from.x) * k, y: 1.2 + 1.4 * k * (1 - k), z: from.z + (to.z - from.z) * k };
}
