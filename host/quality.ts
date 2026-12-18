// TV quality presets (M-019). The phones have one light profile (shared/level/model.ts 'phone').
export interface Quality {
  name: 'high' | 'medium' | 'low';
  /** Internal resolution of the eight feeds relative to the screen. */
  scale: number;
  /** Screen-space ambient occlusion + bloom pass (host/post.ts). */
  post: boolean;
  lower?: Quality;
}

const low: Quality = { name: 'low', scale: .6, post: false };
const medium: Quality = { name: 'medium', scale: .8, post: false, lower: low };
const high: Quality = { name: 'high', scale: 1, post: true, lower: medium };
export const QUALITIES = { high, medium, low };

export function pickQuality(search: string): Quality {
  const wanted = new URLSearchParams(search).get('quality');
  return wanted === 'medium' ? medium : wanted === 'low' ? low : high;
}
