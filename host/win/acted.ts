// M-159: Sebi's acted face (tools/sebi/pack-face.mjs): what a real face did, as turns of his head and eyes and weights of his shapes.
import packed from './acted.json' with { type: 'json' };

const { fps, shapes, range } = packed, WIDE = range.length;
const bytes = Uint8Array.from(atob(packed.data), (c) => c.charCodeAt(0)), LAST = bytes.length / WIDE - 1;
/** Degrees: down, to his left, aslant (the eyes: down, to his left). */
export interface Acted { head: [number, number, number]; eyes: [number, number]; shapes: Record<string, number> }

/** The face at second `t` of the track; before and after it, its first and last picture. */
export function acted(t: number): Acted {
  const at = Math.min(Math.max(t * fps, 0), LAST), i = Math.min(Math.floor(at), LAST - 1), k = at - i;
  const v = range.map(([low, span], c) => low + span / 255 * (bytes[i * WIDE + c] * (1 - k) + bytes[(i + 1) * WIDE + c] * k));
  return { head: [v[0], v[1], v[2]], eyes: [v[3], v[4]], shapes: Object.fromEntries(shapes.map((name, n) => [name, v[5 + n]])) };
}
/** Some of `b` in `a`. */
export function between(a: Acted, b: Acted, k: number): Acted {
  const mix = (x: number, y: number) => x + (y - x) * k;
  return { head: a.head.map((v, i) => mix(v, b.head[i])) as Acted['head'], eyes: a.eyes.map((v, i) => mix(v, b.eyes[i])) as Acted['eyes'],
    shapes: Object.fromEntries(shapes.map((name) => [name, mix(a.shapes[name], b.shapes[name])])) };
}
