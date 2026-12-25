import type { Snapshot } from '../shared/protocol.ts';
import { ro } from '../shared/strings.ro.ts';
import { drawVictory, VICTORY_SECONDS, type Faces } from './victory.ts';
import type { Character } from '../shared/constants.ts';
import { metrics } from '../shared/metrics.ts';
import type { Connection } from '../shared/connection.ts';
import { playVideo, type Playing } from './win/video.ts';
import { afterFailure, CREDITS_AT, LIGHTS_AT, SCARE_AT, spare, type Ending } from './win/timeline.ts';
import type { FilmStep } from '../shared/film.ts';

export interface CelebrateOptions {
  photos?: Record<Character, string>;
  /** What to play first (pickEnding); the next best one takes over if it breaks. */
  ending?: Ending;
  /** The drawn film has taken over at `t` from one that broke: it has no voice of its own. */
  onDrawn?: (t: number) => void;
  /** Starts the 3D scene in `panel` (monitor.ts film()); throws when it cannot. */
  scene?: (panel: HTMLElement, options: { from: number; calm: boolean; onAt: (t: number) => void }, onEnd: () => void, onFail: (t: number) => void) => Playing;
}

interface Cinema {
  panel: HTMLElement;
  /** It is over: `onEnd`, once. */
  finish(): void;
  /** What a skip and a cancel reach. */
  hold(playing: Playing): void;
  active(): boolean;
}
/** A film over the whole screen (every win; M-083: every loss). Enter (not a held key) or a click skips once per press, as far as what
 *  is playing says. `onEnd` runs once; the returned cancel ends it without `onEnd`. */
/** M-114: `tell`: the players' pages show the same film: where this one is, and that somebody skipped it to its end. */
export function cinema(root: HTMLElement, onEnd: () => void, begin: (it: Cinema) => void, tell?: (step: FilmStep) => void) {
  const panel = document.createElement('div');
  panel.className = 'cinematic';
  root.replaceChildren(panel);
  let active = true;
  let playing: Playing | undefined;
  function dispose() {
    if (!active) return;
    active = false;
    playing?.stop();
    window.removeEventListener('keydown', key);
    panel.removeEventListener('click', skip);
  }
  let skipping = false;
  function skip() { if (!active) return; skipping = true; playing?.skip(); skipping = false; }
  function key(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.repeat) return;
    event.preventDefault();
    skip();
  }
  panel.addEventListener('click', skip);
  window.addEventListener('keydown', key);
  begin({ panel, active: () => active, hold(it) { playing = it; }, finish() {
    if (!active) return;
    dispose();
    if (skipping) tell?.('over');
    onEnd();
  } });
  return dispose;
}

/** M-037: the ending of every win: a skip goes to the credits, then out (the drawn film has no credits: out at once). */
export function celebrate(root: HTMLElement, state: Snapshot, socket: Connection, onEnd: () => void,
  { photos, ending = 'drawn', scene, onDrawn }: CelebrateOptions = {}) {
  const cast = state.participants ?? state.players.map((player) => player.character);
  const tell = (step: FilmStep) => socket.emit('film', step), onAt = (at: number) => tell({ at });
  // The video has the scare and the flashes: without them for whoever switched them off.
  const gentle = !!state.noScares || !!state.calm;
  return cinema(root, onEnd, ({ panel, finish, hold, active }) => {
    function play(what: Ending | undefined, t: number) {
      if (!active()) return;
      if (!what) { finish(); return; }
      panel.dataset.ending = what;
      panel.replaceChildren();
      const failed = (at: number) => play(afterFailure(what, at, true), at);
      if (what === 'scene') {
        try {
          hold(scene!(panel, { from: t, calm: !!state.calm, onAt }, finish, failed));
        } catch (error) {
          console.warn('win scene: could not start', error);
          failed(t);
        }
      // The lobby's switch against flashing lights: the video starts after its torch flicker (the scene has a steady one).
      } else if (what === 'video') {
        let scared = false;
        hold(playVideo(panel, state.calm ? Math.max(t, LIGHTS_AT) : t, finish, failed, { onAt, next: gentle ? spare : undefined, onTime(at) {
          if (!gentle && !scared && at >= CREDITS_AT + SCARE_AT.from) { scared = true; socket.emit('scared'); }
        } }));
      }
      else {
        hold(playDrawn(panel, cast, socket, finish, photos));
        if (ending !== 'drawn') onDrawn?.(t);
      }
    }
    // M-114: a TV page loaded again in the middle goes on with the others.
    play(ending, (state.film?.at ?? 0) / 1000);
  }, tell);
}

/** The 2D film of M-016, for a TV that can play neither the scene nor the video. */
function playDrawn(panel: HTMLElement, cast: readonly Character[], socket: Connection, onEnd: () => void,
  photos?: Record<Character, string>): Playing {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', ro.win + ' ' + ro.skip);
  panel.append(canvas);
  const stats = metrics(panel, socket);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const faces: Faces = {};
  if (photos) for (const key of cast) Object.assign(faces[key] = new Image(), { src: photos[key] });
  const start = performance.now();
  let frame = 0;
  function animate(now: number) {
    const t = Math.max(0, (now - start) / 1000);
    if (t >= VICTORY_SECONDS) { onEnd(); return; }
    const ratio = Math.min(1, 1920 / innerWidth, 1080 / innerHeight);
    const w = Math.round(innerWidth * ratio), h = Math.round(innerHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    stats?.frame(now);
    drawVictory(ctx, cast, t, faces);
    frame = requestAnimationFrame(animate);
  }
  animate(start);
  return { skip: onEnd, stop: () => cancelAnimationFrame(frame) };
}
