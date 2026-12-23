// M-033: the camera wall's second look in act 3. The picture stays a night camera's (style.css: drained, lifted), and only
// what is truly red stays red: blood, the red door, his eyes. Off unless RED_BLOOD is true or the TV has ?blood=red.
export const RED_BLOOD = false;
export const redBlood = (search: string) => /[?&]blood=red\b/.test(search) || RED_BLOOD && !/[?&]blood=grey\b/.test(search);

/** How red a colour must be: its red against its green and blue together (wood, skin and lamplight stay under 0). */
export const REDNESS = { red: 7, rest: -12, from: -.12 } as const;
/** The filter as SVG; `#feeds` uses it through style.css (.monitor.horror.redblood). */
export function redFilter() {
  const { red, rest, from } = REDNESS, r = .2126, g = .7152, b = .0722, keep = .18, lift = 1.9 * 1.12, down = .5 - .5 * 1.12;
  const row = (k: readonly [number, number, number]) => [r, g, b].map((w, i) => ((w * (1 - keep) + k[i] * keep) * lift).toFixed(4)).join(' ') + ` 0 ${down.toFixed(3)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="redblood" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feColorMatrix in="SourceGraphic" result="grey" values="${row([1, 0, 0])} ${row([0, 1, 0])} ${row([0, 0, 1])} 0 0 0 1 0"/>
<feColorMatrix in="SourceGraphic" result="red" values="2.3 0 0 0 .02 0 1.2 0 0 0 0 0 1.2 0 0 ${red} ${rest / 2} ${rest / 2} 0 ${from}"/>
<feMerge><feMergeNode in="grey"/><feMergeNode in="red"/></feMerge></filter></svg>`;
}
