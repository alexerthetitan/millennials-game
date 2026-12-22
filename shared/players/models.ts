// M-037: the characters' models for the TV, packed by tools/players/pack.mjs. The one table of them: M-038 draws the
// players of a round from the same files. Heights are built in: load at scale 1, feet at y = 0, glTF +z forward.
// Clips (all five files name them alike): Idle01, Idle02, IdleF01, Walk, Run, Sprint, TurnLeft, ... Adiță has PassedOut.
import type { Character } from '../constants.ts';

export interface CharacterModel { file: string; /** metres, to the top of the head */ height: number }

export const PLAYER_MODELS: Record<Character, CharacterModel> = {
  klax: { file: new URL('./tv/klax.glb', import.meta.url).href, height: 1.65 },
  alex: { file: new URL('./tv/alex.glb', import.meta.url).href, height: 1.76 },
  rada: { file: new URL('./tv/rada.glb', import.meta.url).href, height: 1.83 },
  marica: { file: new URL('./tv/marica.glb', import.meta.url).href, height: 1.89 },
};
/** Adiță, passed out on the floor (nobody invited him): lies on his back, floor at 0, head toward -z. */
export const ADITA_MODEL = new URL('./tv/adita.glb', import.meta.url).href;
