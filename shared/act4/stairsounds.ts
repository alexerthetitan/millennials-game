// M-166: what is heard in chase 8, on the clips' own clock (tools/moves/stairs/plans.ts), so that slow motion slows it too: one step each time a shoe
// comes down, their palms on the landing, cloth where he has them. Low sounds only, and nothing before what makes it: nothing says he is coming.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Snapshot } from '../protocol.ts';
import { onFilm } from '../slowmo.ts';
import type { SoundName } from '../sound.ts';
import { act4 } from './stage.ts';
import { PARTS } from './stairs.ts';

type Heard = readonly [at: number, name: SoundName, volume: number];
const theirs = (...at: number[]): Heard[] => at.map((t) => [t, 'runStair', .8]), his = (...at: number[]): Heard[] => at.map((t) => [t, 'stairStep', .8]);
/** Up to the landing, both of them; his way round on the half-landing is out of the picture, but he is heard. */
const LAST = [...theirs(-1.2, -.9, -.6, -.3, 0), ...his(-1.22, -.95, -.68, -.41, -.14, .14, .41, .67)];
export const STAIRS_SOUNDS: Record<string, readonly Heard[]> = {
  StairsUp: [...theirs(0, .3, .6, .9, 1.2, 1.5, 1.8, 2.1, 2.4), ...his(-.05, .19, .43, .69, .96, 1.23, 1.5, 1.77, 2.04, 2.3)],
  // The toe against the edge; the left palm; and on they go.
  StairsOver: [...LAST, [.2, 'dropThud', .35], [.62, 'palmDown', .6], ...theirs(.76, 1.08, 1.35, 1.6, 1.85, 2.1), ...his(.93, 1.19, 1.46, 1.76, 2.06)],
  // Both palms, the knees; he comes up beside them; his fist in the shirt, and the jerk.
  StairsDown: [...LAST, [.2, 'dropThud', .35], [.62, 'palmDown', .6], [.79, 'palmDown', .6], [.8, 'bodyFall', .45], ...his(.98, 1.32, 1.68), [1.8, 'clothesDrop', .8], [1.86, 'shoveHit', .5]],
};

/** Where on its clip's clock a part began: a press comes when it comes, and the part after it goes on from there. */
let on: { part: string; at: number; from: number } | undefined;
function clock(it: ChaseView) {
  const piece = PARTS[it.part];
  if (!piece) return undefined;
  if (on?.part !== it.part || Math.abs(on.at - it.at) > HZ) {
    // (Only from the part just before it: a page that comes in later has the usual beginning.)
    const near = on && it.at >= on.at && it.at - on.at < 8 * HZ;
    on = { part: it.part, at: it.at, from: piece.on && near ? on!.from + (it.at - on!.at) / HZ : piece.from };
  }
  return { clip: piece.clip, from: on.from };
}
/** What begins between two snapshots. */
export function stairSounds(before: Snapshot, now: Snapshot): readonly Heard[] {
  const seen = (state: Snapshot) => { const { state: { moment }, tick } = onFilm(state, state.tick), it = moment?.kind === 'chase' ? moment : undefined; return it && act4(it) ? { it, tick } : undefined; };
  const is = seen(now), was = seen(before), at = is && clock(is.it);
  if (!is || !at) return [];
  const to = at.from + (is.tick - is.it.at) / HZ, since = was?.it.part === is.it.part ? at.from + (was.tick - was.it.at) / HZ : at.from - .001;
  return STAIRS_SOUNDS[at.clip].filter(([t]) => t > since && t <= to);
}
