// M-100: the baked kitchen as Xer wants it, until a bake has it so: the light switch on the free side of the door (the
// open leaf stands over its old place), the fridge hinged on the door's side, its grips on the other edge.
import * as THREE from 'three';
import { rooms } from './apartment.ts';

const GRIP = 'andrei_white_plastic_gloss';

/** Once, on the loaded flat (after widenModel). A model that already has it is left as it is. */
export function fitKitchen(root: THREE.Object3D) {
  const at = rooms.find((room) => room.id === 'kitchen')!.switch;
  for (const name of ['shell__kitchen__switch', 'shell__kitchen__switch_rocker']) {
    const node = root.getObjectByName(name);
    if (!node) continue;
    const middle = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3());
    const by = at.z - middle.z;
    if (Math.abs(by) < .05) continue;
    node.position.z += by;
    node.updateMatrixWorld(true);
  }
  for (const part of ['door_fridge', 'door_freezer']) {
    const node = root.getObjectByName(`kitchen__fridge__open_${part}`);
    if (!node) continue;
    // Within the leaf's own axes: a layout may have moved or turned the fridge.
    const boxes: { mesh: THREE.Mesh; box: THREE.Box3 }[] = [];
    const inverse = node.matrixWorld.clone().invert();
    node.traverse((mesh) => {
      if (!(mesh instanceof THREE.Mesh)) return;
      const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute);
      boxes.push({ mesh, box: box.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)) });
    });
    const grip = boxes.find(({ mesh }) => (mesh.material as THREE.Material).name === GRIP);
    const leaf = boxes.filter((b) => b !== grip).reduce((all, { box }) => all.union(box), new THREE.Box3());
    if (!grip || leaf.isEmpty()) continue;
    const off = (grip.box.min.z + grip.box.max.z - leaf.min.z - leaf.max.z) / 2;
    // The grip is still on the door's side (south): over to the other edge, and the hinge to where it was.
    if (off <= 0) continue;
    grip.mesh.position.z -= 2 * off;
    grip.mesh.updateMatrixWorld(true);
    node.userData.open_max = -Math.abs(Number(node.userData.open_max));
  }
}
