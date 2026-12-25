// The clock of a 3D scene on the TV (M-037, on its own since M-076): one clock for the pictures and the sound, the give-up when it
// runs too slowly, and the end. The win scene and the opening scene are both played by this; what they show is theirs.
import { createPace } from './timeline.ts';
import type { Playing } from './video.ts';

/** What the camera wall gives a scene to draw on. */
export interface Reel {
  canvas: HTMLCanvasElement;
  /** Run `frame` on every animation frame, then draw the camera's picture. */
  start(frame: (now: number) => void): void;
  /** Called when the GPU goes away or a picture cannot be drawn. */
  lost(callback: (reason: unknown) => void): void;
}
/** Slower than this over a whole window, the video looks better. */
export const TOO_SLOW = { fps: 20, windowMs: 2500 } as const;

export interface Film {
  /** In the console, and the dev page's clock stops at `globalThis['__' + name + 'Hold']`. */
  name: string;
  from: number; seconds: number;
  /** Everything on the picture for second `t`. An error in it ends the scene (onFail). */
  frame(t: number): void;
  /** Starts the sound at `t`; returns what stops it. */
  sound(t: number): () => void;
  /** M-114: the clock was set to `t`: it began, or somebody skipped. */
  onAt?(t: number): void;
  /** The clock begins with the first picture, not before it. */
  onStart?(): void;
  /** False: from here on a slow picture is not worth giving up for. */
  watched?(t: number): boolean;
  /** Where the clock goes on from by itself. */
  next?(t: number): number;
  /** Frees what the scene holds; before onEnd, onFail and after stop(). */
  free(): void;
  onEnd(): void;
  onFail(t: number): void;
}

export function runFilm({ canvas, start, lost }: Reel, film: Film): Playing & { seek(to: (t: number) => number | undefined): void } {
  let active = true, t = film.from, zero: number | undefined;
  let hush = () => {};
  const pace = createPace(TOO_SLOW.windowMs);
  const shown = () => pace.restart(performance.now());
  document.addEventListener('visibilitychange', shown);
  function stop() {
    if (!active) return;
    active = false;
    document.removeEventListener('visibilitychange', shown);
    hush();
    // A renderer that cannot even be freed must not keep what follows from opening.
    try { film.free(); } catch (error) { console.warn(film.name + ' scene: not freed', error); }
  }
  function fail(reason: unknown) {
    if (!active) return;
    console.warn(film.name + ' scene: the video takes over', reason);
    stop();
    film.onFail(t);
  }
  function begin(now: number, at: number) {
    hush();
    zero = now - at * 1000;
    pace.restart(now);
    hush = film.sound(at);
    film.onAt?.(at);
  }
  lost(fail);
  start((now) => {
    if (!active) return;
    try {
      if (zero === undefined) { begin(now, film.from); film.onStart?.(); }
      t = (now - zero!) / 1000;
      const next = film.next?.(t) ?? t;
      if (next !== t) { t = next; begin(now, t); }
      if (t >= film.seconds) { stop(); film.onEnd(); return; }
      const fps = pace.frame(now);
      if (fps !== undefined) {
        canvas.dataset.fps = fps.toFixed(1);
        if (fps < TOO_SLOW.fps && !document.hidden && film.watched?.(t) !== false) { fail(`${fps.toFixed(1)} fps`); return; }
      }
      if (import.meta.env?.DEV) {
        // Dev: the screenshots and the tests hold the clock at a moment.
        const hold = (globalThis as Record<string, unknown>)['__' + film.name + 'Hold'];
        if (typeof hold === 'number') t = hold;
        canvas.dataset.t = t.toFixed(2);
      }
      film.frame(t);
    } catch (error) { fail(error); }
  });
  function seek(to: (t: number) => number | undefined) {
    if (!active) return;
    const at = to(t);
    if (at === undefined) { stop(); film.onEnd(); } else { t = at; begin(performance.now(), at); }
  }
  return { seek, stop, /** To its end. */ skip: () => seek(() => undefined) };
}
