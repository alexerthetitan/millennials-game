// M-165: what is heard of chase 12, by each part's own seconds as they are seen (slow motion and all). Low and close: cloth, hands, a floor.
// Nothing is heard before it is seen, and nobody speaks.
import type { ChaseView } from '../chases.ts';
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { onFilm } from '../slowmo.ts';
import type { SoundName } from '../sound.ts';

/** The pictures are so many ticks behind the server (interpolation.ts). */
const BEHIND = 2;
const DRAGS = [.9, 1.75, 2.6].map((at) => [at, 'floorDrag', .8] as const);
export const ANKLE_SOUNDS: Record<string, readonly (readonly [at: number, name: SoundName, volume: number])[]> = {
  // His hand closes; they hit the floor; the thermostat after them.
  run: [[.57, 'shoveHit', .7], [.62, 'clothesDrop', .7], [.98, 'bodyFall', .95], [1.04, 'catchIt', .7]],
  throw: [[.42, 'floorSlide', .9]],
  keep: [[.42, 'catchIt', .5], [.5, 'floorSlide', .55]],
  // The heel on his hand.
  free: [[.05, 'shoveHit', 1], [.05, 'dropThud', .6], [.3, 'clothesDrop', .7]],
  // He gets up with the ankle in his hand, and goes.
  drag: [[.1, 'sebiGrowl', .7], [.25, 'clothesDrop', .8], ...DRAGS],
};
/** What begins between the two snapshots. */
export function ankleSounds(before: Snapshot, now: Snapshot) {
  const sec = (state: Snapshot) => { const film = onFilm(state, state.tick - BEHIND), it = film.state.moment as ChaseView | undefined, raw = state.moment as ChaseView | undefined; return raw?.kind === 'chase' && it && it.id === 'ankle' ? { part: it.part, at: raw.at, sec: (film.tick - it.at) / HZ } : undefined; };
  const is = sec(now), was = sec(before);
  // (While it waits for their phone each part's beginning moves along with the clock.)
  if (!is || (now.moment as ChaseView).waits) return [];
  const from = was?.at === is.at && was.part === is.part ? was.sec : -Infinity;
  return (ANKLE_SOUNDS[is.part] ?? []).filter(([at]) => from < at && is.sec >= at);
}
