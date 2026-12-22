// M-037: the win cutscene and credits as a video, for a win the 3D scene cannot play. Fetched whole during the round
// (a blob: it seeks at once and never buffers).
import { MIX } from '../../shared/sound.ts';
import { skipTo } from './timeline.ts';

const file = new URL('./win-cutscene.mp4', import.meta.url).href;
let url: string | undefined;
let loading: Promise<void> | undefined;

/** Start the download, once; one that failed is tried again on the next call. */
export function prefetchVideo() {
  loading ??= fetch(file, { priority: 'low' })
    .then((r) => r.ok ? r.blob() : Promise.reject(new Error(`${r.status}`)))
    .then((blob) => {
      // A dev server answers a missing file with a page.
      if (!blob.type.startsWith('video/')) throw new Error('not a video: ' + blob.type);
      url = URL.createObjectURL(blob);
    })
    .catch((error: unknown) => { loading = undefined; console.warn('win video: not loaded', error); });
  return loading;
}
export const videoReady = () => !!url;

/** A film that is not moving for this long has failed. */
const STALL_MS = 3000;

export interface Playing { skip(): void; stop(): void }

/** Play the video in `panel` from `from`. `onEnd` once at its end or after the last skip; `onFail(t)` once if it
 *  cannot play. Neither runs after stop(). */
export function playVideo(panel: HTMLElement, from: number, onEnd: () => void, onFail: (t: number) => void): Playing {
  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  // The TV's voice level: his lines in the video are as loud as in the round.
  video.volume = MIX.film;
  video.src = url!;
  if (from > 0) video.currentTime = from;
  let active = true;
  let seen = -1, movedAt = performance.now();
  const watch = setInterval(() => {
    if (video.currentTime !== seen) { seen = video.currentTime; movedAt = performance.now(); }
    // A hidden page may pause its timers and its video: not a failure.
    else if (!document.hidden && performance.now() - movedAt > STALL_MS) fail('it does not move');
  }, 500);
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
    console.warn('win video: cannot play', reason);
    const t = Math.max(from, video.currentTime || 0);
    stop();
    onFail(t);
  }
  function end() {
    if (!active) return;
    stop();
    onEnd();
  }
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
      video.muted = false;
      const to = skipTo(video.currentTime);
      if (to === undefined) end();
      else { video.currentTime = to; movedAt = performance.now(); }
    },
    stop,
  };
}
