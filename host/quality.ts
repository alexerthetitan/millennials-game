// TV quality presets (M-019). The phones have one light profile (shared/level/model.ts 'phone').
export interface Quality {
  name: 'high' | 'medium' | 'low';
  /** Internal resolution of the eight feeds relative to the screen. */
  scale: number;
  /** Screen-space ambient occlusion + bloom pass (host/post.ts). */
  post: boolean;
  /** 1: every feed every frame. 2: half the feeds each frame (each camera at half the screen's rate, like real
   *  30 fps security footage), which halves the CPU cost of the wall on a weak laptop (M-021). */
  stride: 1 | 2;
  lower?: Quality;
}

const low: Quality = { name: 'low', scale: .6, post: false, stride: 2 };
const medium: Quality = { name: 'medium', scale: .8, post: false, stride: 2, lower: low };
const high: Quality = { name: 'high', scale: 1, post: true, stride: 1, lower: medium };

/** Auto preset (M-021): step down when a 3 s window has p95 frame time over this many ms or runs under MIN_FPS.
 *  22 ms, not 20: a 50 Hz TV's vsync alone gives 20 ms frames. Never back up mid-round, so presets never flap. */
export const STEP_DOWN = { p95: 22, minFps: 45, windowMs: 3000 } as const;

export function shouldStepDown(deltas: readonly number[]) {
  if (deltas.length < 10) return false;
  const sorted = [...deltas].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(.95 * sorted.length)];
  const fps = 1000 * deltas.length / deltas.reduce((a, b) => a + b, 0);
  return p95 > STEP_DOWN.p95 || fps < STEP_DOWN.minFps;
}
export const QUALITIES = { high, medium, low };

export function pickQuality(search: string): Quality {
  const wanted = new URLSearchParams(search).get('quality');
  return wanted === 'medium' ? medium : wanted === 'low' ? low : high;
}
