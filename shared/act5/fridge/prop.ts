// M-169: the fridge as a thing that goes over: it hangs on its foot on the table's side with what stands on it. Made when the flat is, before its
// rooms are joined into few meshes. The box and the bottles on top are not there while the chase plays.
import * as THREE from 'three';
import { FOOT } from './fall.ts';

const ON_TOP = ['kitchen__decor__fridge_bottles', 'kitchen__decor__fridge_top'];
/** The fridge on its hinge; undefined where there is none, or it stands elsewhere (a flat arranged in the editor). */
export function hingeFridge(root: THREE.Object3D): THREE.Object3D | undefined {
  const node = root.getObjectByName('kitchen__fridge'); if (!node) return undefined;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(node); if (Math.abs(box.max.x - FOOT) > .03) return undefined;
  const hinge = new THREE.Group(); hinge.name = 'kitchen__fridge_over'; hinge.position.set(FOOT, 0, 0); root.add(hinge); hinge.updateWorldMatrix(true, false);
  hinge.attach(node);
  for (const name of ON_TOP) { const it = root.getObjectByName(name); if (it) hinge.attach(it); }
  hinge.traverse((it) => { it.userData.loose = true; it.updateMatrix(); it.matrixAutoUpdate = false; });
  hinge.updateMatrixWorld(true);
  return hinge;
}
export function createFridge(hinge: THREE.Object3D) {
  const loads = ON_TOP.flatMap((name) => hinge.getObjectByName(name) ?? []);
  let leant = 0;
  /** Undefined: no chase, it stands with everything on it. */
  return function update(tilt: number | undefined) {
    for (const it of loads) it.visible = tilt === undefined;
    if ((tilt ?? 0) === leant) return;
    leant = tilt ?? 0;
    hinge.rotation.z = -leant; hinge.updateMatrix(); hinge.updateMatrixWorld(true);
  };
}
