import { landmarks } from '../shared/level/apartment.ts';

// Plan v3 stops: anime at the foot of his bed, cooking at the counter, clothes at the built-in wardrobe,
// the mirror on the entrance-hall side of the dividing wall.
const anime = { activity: 'anime', ...landmarks.anime, seconds: 24 };
const cooking = { activity: 'cooking', ...landmarks.cooking, seconds: 28 };
const clothes = { activity: 'clothes', ...landmarks.clothes, seconds: 22 };
const mirror = { activity: 'mirror', ...landmarks.mirror, seconds: 20 };

export const routines = [
  [anime, cooking, clothes, mirror],
  [anime, mirror, cooking, clothes],
] as const;
