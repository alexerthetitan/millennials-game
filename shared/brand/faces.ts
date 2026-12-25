import type { Character } from '../constants.ts';

/** The players' heads (512 px, transparent), drawn on their own colour. The TV's camera wall paints them on a canvas. */
export const FACES: Record<Character, string> = {
  alex: new URL('./avatars/alex.webp', import.meta.url).href,
  rada: new URL('./avatars/rada.webp', import.meta.url).href,
  marica: new URL('./avatars/marica.webp', import.meta.url).href,
  klax: new URL('./avatars/klax.webp', import.meta.url).href,
};
