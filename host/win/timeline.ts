// M-037: the win cutscene's one clock, in seconds. The 3D scene and the fallback video share it (the video is the
// reference the scene was built from), so a scene that fails half way hands its time over to the video.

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

/** M-045, seconds after CREDITS_AT. `cut`: to the camera that stays; then the credits' panel comes, scrolls and goes;
 *  `wake`: everybody has left, the music is over. */
export const AFTER = { cut: 2, title: [1.85, 2], slide: [2.6, 3.4], scroll: [3.4, 24], away: [25.2, 25.9], wake: 26.5 } as const;

/** Where a skip at `t` lands: the credits, or nothing left to see (the recap). */
export function skipTo(t: number): number | undefined {
  return t < CREDITS_AT ? CREDITS_AT : undefined;
}

/** Best first: the 3D scene, the video of it, the old drawn film (always there). A win never waits for the first two. */
export type Ending = 'scene' | 'video' | 'drawn';
export function pickEnding(ready: { scene: boolean; video: boolean }): Ending {
  return ready.scene ? 'scene' : ready.video ? 'video' : 'drawn';
}
/** What takes over when `ending` breaks at `t`: the next best one, or nothing during the credits (the recap opens). */
export function afterFailure(ending: Ending, t: number, video: boolean): Ending | undefined {
  // `video`: it is there to play. One that has just failed is not tried again.
  if (ending === 'scene' && video) return 'video';
  return t < CREDITS_AT ? 'drawn' : undefined;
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
export function levelAt(curve: readonly (readonly [number, number])[], t: number) {
  if (t <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [t0, v0] = curve[i - 1], [t1, v1] = curve[i];
    if (t <= t1) return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
  }
  return curve.at(-1)![1];
}
