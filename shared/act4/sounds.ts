// M-168: what is heard in chase 10, by the picture's own seconds in each part, so that slow motion slows it too. Low sounds only, and none before his hand is
// on the leg: nothing says it is coming. Their feet: one step each time a foot comes down in the clip (tools/moves/rail/scene.ts, `run`).
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { onFilm } from '../slowmo.ts';
import type { SoundName } from '../sound.ts';
import { act4 } from './stage.ts';

type Heard = readonly [at: number, name: SoundName, volume: number];
const feet = (volume: number, ...at: number[]): Heard[] => at.map((t) => [t, 'stairStep', volume]);
export const RAIL_SOUNDS: Record<string, readonly Heard[]> = {
  run: [...feet(.55, .18, .41, .64, .87, 1.1, 1.33, 1.56), ...feet(.75, 1.91, 2.14, 2.37, 2.6), [2.64, 'shoveHit', .9], [2.72, 'clothesDrop', .7], [2.9, 'dropThud', .6], [3.05, 'shoveHit', .35]],
  held: [[.35, 'clothesDrop', .5], [.9, 'sebiBreath', .6], [2.5, 'clothesDrop', .5]],
  jump: [[.15, 'clothesDrop', .5], [.5, 'clothesDrop', .4]], pull: [[.15, 'clothesDrop', .5], [.5, 'clothesDrop', .4]],
  leap: [[.2, 'shoveHit', .5], [.72, 'bodyFall', .55], [.8, 'sebiGrowl', .5], ...feet(.7, .98, 1.2, 1.42)],
  down: [[.12, 'shoveHit', .6], [.36, 'bodyFall', 1], [.55, 'dropThud', .5], [.95, 'clothesDrop', .5], [1.3, 'sebiBreath', .6], [1.75, 'clothesDrop', .5]],
  taken: [[.1, 'clothesDrop', .8], [.2, 'sebiGrowl', .6], [.35, 'shoveHit', .7], [.75, 'clothesDrop', .7], [1, 'shoveHit', .7], [1.4, 'clothesDrop', .8], [1.7, 'bodyFall', .7]],
};
/** Seconds of the picture since its part began. */
const film = (state: Snapshot) => { const { state: { moment: it }, tick } = onFilm(state, state.tick); return it?.kind === 'chase' && act4(it) ? { part: it.part, sec: (tick - it.at) / HZ } : undefined; };
/** What begins between two snapshots. */
export function railSounds(before: Snapshot, now: Snapshot): readonly Heard[] {
  const is = film(now); if (!is) return [];
  const was = film(before), from = was?.part === is.part ? was.sec : -1;
  return (RAIL_SOUNDS[is.part] ?? []).filter(([at]) => at > from && at <= is.sec);
}
