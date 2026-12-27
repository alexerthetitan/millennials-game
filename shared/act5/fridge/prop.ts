// M-169: the fridge as a thing that goes over: it hangs on its foot on the table's side with what stands on it. Made when the flat is, before its
// rooms are joined into few meshes. The box and the bottles on top leave it as it goes and lie where they came down; dust as it hits the floor.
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
/** From so much of a tilt on (radians) what stands on it slides off; seconds are its own clock's. */
const SLIDES = .3, G = 9.8;
export function createFridge(hinge: THREE.Object3D) {
  const turn = new THREE.Matrix4(), off = new THREE.Matrix4(), v = new THREE.Vector3(), axis = new THREE.Vector3();
  const loads = ON_TOP.flatMap((name, i) => { const it = hinge.getObjectByName(name); if (!it) return []; const box = new THREE.Box3().setFromObject(it), mid = box.getCenter(new THREE.Vector3()); return [{ it, home: it.matrix.clone(), mid: mid.sub(new THREE.Vector3(FOOT, 0, 0)), half: Math.min(box.max.x - box.min.x, box.max.y - box.min.y) / 2, i }]; });
  let leant = 0, since: number | undefined;
  /** `now`: ms on the scene's clock. */
  return function update(tilt: number, now: number) {
    if (tilt > SLIDES) since ??= now; else since = undefined;
    if (tilt === leant && since === undefined) return;
    leant = tilt;
    hinge.rotation.z = -tilt; hinge.updateMatrix();
    const inverse = off.copy(hinge.matrix).invert();
    for (const { it, home, mid, half, i } of loads) {
      if (since === undefined) { it.matrix.copy(home); continue; }
      // As the tilt lets it go: thrown to the table's side, down on the floor or the bench, and there it stays.
      const u = (now - since) / 1000, x0 = Math.cos(SLIDES) * mid.x + Math.sin(SLIDES) * mid.y, y0 = -Math.sin(SLIDES) * mid.x + Math.cos(SLIDES) * mid.y, vx = 1.9 + i * .35, vy = -.3, low = half + .01;
      const down = (vy + Math.sqrt(vy * vy + 2 * G * (y0 - low))) / G, k = Math.min(u, down), slid = .22 * (1 - Math.exp(-Math.max(0, u - down) * 5)), spin = SLIDES + (Math.PI / 2 - SLIDES) * Math.min(1, k / down);
      turn.makeRotationAxis(axis.set(0, 0, 1), -spin).setPosition(FOOT + x0 + vx * k + slid, Math.max(low, y0 + vy * k - G * k * k / 2), mid.z + (i ? .5 : -.1) * k);
      it.matrix.copy(inverse).multiply(turn).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z)).multiply(home);
    }
    hinge.updateMatrixWorld(true); void v;
  };
}
