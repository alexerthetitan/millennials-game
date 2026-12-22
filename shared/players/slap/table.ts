// M-058, written by tools/players/pack.mjs slap (slaps.json): the slaps' clock in clip seconds, and how far apart the two stand,
// in metres: distance[side][slapper][slapped].
import type { Character } from '../../constants.ts';

export type SlapSide = 'face' | 'back';
type Pairs = { readonly [by in Character]: { readonly [to in Character]?: number } };
export const SLAP_CLIP: { readonly start: number; readonly hit: number; readonly end: number; readonly distance: { readonly [side in SlapSide]: Pairs } } = {
  start: 0.5, hit: 1.333, end: 2.867,
  distance: { face: {
    alex: { klax: 0.64, marica: 0.56, rada: 0.59 },
    klax: { alex: 0.55, marica: 0.5, rada: 0.51 },
    marica: { alex: 0.71, klax: 0.72, rada: 0.7 },
    rada: { alex: 0.67, klax: 0.68, marica: 0.64 },
  }, back: {
    alex: { klax: 0.7, marica: 0.62, rada: 0.63 },
    klax: { alex: 0.63, marica: 0.51, rada: 0.52 },
    marica: { alex: 0.8, klax: 0.79, rada: 0.76 },
    rada: { alex: 0.75, klax: 0.74, marica: 0.71 },
  } },
};
