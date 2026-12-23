// M-037, M-038: the characters' models, packed by tools/players/pack.mjs. The one table of them: the round (TV wall,
// phones, mirrors) and the win scene read the same files. Heights are built in: load at scale 1, feet at y = 0, glTF
// +z forward. Clips (the four name them alike): Idle01, Idle02, IdleF01, Walk, Run, TurnLeft, MxShrug, ... Adiță: PassedOut.
import { moveClips } from '../characters/moves.ts';
import type { Character } from '../constants.ts';

export type PlayerProfile = 'tv' | 'phone';
export interface CharacterModel {
  tv: string;
  phone: string;
  /** Metres, to the top of the head. */
  height: number;
  /** Metres, with what is on the head (Rada's hat): how near the ceiling lamp the head comes. */
  top: number;
}

export const PLAYER_MODELS: Record<Character, CharacterModel> = {
  klax: { tv: new URL('./tv/klax.glb', import.meta.url).href, phone: new URL('./phone/klax.glb', import.meta.url).href, height: 1.65, top: 1.65 },
  alex: { tv: new URL('./tv/alex.glb', import.meta.url).href, phone: new URL('./phone/alex.glb', import.meta.url).href, height: 1.76, top: 1.76 },
  rada: { tv: new URL('./tv/rada.glb', import.meta.url).href, phone: new URL('./phone/rada.glb', import.meta.url).href, height: 1.83, top: 1.85 },
  marica: { tv: new URL('./tv/marica.glb', import.meta.url).href, phone: new URL('./phone/marica.glb', import.meta.url).href, height: 1.89, top: 1.89 },
};
/** Adiță, passed out on the floor (nobody invited him): lies on his back, floor at 0, head toward -z. */
export const ADITA_MODEL = new URL('./tv/adita.glb', import.meta.url).href;

/** The models' bytes, fetched once per page (the loading screen starts this, so the round only parses them; the TV's
 *  win scene takes the same ones). */
const bytes = new Map<string, Promise<ArrayBuffer>>();
export function prefetchPlayer(character: Character, profile: PlayerProfile) {
  const url = PLAYER_MODELS[character][profile];
  let got = bytes.get(url);
  if (!got) {
    got = fetch(url).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${character}.glb: ${r.status}`)));
    // A failed fetch is tried again next time.
    got.catch(() => bytes.delete(url));
    bytes.set(url, got);
    void moveClips(character);
  }
  return got;
}
