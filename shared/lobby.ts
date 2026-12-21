import brand from './brand/logo-millennials-transparent.webp';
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

export const logo = `<img class="brand" src="${brand}" alt="${ro.brand}">`;
