import { COLORS, type Character } from './constants.ts';
import { ro } from './strings.ro.ts';
import { FACES } from './brand/faces.ts';
export { FACES } from './brand/faces.ts';

document.title = ro.brand;
export const app = document.querySelector<HTMLElement>('#app')!;

export function avatar(key: Character) {
  return `<span class="avatar" style="--c:${COLORS[key]}"><img src="${FACES[key]}" alt="" draggable="false"></span>`;
}

/** The whole game's logo; a mode's lobby shows the mode's own (heatLogo, shared/levels.ts). */
export const brandLogo = new URL('./brand/logo-millennials-transparent.webp', import.meta.url).href;
export const chevron = `<svg viewBox="0 0 24 24" class="chevron" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg>`;
