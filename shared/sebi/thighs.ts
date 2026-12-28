// M-157: walking away, red-brown holes opened in the back of his shorts under the buttocks, and from a low camera one at the crotch: the
// skin of his thighs, that lies right under the cloth and won over it, the more so since the shorts are drawn deeper at the waist
// (characters/waist.ts). What lies well inside the shorts is therefore not drawn at all, anywhere. The model file stays as it is.
import * as THREE from 'three';
import { atRest } from '../characters/waist.ts';

/** Metres over the floor at rest: his skin is drawn up to here (the middle of a triangle: the phone's are bigger). The shorts end at .56, the legs at .74. Measured over all his clips and
 *  from all round: lower hides no more, but from below there would be less and less leg to see in the shorts. */
export const THIGHS = .68;

/** Once, in his rest pose: whatever is a copy of him or shares his shape (a mirror, a shadow, a double) has it too. */
export function hideThighs(model: THREE.Object3D) {
  model.updateWorldMatrix(true, true);
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh, index = mesh.geometry?.index;
    if (!mesh.isSkinnedMesh || !/^Sebi_Legs/.test(mesh.name) || !index) return;
    const at = atRest(mesh), kept: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (corners.reduce((sum, corner) => sum + at[corner * 3 + 1], 0) / 3 <= THIGHS) kept.push(...corners);
    }
    mesh.geometry.setIndex(kept);
  });
}
