// M-148: light and shadows, each step a number, so that it can stay out alone and nothing compiles when it changes.
// `?light=none`: all as before the card. `?light=-haze,-torch`: without these.
export const LIGHT = {
  /** The windows' light in the air by day is seen against the window, hardly from it. */
  haze: { value: 1 },
  /** The others' torches, and the one that lights a room on the TV, have the form of one's own (M-146): a hot spot, a rim, a weak spill. */
  torch: { value: 1 },
  /** The windows' light lies on the floor and the walls in the shape of the window (cast.ts). */
  window: { value: 1 },
  /** A TV that is on lights the room in front of it (screens.ts). */
  screen: { value: 1 },
};
export type LightStep = keyof typeof LIGHT;
const steps = Object.keys(LIGHT) as LightStep[];
/** `all`, `none`, or a list with a minus before what stays out. */
export function setLighting(how: string) {
  const out = how.split(',').map((it) => it.trim());
  for (const step of steps) LIGHT[step].value = how === 'none' || out.includes('-' + step) ? 0 : 1;
}
if (typeof location !== 'undefined') setLighting(new URLSearchParams(location.search).get('light') ?? 'all');
