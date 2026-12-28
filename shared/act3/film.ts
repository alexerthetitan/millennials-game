// M-145: how far the case leans and the door stands open in the baked pieces, 30 a second (tools/moves/bookcase/pack.mjs writes tracks.ts).
import { TILTS, LEAF } from './tracks.ts';
const FPS = 30;
const read = (list: readonly number[], t: number) => { const u = Math.max(0, Math.min(list.length - 1, t * FPS)), i = Math.min(list.length - 2, Math.floor(u)); return list[i] + (list[i + 1] - list[i]) * (u - i); };
/** Degrees the case leans, `t` seconds into a piece. */
export const tiltIn = (piece: keyof typeof TILTS, t: number) => read(TILTS[piece], t);
/** Radians the leaf stands open while it is pulled shut and held. */
export const DOORWAY = (t: number) => read(LEAF, t);
