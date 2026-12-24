// M-037: the win cutscene, credits and (M-114) Adiță after them as a video, for a win the 3D scene cannot play. Fetched whole during the round
// (a blob: it seeks at once and never buffers). M-076: the opening scene's video (host/opening/) is another one of these.
import { isOnlyMusic, MIX } from '../../shared/sound.ts';
import { skipTo } from './timeline.ts';

export interface PlayOptions {
  /** M-114: it moves from `t` on: it began, or somebody skipped. */
  onAt?: (t: number) => void;
  /** Where the clock goes on from by itself. */
  next?: (t: number) => number;
  /** About 20 times a second. */
  onTime?: (t: number) => void;
}

/** A film that is not moving for this long has failed. */
const STALL_MS = 3000;

export interface Playing { skip(): void; stop(): void }

/** `skipTo`: where a skip at `t` goes on; undefined: it is over. */
export function createVideo(name: string, file: string, skipTo: (t: number) => number | undefined) {
  let url: string | undefined;
  let loading: Promise<void> | undefined, wish = 0;

  /** Start the download, once; one that failed is tried again on the next call. */
  function prefetch() {
    const mine = wish;
    loading ??= fetch(file, { priority: 'low' })
      .then((r) => r.ok ? r.blob() : Promise.reject(new Error(`${r.status}`)))
      .then((blob) => {
        // A dev server answers a missing file with a page.
        if (!blob.type.startsWith('video/')) throw new Error('not a video: ' + blob.type);
        if (mine === wish) url = URL.createObjectURL(blob);
      })
      .catch((error: unknown) => { if (mine === wish) loading = undefined; console.warn(name + ' video: not loaded', error); });
    return loading;
  }
  /** Play the video in `panel` from `from`. `onEnd` once at its end or after the last skip; `onFail(t)` once if it
   *  cannot play. Neither runs after stop(). */
  function play(panel: HTMLElement, from: number, onEnd: () => void, onFail: (t: number) => void, { onAt, next, onTime }: PlayOptions = {}): Playing {
    const video = document.createElement('video');
    video.playsInline = true;
    video.preload = 'auto';
    // The TV's voice level: his lines in the video are as loud as in the round.
    video.volume = MIX.film;
    // M-098: an online round's TV page: the players hear it on their own pages.
    video.muted = isOnlyMusic();
    // M-114: not here yet: played as it comes.
    video.src = url ?? file;
    if (from > 0) video.currentTime = from;
    let active = true;
    let seen = -1, movedAt = performance.now();
    const watch = setInterval(() => {
      if (video.currentTime !== seen) { seen = video.currentTime; movedAt = performance.now(); }
      // A hidden page may pause its timers and its video: not a failure.
      else if (!document.hidden && performance.now() - movedAt > STALL_MS) fail('it does not move');
      const t = video.currentTime, to = next?.(t) ?? t;
      if (to !== t && !video.seeking) video.currentTime = to;
      onTime?.(to);
    }, 50);
    function stop() {
      if (!active) return;
      active = false;
      clearInterval(watch);
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
    }
    function fail(reason: unknown) {
      if (!active) return;
      console.warn(name + ' video: cannot play', reason);
      const t = Math.max(from, video.currentTime || 0);
      stop();
      onFail(t);
    }
    function end() {
      if (!active) return;
      stop();
      onEnd();
    }
    video.addEventListener('playing', () => { if (active) onAt?.(video.currentTime); });
    video.addEventListener('ended', end);
    video.addEventListener('error', () => fail(video.error?.message));
    panel.append(video);
    // Refused with sound (no key or click on this page yet): without it.
    video.play().catch(() => {
      if (!active) return;
      video.muted = true;
      video.play().catch(fail);
    });
    return {
      skip() {
        // A key or a click: the sound is allowed from here on.
        video.muted = isOnlyMusic();
        const to = skipTo(video.currentTime);
        if (to === undefined) end();
        else { video.currentTime = to; movedAt = performance.now(); }
      },
      stop,
    };
  }
  /** `drop`: let go of the file (it is not wanted again). */
  return { prefetch, ready: () => !!url, play, drop() { if (url) URL.revokeObjectURL(url); url = undefined; loading = undefined; wish++; } };
}

const win = createVideo('win', new URL('./win-cutscene.mp4', import.meta.url).href, (t) => skipTo(t, true));
export const prefetchVideo = win.prefetch, videoReady = win.ready, playVideo = win.play;
