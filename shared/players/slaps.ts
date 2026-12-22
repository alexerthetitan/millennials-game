// M-058: the slap clips (shared/players/slap/<id>.glb, packed by tools/players/pack.mjs slap): fetched behind a round that is
// already running, the same file for the TV and the phones. Skeletons without a mesh; the rig lays them over its own clips
// bone by bone (rig.ts), so nothing here touches a model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Character } from '../constants.ts';
import type { SlapSide } from './slap/table.ts';

export const SLAP_FILES: Record<Character, string> = {
  alex: new URL('./slap/alex.glb', import.meta.url).href,
  rada: new URL('./slap/rada.glb', import.meta.url).href,
  marica: new URL('./slap/marica.glb', import.meta.url).href,
  klax: new URL('./slap/klax.glb', import.meta.url).href,
};

/** One clip as it is read: each bone's turn (and the hips' place) at a time. */
export interface SlapTrack { bone: string; what: 'quaternion' | 'position'; at: (t: number) => ArrayLike<number> }
export type SlapClip = readonly SlapTrack[];
export type SlapClips = ReadonlyMap<string, SlapClip>;

export function readClips(clips: readonly THREE.AnimationClip[]): SlapClips {
  return new Map(clips.map((clip) => [clip.name, clip.tracks.flatMap((track) => {
    const dot = track.name.lastIndexOf('.'), what = track.name.slice(dot + 1);
    if (what !== 'quaternion' && what !== 'position') return [];
    const reader = (track as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant();
    return [{ bone: track.name.slice(0, dot), what, at: (t: number) => reader.evaluate(t) as ArrayLike<number> } satisfies SlapTrack];
  })]));
}

/** Once per page. A fetch that failed is tried again in the next round. */
const files = new Map<Character, Promise<SlapClips>>();
function fetchClips(who: Character) {
  let got = files.get(who);
  if (!got) {
    got = fetch(SLAP_FILES[who]).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${who}: ${r.status}`)))
      .then((bytes) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')).then((gltf) => readClips(gltf.animations));
    got.catch(() => files.delete(who));
    files.set(who, got);
  }
  return got;
}

export const slapClip = (side: SlapSide, to?: Character) => side === 'face' ? to ? `SlapFace_${to}` : 'SlapFaceHit' : to ? `SlapBack_${to}` : 'SlapBackHit';

/** One round's: who has theirs. */
export function createSlapClips(load: (who: Character) => Promise<SlapClips> = fetchClips) {
  const have = new Map<Character, SlapClips>(), asked = new Set<Character>();
  /** One after the other: a file is unpacked between two frames, not four of them in one. */
  let line = Promise.resolve();
  return {
    want(who: Character) {
      if (asked.has(who)) return;
      asked.add(who);
      line = line.then(() => load(who)).then((clips) => { have.set(who, clips); })
        .catch((error: unknown) => console.warn(`${who}: no slap clips, nobody slaps with them`, error));
    },
    clip(who: Character, name: string) { return have.get(who)?.get(name); },
    /** Both are here: `by` may slap `to`. */
    ready(by: Character, to: Character) { return have.has(by) && have.has(to); },
    get settled() { return line; },
  };
}
