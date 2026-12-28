// M-159: Sebi's acted face (tools/sebi/pack-face.mjs) in the game's own player of such faces, and a way from one second of it to another.
import { createActed, type Acted } from '../../shared/characters/acted.ts';
import packed from './acted.json' with { type: 'json' };

export type { Acted };
/** The face at second `t` of the track; before and after it, its first and last picture. */
export const acted = createActed(packed).at;
/** Some of `b` in `a`. */
export function between(a: Acted, b: Acted, k: number): Acted {
  const mix = (x: number, y: number) => x + (y - x) * k;
  return { head: a.head.map((v, i) => mix(v, b.head[i])) as Acted['head'], eyes: a.eyes.map((v, i) => mix(v, b.eyes[i])) as Acted['eyes'],
    shapes: Object.fromEntries(packed.shapes.map((name) => [name, mix(a.shapes[name], b.shapes[name])])) };
}
