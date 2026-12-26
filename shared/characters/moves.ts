// M-067: the new body motion (tools/moves/pack.mjs): clips without a mesh, the same file for the TV and the phones, fetched with the
// model they belong to. A clip here takes the place of the model file's own of that name. When a file does not come, the
// character moves with the old ones.
import type * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Character } from '../constants.ts';
import { fetchGlb, trouble } from '../fetch-model.ts';
import { armsDown } from './standing.ts';

/** Not Bunica: her model's own clips are the new ones (M-066). */
export type Mover = Character | 'sebi' | 'adita';
export const MOVE_FILES: Record<Mover, string> = {
  klax: new URL('../players/moves/klax.glb', import.meta.url).href,
  alex: new URL('../players/moves/alex.glb', import.meta.url).href,
  rada: new URL('../players/moves/rada.glb', import.meta.url).href,
  marica: new URL('../players/moves/marica.glb', import.meta.url).href,
  sebi: new URL('../sebi/moves.glb', import.meta.url).href,
  adita: new URL('../adita/moves.glb', import.meta.url).href,
};
/** The clip that holds the fingers of the clips that have none: one still pose. */
export const HANDS = 'HandsRelaxed';

/** Read once per page: a clip is only ever read, so every round and every copy of a model shares it. */
const files = new Map<Mover, Promise<THREE.AnimationClip[]>>();
export function moveClips(who: Mover): Promise<THREE.AnimationClip[]> {
  let got = files.get(who);
  if (!got) {
    // M-101: asked for three times; a model that has come without them is not loaded again for them.
    const ask = (waits: number[]): Promise<ArrayBuffer> => fetchGlb(MOVE_FILES[who]).catch(async (error: unknown) => {
      if (!waits.length) throw error;
      await new Promise((next) => setTimeout(next, waits[0]));
      return ask(waits.slice(1));
    });
    got = ask([1000, 3000])
      .then((bytes) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')).then((gltf) => gltf.animations.map((clip) => armsDown(who, clip)))
      .catch((error: unknown) => { trouble(`${who}: no new moves, the old ones stay`, error); files.delete(who); return []; });
    files.set(who, got);
  }
  return got;
}
/** The model's own clips with the new ones in place of their namesakes. */
export const withMoves = (own: readonly THREE.AnimationClip[], moves: readonly THREE.AnimationClip[]) =>
  [...moves, ...own.filter((clip) => !moves.some((move) => move.name === clip.name))];

/** Closes the hands of the rest pose. Before a mixer first plays: it keeps this for every bone its clips leave alone, so the fingers
 *  stay so under a clip without fingers, at no cost. */
export function relaxHands(bones: Record<string, THREE.Object3D>, moves: readonly THREE.AnimationClip[]) {
  for (const track of moves.find((clip) => clip.name === HANDS)?.tracks ?? []) {
    const [bone, what] = track.name.split('.');
    if (what === 'quaternion') bones[bone]?.quaternion.fromArray(track.values).normalize();
  }
}
