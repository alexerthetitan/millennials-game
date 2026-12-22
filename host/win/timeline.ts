// M-037: the win cutscene's one clock, in seconds. The 3D scene and the fallback video share it (the video is the
// reference the scene was built from), so a scene that fails half way hands its time over to the video.

/** Shot 1 is the last of the horror; here the lights come on and the song starts. */
export const LIGHTS_AT = 1.9;
/** The title and the credits' song start here; the first skip lands here. */
export const CREDITS_AT = 26.4;
export const WIN_SECONDS = 53.2;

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
  if (ending === 'scene' && video) return 'video';
  return t < CREDITS_AT ? 'drawn' : undefined;
}
