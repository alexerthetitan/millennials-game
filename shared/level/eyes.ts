// M-062: what a laptop player's WebGPU page brings to the shared scene code, which is written for the phones' WebGL: node
// materials for what sees by the player's own torch, and the mirrors. The TV and the phones never set it. (shared/gpu/eyes.ts
// is the other side; this file never imports three/webgpu.)
import type * as THREE from 'three';
import type { Silhouette } from '../covers.ts';

export interface Mirror { glass: THREE.Mesh; dispose(): void }
export interface EyesKit {
  /** An unlit thing in the dark: `level` of its own colour shows without the torch, the torch finds the rest. */
  plain(options: THREE.MeshBasicMaterialParameters, level: () => number): THREE.MeshBasicMaterial;
  /** The light under the shut bathroom door (sill.ts), from the same numbers as its GLSL. */
  sill(numbers: Record<'light' | 'feet' | 'shade' | 'wide', { value: number }>): THREE.Material;
  /** The shower curtain seen from behind, with Sebi's shape on it (covers.ts), from the same numbers as its GLSL. */
  cloth(options: THREE.MeshBasicMaterialParameters, shape: Silhouette): THREE.MeshBasicMaterial;
  /** A real mirror. `around`: called with the mirror's own drawing of the scene, to show and hide things for it. */
  mirror(geometry: THREE.BufferGeometry, around: (draw: () => void) => void): Mirror;
}
let kit: EyesKit | undefined;
export function useEyesKit(it: EyesKit | undefined) { kit = it; }
export const eyesKit = () => kit;
/** The mirror picture's long side in pixels. */
export const MIRROR = { phone: 512, laptop: 1024, tint: 0x9aa4ad } as const;
