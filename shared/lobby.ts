import { COLORS, type Character } from './constants.ts';
import { ro } from './strings.ro.ts';

document.title = ro.brand;
export const app = document.querySelector<HTMLElement>('#app')!;

/** The players' heads (512 px, transparent), drawn on their own colour. The TV's camera wall paints them on a canvas. */
export const FACES: Record<Character, string> = {
  alex: new URL('./brand/avatars/alex.webp', import.meta.url).href,
  rada: new URL('./brand/avatars/rada.webp', import.meta.url).href,
  marica: new URL('./brand/avatars/marica.webp', import.meta.url).href,
  klax: new URL('./brand/avatars/klax.webp', import.meta.url).href,
};
export function avatar(key: Character) {
  return `<span class="avatar" style="--c:${COLORS[key]}"><img src="${FACES[key]}" alt="" draggable="false"></span>`;
}

/** The whole game's logo; a mode's lobby shows the mode's own (heatLogo, shared/levels.ts). */
export const brandLogo = new URL('./brand/logo-millennials-transparent.webp', import.meta.url).href;
export const chevron = `<svg viewBox="0 0 24 24" class="chevron" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg>`;
