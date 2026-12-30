import type { Snapshot } from '../shared/protocol.ts';
import { ro } from '../shared/strings.ro.ts';
import { drawVictory, VICTORY_SECONDS, type Faces } from './victory.ts';
import type { Character } from '../shared/constants.ts';
import { metrics } from '../shared/metrics.ts';
import type { Connection } from '../shared/connection.ts';
import { playVideo, type Playing } from './win/video.ts';
import { afterFailure, CREDITS_AT, FILMED, LIGHTS_AT, SCARE_AT, spareFilmed, type Ending } from './win/timeline.ts';
import { FILM_SECONDS, type FilmStep } from '../shared/film.ts';
import { holdToSkip, seen, type SceneName } from './skip.ts';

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
  /** It is over: `onEnd`, once. `whole` false: it broke off, so it was not seen. */
  finish(whole?: boolean): void;
  /** What a skip and a cancel reach. */
  hold(playing: Playing): void;
  active(): boolean;
}
/** A film over the whole screen (every win; M-083: every loss). M-123: skipped as host/skip.ts says, as far as what is playing says.
 *  `onEnd` runs once; the returned cancel ends it without `onEnd`. */
/** M-114: `tell`: the players' pages show the same film: where this one is, and that somebody skipped it to its end. */
export function cinema(root: HTMLElement, scene: SceneName, onEnd: () => void, begin: (it: Cinema) => void, tell?: (step: FilmStep) => void) {
  const panel = document.createElement('div');
  panel.className = 'cinematic';
  root.replaceChildren(panel);
  let active = true;
  let playing: Playing | undefined;
  function dispose() {
    if (!active) return;
    active = false;
    playing?.stop();
    release();
  }
  let skipping = false;
  const release = holdToSkip(scene, () => { if (!active) return; skipping = true; playing?.skip(); skipping = false; });
  begin({ panel, active: () => active, hold(it) { playing = it; }, finish(whole = true) {
    if (!active) return;
    dispose();
    if (skipping) tell?.('over');
    else if (whole) seen.add(scene);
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
  return cinema(root, 'win', onEnd, ({ panel, finish, hold, active }) => {
    function play(what: Ending | undefined, t: number) {
      if (!active()) return;
      if (!what) { finish(false); return; }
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
      // The lobby's switch against flashing lights: the old video starts after its torch flicker (the scene has a steady one).
      } else if (what === 'video') {
        let scared = false;
        hold(playVideo(panel, state.calm && !FILMED ? Math.max(t, LIGHTS_AT) : t, finish, failed, { onAt, next: gentle ? spareFilmed : undefined, onTime(at) {
          if (!gentle && !scared && at >= FILMED + CREDITS_AT + SCARE_AT.from) { scared = true; socket.emit('scared'); }
        } }));
      }
      else {
        // M-206: the phones have the whole film, whatever broke here: it goes on until theirs is over.
        hold(playDrawn(panel, cast, socket, finish, photos, state.film ? FILM_SECONDS.won - t : 0));
        if (ending !== 'drawn') onDrawn?.(t);
      }
    }
    // M-114: a TV page loaded again in the middle goes on with the others.
    play(ending, (state.film?.at ?? 0) / 1000);
  }, tell);
}

/** The 2D film of M-016, for a TV that can play neither the scene nor the video. */
function playDrawn(panel: HTMLElement, cast: readonly Character[], socket: Connection, onEnd: () => void,
  photos?: Record<Character, string>, seconds = 0): Playing {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', ro.win);
  panel.append(canvas);
  const stats = metrics(panel, socket);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const faces: Faces = {};
  if (photos) for (const key of cast) Object.assign(faces[key] = new Image(), { src: photos[key] });
  const start = performance.now();
  let frame = 0;
  function animate(now: number) {
    const t = Math.max(0, (now - start) / 1000);
    if (t >= Math.max(VICTORY_SECONDS, seconds)) { onEnd(); return; }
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
