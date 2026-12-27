// M-168: what is heard in chase 10, by the picture's own seconds in each part, so that slow motion slows it too. Low sounds only, and none before the shin is
// on his arm: nothing says it is coming. Their feet: one step each time a foot comes down in the clip (tools/moves/rail/scene.ts, `run`).
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { onFilm } from '../slowmo.ts';
import type { SoundName } from '../sound.ts';
import { act4 } from './stage.ts';

type Heard = readonly [at: number, name: SoundName, volume: number];
const feet = (volume: number, ...at: number[]): Heard[] => at.map((t) => [t, 'stairStep', volume]);
export const RAIL_SOUNDS: Record<string, readonly Heard[]> = {
  run: [...feet(.55, .11, .33, .55, .76, .98, 1.2, 1.42, 1.63), ...feet(.75, 1.88, 2.09, 2.31, 2.53, 2.75, 2.94)],
  trip: [...feet(.75, .18), [.22, 'shoveHit', .8], [.3, 'clothesDrop', .6], [.42, 'dropThud', .5], [.46, 'sebiBreath', .6]],
  kick: [[.14, 'clothesDrop', .5], [.36, 'shoveHit', 1], [.44, 'sebiGrowl', .6], [.7, 'clothesDrop', .5]],
  vault: [[.03, 'bodyFall', .7], [.12, 'dropThud', .5], [.28, 'clothesDrop', .6], [.96, 'bodyFall', .5], ...feet(.9, .98), ...feet(.75, 1.52, 1.74)],
  fall: [[.05, 'clothesDrop', .6], [.42, 'bodyFall', 1], [.5, 'dropThud', .6], [.9, 'sebiBreath', .6], [1.1, 'clothesDrop', .4]],
  stomp: [[.26, 'shoveHit', 1], [.34, 'sebiGrowl', .6], [.86, 'bodyFall', .8]],
  taken: [...feet(.7, .22, .44, .66, .88, 1.1), [1.45, 'shoveHit', .6], [1.5, 'clothesDrop', .7], [1.6, 'sebiGrowl', .6], [1.95, 'clothesDrop', .8], [2.4, 'clothesDrop', .8]],
};
/** Seconds of the picture since its part began. */
const film = (state: Snapshot) => { const { state: { moment: it }, tick } = onFilm(state, state.tick); return it?.kind === 'chase' && act4(it) ? { part: it.part, sec: (tick - it.at) / HZ } : undefined; };
/** What begins between two snapshots. */
export function railSounds(before: Snapshot, now: Snapshot): readonly Heard[] {
  const is = film(now); if (!is) return [];
  const was = film(before), from = was?.part === is.part ? was.sec : -1;
  return (RAIL_SOUNDS[is.part] ?? []).filter(([at]) => at > from && at <= is.sec);
}
