// M-163: the four in the cold of the opening scene, their faces acted (tools/faces/act.py, `cold-*`): the fright grows in the brows first, then the lids;
// the lips stay a little apart. Only for the shots near their faces; the teeth go on chattering over it.
import { createActed } from '../../shared/characters/acted.ts';
import type { Character } from '../../shared/constants.ts';
import tracks from './afraid.json' with { type: 'json' };

const TRACKS = Object.fromEntries(Object.entries(tracks).map(([who, packed]) => [who, createActed(packed)])) as Record<Character, ReturnType<typeof createActed>>;
/** `u`: seconds since the shot began; after the last picture it holds. */
export const afraid = (who: Character, u: number) => TRACKS[who].at(u).shapes;
