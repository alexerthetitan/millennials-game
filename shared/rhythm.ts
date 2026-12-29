// M-180: the rhythm of the story. The game is played once, so every chase is set off by a step of the quest, never by a clock or by luck.
// Which step sets off which, in the order of the story; server/rhythm.ts keeps what has been. (The plan: the vault, "M-180 - Rhythm of the chases".)
import { HZ } from './constants.ts';

/** All twelve, in the order they come. */
export const STORY = ['bill', 'slipper', 'bath', 'race', 'redDoor', 'balcony', 'bookcase', 'stairs', 'roachman', 'rail', 'fridge', 'ankle'] as const;
export type StoryChase = (typeof STORY)[number];

/** The red door's key, as a target of USE, and where it lies: on the white sheet of his bed. */
export const RED_KEY = 'redKey';
export const KEY_LIES = { x: 3.36, z: 1.22, y: .56 } as const;

/** How long a game is, all in one place: these numbers, and PACE (shared/constants.ts), how long a degree takes for one to four players. */
export const RHYTHM = {
  /** Those the game plays. A card that is merged later adds its name here and its start in the Room; without its name its step is skipped
   *  whole: nothing waits for it, no goal speaks of it, no quiet follows. */
  plays: ['bill', 'slipper', 'bath', 'race', 'redDoor', 'balcony', 'bookcase', 'stairs', 'roachman', 'rail', 'fridge', 'ankle'] as readonly StoryChase[],
  /** After each: nobody is hunted and nothing else happens for so long, and the next goal comes at its end. */
  quietTicks: 60 * HZ,
  /** M-182: he hunts them through the flat so often before 16 °C, and comes by so often on a floor. */
  roams: 1,
  /** M-182, what sets a scene off while he is on his way to it: a hold of `holdTicks`, slower from `slows` (0 to 1) on and never full until he is
   *  there. Whoever began it and walks off has it for `keepTicks` more; is nobody left who could, he comes all the same and waits `awaitTicks`. He waits for them `near` metres from their place, after `nearTicks` twice as far, after as long again anywhere in the room. */
  cue: { holdTicks: 2 * HZ, slows: .6, pace: .2, keepTicks: 4 * HZ, awaitTicks: 15 * HZ, near: 2.5, nearTicks: 8 * HZ, leadTicks: 3 * HZ },
  /** He switches the thermostat off unseen, or after so long under their eyes. */
  campTicks: 40 * HZ,
  /** The heat has waited so long at a `most` for somebody to go into the kitchen or the bathroom: the goal says where it is still cold. */
  coldTicks: 30 * HZ,
  /** M-182: so long at most he pulls somebody along to where they fight. */
  pullTicks: 8 * HZ,
  /** Before 16 °C: from so many degrees on the step can be taken, and until the chase was there it gets no warmer than `most`. */
  heat: { bill: { from: 0, most: 3 }, slipper: { from: 6, most: 6 }, bath: { from: 8, most: 9 }, race: { from: 12, most: 12 }, redDoor: { from: 14, most: 15 } } as Partial<Record<StoryChase, { from: number; most: number }>>,
  /** M-191: the three scenes before 14 °C begin where he has meddled with the heating (server/room.ts, `errands`). At each thing he does he
   *  stands for `doTicks`; done, he paces the hall near by, `paceTicks` at each end, until somebody comes to undo it. */
  errand: { doTicks: 1.5 * HZ, paceTicks: 5 * HZ },
  /** M-191: until 16 °C he shuts a radiator about so often, going there for it, with one player so many times more seldom. THE number for how
   *  busy the radiators keep them. Never the one somebody stands at (`near` metres), never the last `leaves` that are open. Has he come with
   *  the bill for `missedTicks` and met nobody, he does one first. */
  chores: { everyTicks: 60 * HZ, alone: 1.5, near: 1.6, leaves: 1, missedTicks: 40 * HZ },
  /** The ending, after the fridge: he drags himself off and leaves them alone for so long, and it heats slower (a degree in `lateTicks`), so that a
   *  minute lies between that chase and the last one. Pushed over again and again he is out of breath for `tiredTicks` longer each time, up to
   *  `tiredMost`: nobody is stuck there for good. */
  ending: { restTicks: 55 * HZ, lateTicks: 30 * HZ, tiredTicks: 4 * HZ, tiredMost: 24 * HZ },
} as const;
