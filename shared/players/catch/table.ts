// M-061, written by tools/players/pack.mjs catch (catch.json): the clock of Sebi's slap in clip seconds, and how far in front of
// him each of them stands, in metres, their back to him.
import type { Character } from '../../constants.ts';

export const CATCH_CLIP: { readonly start: number; readonly hit: number; readonly end: number; readonly distance: { readonly [who in Character]: number } } = {
  start: 0, hit: 0.4, end: 1.1,
  distance: { alex: 0.71, rada: 0.66, marica: 0.65, klax: 0.71 },
};
