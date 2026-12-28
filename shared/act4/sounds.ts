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
  run: [...feet(.55, .13, .42, .71, .99, 1.28, 1.56), ...feet(.75, 1.75, 2.04, 2.32, 2.61, 2.89)],
  trip: [...feet(.75, .18), [.22, 'shoveHit', .8], [.3, 'clothesDrop', .6], [.42, 'dropThud', .5], [.46, 'sebiBreath', .6]],
  kick: [[.14, 'clothesDrop', .5], [.36, 'shoveHit', 1], [.44, 'sebiGrowl', .6], [.7, 'clothesDrop', .5]],
  vault: [[.03, 'bodyFall', .7], [.13, 'dropThud', .5], [.3, 'clothesDrop', .6], [1.24, 'bodyFall', .5], ...feet(.9, 1.26), ...feet(.75, 1.61, 1.9)],
  fall: [[.1, 'clothesDrop', .6], [.56, 'dropThud', .6], [.62, 'bodyFall', .6], [.88, 'bodyFall', 1], [1.2, 'sebiBreath', .6], [1.4, 'clothesDrop', .4]],
  stomp: [[.18, 'shoveHit', 1], [.26, 'sebiGrowl', .6], [.78, 'bodyFall', .8]],
  up: [[.1, 'clothesDrop', .5], ...feet(.6, .42), [.66, 'dropThud', .2], ...feet(.6, .7), [1, 'clothesDrop', .4], ...feet(.7, 1.3, 1.59, 1.87, 2.16, 2.44, 2.73, 3.03, 3.32, 3.6)],
  taken: [...feet(.7, .32, .64, .96, 1.27, 1.59), [1.74, 'dropThud', .3], [2.1, 'shoveHit', .6], [2.16, 'clothesDrop', .7], [2.3, 'sebiGrowl', .6]],
};
/** Seconds of the picture since its part began. */
const film = (state: Snapshot) => { const { state: { moment: it }, tick } = onFilm(state, state.tick); return it?.kind === 'chase' && act4(it) ? { part: it.part, sec: (tick - it.at) / HZ } : undefined; };
/** What begins between two snapshots. */
export function railSounds(before: Snapshot, now: Snapshot): readonly Heard[] {
  const is = film(now); if (!is) return [];
  const was = film(before), from = was?.part === is.part ? was.sec : -1;
  return (RAIL_SOUNDS[is.part] ?? []).filter(([at]) => at > from && at <= is.sec);
}
