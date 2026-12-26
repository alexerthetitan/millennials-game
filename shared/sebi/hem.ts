// M-112: overhead on the ceiling Sebi bends further than his clothes were made for. The shorts' picture is dirty and jagged where the
// shirt is meant to cover it, and the bend showed a strip of that at the hem, like teeth. His shirt is therefore a little longer there.
// Only for the figure given here: the shirt gets places of its own, everything else of it stays shared.
import * as THREE from 'three';
import { atRest } from '../characters/waist.ts';

/** Metres. `longer`: how much, all of it at `all` over his hips and below, nothing at `none`; `off`: how much further it stands off. */
const HEM = { longer: .075, off: .008, all: -.02, none: .16 } as const;

/** Once, in the rest pose. */
export function lengthen(model: THREE.Object3D) {
  let shirt: THREE.SkinnedMesh | undefined;
  model.traverse((o) => { if (/^Sebi_Shirt/.test(o.name) && (o as THREE.SkinnedMesh).isSkinnedMesh) shirt = o as THREE.SkinnedMesh; });
  if (!shirt) return;
  const { geometry: was, skeleton: { bones, boneInverses }, bindMatrix } = shirt, place = atRest(shirt), v = new THREE.Vector3(), out = new THREE.Vector3();
  const hips = bones.find((bone) => bone.name === 'Hips')!.getWorldPosition(new THREE.Vector3()), back = new THREE.Matrix4().multiplyMatrices(bones[0].matrixWorld, boneInverses[0]).multiply(bindMatrix).invert();
  for (let i = 0; i < place.length; i += 3) {
    v.fromArray(place, i);
    const share = 1 - THREE.MathUtils.smoothstep(v.y - hips.y, HEM.all, HEM.none);
    out.set(v.x - hips.x, 0, v.z - hips.z).normalize().multiplyScalar(HEM.off * share);
    v.add(out); v.y -= HEM.longer * share;
    v.applyMatrix4(back).toArray(place, i);
  }
  shirt.geometry = apart(was, 'position', place, 3);
  // Under so long a shirt the shorts need not be drawn deeper (characters/waist.ts): folded this far, what is inside them would show in slits.
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh, deeper = mesh.isSkinnedMesh && mesh.geometry.getAttribute('deeper');
    if (deeper) mesh.geometry = apart(mesh.geometry, 'deeper', new Float32Array(deeper.count), 1);
  });
}

/** The same shape with one attribute of its own; the rest stays shared. */
function apart(was: THREE.BufferGeometry, own: string, values: Float32Array, size: number) {
  const now = new THREE.BufferGeometry();
  now.name = was.name;
  now.setIndex(was.index);
  for (const [name, attribute] of Object.entries(was.attributes)) now.setAttribute(name, attribute);
  now.setAttribute(own, new THREE.BufferAttribute(values, size));
  now.morphAttributes = was.morphAttributes; now.morphTargetsRelative = was.morphTargetsRelative;
  for (const group of was.groups) now.addGroup(group.start, group.count, group.materialIndex);
  return now;
}
