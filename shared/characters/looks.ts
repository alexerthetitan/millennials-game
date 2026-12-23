// A character's second look: other colour maps on the same materials, loaded with the model and swapped in one frame.
import * as THREE from 'three';

/** `to` is sampled as `from` is (repeat, filters): a different sampler would change a WebGPU pipeline's key at the swap (a build
 *  mid-round) and clamp the UVs on WebGL. */
export function sampleLike(to: THREE.Texture, from: THREE.Texture | null) {
  to.flipY = false;
  to.colorSpace = THREE.SRGBColorSpace;
  if (!from) return to;
  to.wrapS = from.wrapS; to.wrapT = from.wrapT; to.minFilter = from.minFilter; to.magFilter = from.magFilter;
  to.anisotropy = from.anisotropy; to.channel = from.channel;
  return to;
}
