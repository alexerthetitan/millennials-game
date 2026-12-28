// An acted face: what a real face did in an old film, as numbers (M-163), packed by a card's own tool: 30 pictures a second, one byte a channel:
// the head's turns, the eyes', then the shapes' weights. The format of M-159's track of Sebi.
export interface Packed { fps: number; shapes: string[]; /** Of each channel: its lowest, and how far up from there. */ range: number[][]; data: string }
/** Degrees: down, to the left, aslant (the eyes: down, to the left). */
export interface Acted { head: [number, number, number]; eyes: [number, number]; shapes: Record<string, number> }

/** `seconds`: how long it is. `at`: the face at that second; before and after it, its first and last picture. */
export function createActed({ fps, shapes, range, data }: Packed) {
  const wide = range.length, bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), count = bytes.length / wide, last = count - 1;
  return { seconds: count / fps, at(t: number): Acted {
    const at = Math.min(Math.max(t * fps, 0), last), i = Math.min(Math.floor(at), last - 1), k = at - i;
    const v = range.map(([low, span], c) => low + span / 255 * (bytes[i * wide + c] * (1 - k) + bytes[(i + 1) * wide + c] * k));
    return { head: [v[0], v[1], v[2]], eyes: [v[3], v[4]], shapes: Object.fromEntries(shapes.map((name, n) => [name, v[5 + n]])) };
  } };
}
