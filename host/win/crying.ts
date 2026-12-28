// M-163: Sebi cries over the bill as an actor does in an old film (tools/faces/act.py, `cry`): from the end of the shot that comes near to his
// face, down to his knees and into his line, where the words have the mouth.
import * as THREE from 'three';
import { createActed } from '../../shared/characters/acted.ts';
import packed from './cry.json' with { type: 'json' };

const track = createActed(packed);
/** Seconds of the scene (timeline.ts): the track's first picture, and when it has his whole face. It lets go before its end, as his hand leaves his eyes. */
export const CRIES = { at: 13.1, whole: 13.4, gone: .4 } as const;
const MOUTH = new Set(['scared_mouth', 'viseme_D', 'viseme_B', 'snarl']);
const ease = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

/** His face at `t`, where the shot's own would be `own`. `says`: he speaks, and the mouth is the line's. `nod`, `turn`, `tilt`: what the crying does to his head, degrees. */
export function crying(t: number, own: Readonly<Record<string, number>>, says = false) {
  const end = CRIES.at + track.seconds, k = ease(CRIES.at, CRIES.whole, t) * (1 - ease(end - CRIES.gone, end, t));
  if (k <= 0) return { face: { ...own }, nod: 0, turn: 0, tilt: 0 };
  const { shapes, head } = track.at(t - CRIES.at), face: Record<string, number> = {};
  for (const name of new Set([...Object.keys(own), ...Object.keys(shapes)])) {
    const mine = own[name] ?? 0, spoken = says && (MOUTH.has(name) || name.startsWith('viseme'));
    face[name] = spoken ? mine : mine + ((shapes[name] ?? 0) - mine) * k;
  }
  return { face, nod: head[0] * k, turn: head[1] * k, tilt: head[2] * k };
}
