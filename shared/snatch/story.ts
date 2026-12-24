// M-095: Sebi snatches the thermostat at the red door: a film of 8 seconds over the whole TV and every phone, everybody ends on the floor,
// and their eyes open as in Baia 2 (M-081). The server keeps its time; the pictures were made with tools/snatch/, one film for each
// carrier and whoever else is there.
import { HZ, SNATCH, type Character } from '../constants.ts';
import type { StairsView } from '../protocol.ts';

type Taken = StairsView['taken'];
/** The order in which the others take their places in the film. */
const PLACES: readonly Character[] = ['rada', 'marica', 'klax', 'alex'];
/** The carrier first, then the others. */
export const castOf = (carrier: Character, there: readonly Character[]) => [carrier, ...PLACES.filter((who) => who !== carrier && there.includes(who))];
/** The film is on. */
export const filmOn = (taken: Taken, tick: number) => !!taken && tick < taken.tick + SNATCH.filmTicks;
/** The film, and the dark after it until their eyes are open: the round stands still. */
export const snatching = (taken: Taken, tick: number) => !!taken && tick < taken.tick + SNATCH.stillTicks;
/** Seconds into the film. */
export const filmTime = (taken: NonNullable<Taken>, tick: number) => (tick - taken.tick) / HZ;

/** ms: more than snapshots jitter. */
export const JUMP = 500;
/** When something began, by one more snapshot: the one that came fastest knows best, unless this page missed a pause. */
export const steady = (was: number, now: number) => now - was > JUMP ? now : Math.min(was, now);
