// M-140: with the elbow far bent the skin of his forearm comes out through the rolled cuff, an orange slit that opens and closes. In the
// film of the ear the strip of it that lies under the cuff is not drawn. His model stays as it is: only the order in which the forearms'
// triangles are drawn is another, the strip first, so that it can be left out.
import * as THREE from 'three';

/** `on`: false draws all of him again. `under`: so far from the elbow to the wrist the skin is under the cuff (the cuff ends at .58). */
export const CUFF = { on: true, under: .475 } as const;
const FOREARMS = 'M13_Hands_Tripo';

/** Once, in his rest pose. Returns what leaves the strip out (or draws it again). */
export function createCuff(model: THREE.Object3D): (hidden: boolean) => void {
  let mesh: THREE.SkinnedMesh | undefined;
  model.traverse((o) => { const it = o as THREE.SkinnedMesh; if (it.isSkinnedMesh && (it.material as THREE.Material).name === FOREARMS) mesh = it; });
  const index = mesh?.geometry.index;
  if (!CUFF.on || !mesh || !index) return () => {};
  const { geometry, skeleton, bindMatrix } = mesh, { position } = geometry.attributes;
  const joint = (name: string) => { const i = skeleton.bones.findIndex((bone) => bone.name === name); return new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert()); };
  const elbow = joint('RightLowerArm'), along = joint('RightHand').sub(elbow), long = along.length(), v = new THREE.Vector3();
  along.normalize();
  const under = (i: number) => { v.fromBufferAttribute(position, i).applyMatrix4(bindMatrix).sub(elbow); return v.length() < long && v.dot(along) < CUFF.under * long; };
  const strip: number[] = [], rest: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    (corners.every(under) ? strip : rest).push(...corners);
  }
  [...strip, ...rest].forEach((corner, i) => index.setX(i, corner));
  index.needsUpdate = true;
  return (hidden) => geometry.setDrawRange(hidden ? strip.length : 0, Infinity);
}
