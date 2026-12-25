// M-083: a lost round on the TV: the losing scene, its video when the scene cannot play, or nothing; then `onEnd` (the recap). M-123: whole
// every time; skipped as host/skip.ts says. Main.ts calls this for both ways to lose.
import type { Character } from '../../shared/constants.ts';
import { cinema } from '../celebration.ts';
import { createVideo, type Playing } from '../win/video.ts';
import type { FilmStep } from '../../shared/film.ts';
import type { LossOptions } from './scene.ts';
import { createEvening, pickLossEnding, SLAM, videoFits, type LossEnding } from './timeline.ts';

const video = createVideo('losing', new URL('./lose_cutscene.mp4', import.meta.url).href, () => undefined);
const evening = createEvening();

/** At the start of a round: the video, for the rooms that could be shown it. `gentle`: no scares, or no flicker, in this room. */
export function prefetchLoss(who: readonly Character[], gentle: boolean) { if (videoFits(who, gentle)) void video.prefetch(); }

export interface Lament {
  who: readonly Character[];
  calm: boolean;
  /** No scares in this room. */
  spared: boolean;
  /** M-114: for the players' pages. */
  tell?: (step: FilmStep) => void;
  /** Starts the 3D scene in `panel` (monitor.ts lament()); throws when it cannot. Undefined: this wall has none. */
  scene?: (panel: HTMLElement, options: LossOptions, onEnd: () => void, onFail: (t: number) => void) => Playing;
}

/** What this loss will be shown with; undefined: the recap comes at once. */
export const lossEnding = (scene: boolean, who: readonly Character[], gentle: boolean) =>
  pickLossEnding({ scene, video: videoFits(who, gentle) && video.ready() });

export function lament(root: HTMLElement, ending: LossEnding, { who, calm, spared, scene, tell }: Lament, onEnd: () => void) {
  const visit = evening.next(Date.now());
  return cinema(root, 'loss', onEnd, ({ panel, finish, hold }) => {
    function play(what: LossEnding | undefined, t: number) {
      // Not before the caller holds the way to cancel it.
      if (!what) { queueMicrotask(() => finish(false)); return; }
      panel.dataset.ending = what;
      panel.replaceChildren();
      if (what === 'video') {
        // It has the first ending only.
        evening.shown('side', Date.now());
        hold(video.play(panel, t, finish, () => finish(false), { onAt: (at) => tell?.({ at, visit: 'side' }) }));
        return;
      }
      const failed = (at: number) => play(at < SLAM ? lossEnding(false, who, spared || calm) : undefined, at);
      try {
        hold(scene!(panel, { from: 0, visit, calm, spared, onAt: (at) => tell?.({ at, visit }) }, finish, failed));
        evening.shown(visit, Date.now());
      } catch (error) {
        console.warn('losing scene: could not start', error);
        failed(t);
      }
    }
    play(ending, 0);
  }, tell);
}
