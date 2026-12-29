// M-037: the win cutscene's one clock, in seconds. The 3D scene and the fallback video share it (the video is the
// reference the scene was built from), so a scene that fails half way hands its time over to the video.
import { BEFORE, NEW_ENDING } from '../../shared/film.ts';
import { WAKE } from './wake/data.ts';

/** M-159: the new ending plays on this page. In development `?ending=new` or `old` in the TV's address chooses one. */
export function freshEnding() {
  const asked = import.meta.env?.DEV && typeof location !== 'undefined' ? /[?&]ending=(new|old)\b/.exec(location.search)?.[1] : undefined;
  return asked ? asked === 'new' : NEW_ENDING;
}
/** M-159, the new beginning's own clock, from its first picture: he burns in the light from the room, he runs, the four hear the quiet,
 *  fall into each other's arms (`held`: seen from above), hear music and walk out to it, down the hall, they dance, nearer, somebody knocks;
 *  `outside`: Sebi at the kitchen's door with Adiță on his shoulder (M-204); one of them opens, he comes into the kitchen, he lifts his head, sets him down, Adiță drinks, they pull him in, they dance with him, the morning, he comes in; at `film` the old one goes on where he reads the bill (SHOTS.reading). */
export const BEATS = { burn: 0, flee: 4.2, quiet: 5.8, hug: 7.8, held: 11.3, walk: 14.4, hall: 17.1, party: 20.2, near: 23.2, knock: 25.8, outside: 28.2, opens: 31, enters: 33.8, seen: 35.5, face: 36.8, down: 39.6,
  swig: 41.9667, pulled: 44.2667, cake: 45.7667, side: 50.1667, morning: 53.6667, comes: 55.6667, film: 57.6667 } as const;

/** M-159: so much later than in the times below comes everything in the rendered films (win.mp4, win-cutscene.mp4) and on the server's clock. */
export const FILMED = NEW_ENDING ? BEFORE : 0;

/** Shot 1 is the last of the horror; here the lights come on and the song starts. */
export const LIGHTS_AT = 1.9;
/** The title and the credits' song start here; the first skip lands here. */
export const CREDITS_AT = 26.4;
export const WIN_SECONDS = 53.2;
/** When each shot starts. */
export const SHOTS = { opening: 0, jumping: 2.8, side: 6.3, reading: 8.6, bill: 10.6, shock: 12.6, knees: 14, share: 16.2,
  door: 21.4, above: 24.6 } as const;
/** Sebi's two lines. */
export const LINES_AT = { D1: 8.6, L24: 16.2 } as const;
/** When he hits the floor: the song stops there. */
export const KNEES_AT = 14.72;
/** M-159: his crying wakes them; the last is awake before the next shot. */
export const WOKEN_AT = 14.1;

/** M-045, seconds after CREDITS_AT. `cut`: to the camera that stays; then the credits' panel comes, scrolls and goes;
 *  `wake`: everybody has left, the music is over, and Adiță's clip starts (wake/data.ts counts from here). `spared`: with
 *  the scares switched off it cuts from here to `black`; `words`: "The End". */
export const AFTER = { cut: 2, title: [1.85, 2], slide: [2.6, 3.4], scroll: [3.4, 24], away: [25.2, 25.9], wake: 26.5,
  spared: 40.8, black: 48.833, words: 49.333, end: 53.033 } as const;
/** M-114: when he starts to wake up, in the whole scene; the fallback video has all of it, to the end. */
export const WAKE_AT = CREDITS_AT + AFTER.wake;
/** His face: seconds after CREDITS_AT. */
export const SCARE_AT = { from: AFTER.wake + WAKE.cut.at / WAKE.fps, to: AFTER.wake + (WAKE.cut.at + WAKE.scare[1] - WAKE.scare[0]) / WAKE.fps } as const;
/** The switch against flashing lights: his face comes out of the black in this many seconds. */
export const CALM_FACE = .15;

/** How long the scene lasts: Adiță wakes up after the credits, or (`wakes` false) they end it as M-037's. */
export const sceneSeconds = (wakes: boolean) => wakes ? CREDITS_AT + AFTER.end : WIN_SECONDS;
/** The clock with the scares switched off: straight over the scare to "The End". */
export function spare(t: number) {
  const since = t - CREDITS_AT;
  return since >= AFTER.spared && since < AFTER.black ? CREDITS_AT + AFTER.black : t;
}

/** Where a skip at `t` lands: the credits, then Adiță waking up (if he `wakes`), then nothing left to see (the recap). */
export function skipTo(t: number, wakes = false): number | undefined {
  if (t < CREDITS_AT) return CREDITS_AT;
  // A video lands a hair before the time it was sent to.
  return wakes && t < WAKE_AT - .05 ? WAKE_AT : undefined;
}

/** The same two for a film or a clock that has the new beginning too (none before NEW_ENDING). */
export const spareFilmed = (t: number) => spare(t - FILMED) + FILMED;
export function skipFilmed(t: number) { const to = skipTo(t - FILMED, true); return to === undefined ? undefined : to + FILMED; }

/** Best first: the 3D scene, the video of it, the old drawn film (always there). A win never waits for the first two. */
export type Ending = 'scene' | 'video' | 'drawn';
export function pickEnding(ready: { scene: boolean; video: boolean }): Ending {
  return ready.scene ? 'scene' : ready.video ? 'video' : 'drawn';
}
/** What takes over when `ending` breaks at `t`: the video, with everything after the credits too (M-114); without one the drawn film,
 *  or nothing during the credits (the recap opens). */
export function afterFailure(ending: Ending, t: number, video: boolean): Ending | undefined {
  // `video`: it is there to play. One that has just failed is not tried again.
  if (ending === 'scene' && video) return 'video';
  return t < CREDITS_AT + FILMED ? 'drawn' : undefined;
}

/** The scene's frame rate over whole windows. It starts counting a second late, after the first frame's work and after
 *  a page that was hidden (no frames are drawn there). */
export function createPace(windowMs: number, graceMs = 1000) {
  let from = 0, frames = 0;
  return {
    restart(now: number) { from = now + graceMs; frames = 0; },
    /** Once per frame: the rate of a window that has just ended. */
    frame(now: number): number | undefined {
      if (now < from) return undefined;
      frames++;
      if (now - from <= windowMs) return undefined;
      const fps = 1000 * frames / (now - from);
      from = now;
      frames = 0;
      return fps;
    },
  };
}

/** The song's level over the scene: up with the lights, under each of his lines, out as he falls to his knees. */
export const SONG: readonly (readonly [number, number])[] = [[LIGHTS_AT, 0], [1.93, .62], [8.4, .62], [8.7, .2], [10.4, .2],
  [10.7, .5], [12, .5], [12.3, .2], [13.8, .2], [14.1, .62], [KNEES_AT, .62], [14.9, 0]];
/** The credits' song: straight in, out over the last 3 s. */
export const CREDITS_SONG: readonly (readonly [number, number])[] = [[CREDITS_AT, 0], [CREDITS_AT + .1, .6],
  [WIN_SECONDS - 3, .6], [WIN_SECONDS, 0]];
/** M-045: the same song, over before Adiță wakes up; its first bars again under "The End". */
export const LEAVING_SONG: typeof CREDITS_SONG = [[CREDITS_AT, 0], [CREDITS_AT + .1, .6], [CREDITS_AT + 22.5, .6], [CREDITS_AT + 25.8, 0]];
const END_SONG_AT = CREDITS_AT + AFTER.wake + 22.633;
export const END_SONG: typeof CREDITS_SONG = [[END_SONG_AT, 0], [END_SONG_AT + .05, .5], [END_SONG_AT + 2.6, .5], [END_SONG_AT + 3.6, 0]];
export function levelAt(curve: readonly (readonly [number, number])[], t: number) {
  if (t <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [t0, v0] = curve[i - 1], [t1, v1] = curve[i];
    if (t <= t1) return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
  }
  return curve.at(-1)![1];
}
