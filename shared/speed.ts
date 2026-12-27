// M-147: what makes a frame of the TV cheaper, each to be switched off alone. Nothing here may change the picture.
/** ?speed=none, or a list of what is on (bundles: gpu/still.ts, steps: quality.ts stepDown): to compare them one by one. */
const wanted = new URLSearchParams(globalThis.location?.search ?? '').get('speed');
export const SPEED = { bundles: true, steps: true };
export function speed(list: string | null) {
  if (list === null) return;
  const on = new Set(list.split(','));
  for (const key of Object.keys(SPEED) as (keyof typeof SPEED)[]) SPEED[key] = on.has('all') || on.has(key);
}
speed(wanted);
