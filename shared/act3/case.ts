// M-145: the bookcase in the gaming room as a thing that falls: it hangs on its front foot, what stands on its shelves goes with it, its
// books come down and the dust goes up. How far, and when: bookcase.ts. Made when the flat is, before its rooms are joined into few meshes.
import * as THREE from 'three';
import { furniture } from '../level/apartment.ts';
import { prop } from '../redroom.ts';
import type { Wreck } from './bookcase.ts';

export const CASE = 'gamingBookcase';
/** Its front foot, and the space it takes with what is on it (metres on the plan). */
const FOOT = 9.13, ROOM = { x: [2.97, 4.27], y: [.02, 2.15], z: [8.735, 9.2] } as const;
const COLOURS = ['#4e1c1a', '#1d2b3d', '#8d8265', '#2a4232', '#5e4020', '#979183', '#2a2e35', '#6b2c22'];

/** The case on its hinge, undefined where it stands elsewhere (a flat arranged in the editor) or is not there. */
export function hingeCase(root: THREE.Object3D): THREE.Object3D | undefined {
  const box = furniture.find((f) => f.id === CASE)?.box, node = root.getObjectsByProperty('isObject3D', true).find((it) => it.userData?.furniture === CASE);
  if (!node || !box || Math.abs(box.z + box.d - FOOT) > .05 || Math.abs(box.x - 3) > .05) return undefined;
  const hinge = new THREE.Group(), v = new THREE.Vector3();
  hinge.name = 'gaming__case';
  hinge.position.set(0, 0, FOOT);
  root.add(hinge);
  hinge.updateWorldMatrix(true, false);
  hinge.attach(node);
  const inside = (p: THREE.Vector3) => p.x > ROOM.x[0] && p.x < ROOM.x[1] && p.y > ROOM.y[0] && p.y < ROOM.y[1] && p.z > ROOM.z[0] && p.z < ROOM.z[1];
  // What stands on its shelves is part of bigger meshes: cut out of them.
  const whole: THREE.Mesh[] = [], bounds = new THREE.Box3(), space = new THREE.Box3(new THREE.Vector3(ROOM.x[0], ROOM.y[0], ROOM.z[0]), new THREE.Vector3(ROOM.x[1], ROOM.y[1], ROOM.z[1]));
  root.traverse((it) => {
    const mesh = it as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material) || /portrait/.test(mesh.name) || !mesh.geometry.attributes.position) return;
    for (let up: THREE.Object3D | null = mesh; up; up = up.parent) if (up === hinge) return;
    mesh.updateWorldMatrix(true, false);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld).intersectsBox(space)) whole.push(mesh);
  });
  for (const mesh of whole) {
    const { geometry } = mesh, points = geometry.attributes.position, index = geometry.index, count = index ? index.count : points.count, on: number[] = [], off: number[] = [];
    const in_ = (i: number) => inside(v.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld));
    for (let i = 0; i < count; i += 3) {
      const three = [0, 1, 2].map((k) => index ? index.getX(i + k) : i + k);
      (three.every(in_) ? on : off).push(...three);
    }
    if (!on.length) continue;
    const part = new THREE.Mesh(cut(geometry, on), mesh.material);
    part.name = mesh.name + '__on_case';
    Object.assign(part.userData, mesh.userData);
    part.castShadow = mesh.castShadow; part.receiveShadow = mesh.receiveShadow; part.renderOrder = mesh.renderOrder;
    mesh.matrixWorld.decompose(part.position, part.quaternion, part.scale);
    part.position.z -= FOOT;
    hinge.add(part);
    if (off.length) mesh.geometry = cut(geometry, off); else mesh.removeFromParent();
  }
  hinge.traverse((it) => { it.userData.loose = true; it.updateMatrix(); it.matrixAutoUpdate = false; });
  hinge.updateMatrixWorld(true);
  return hinge;
}
/** The same points, only these triangles (small: only the points they use). */
function cut(geometry: THREE.BufferGeometry, triangles: number[]) {
  const made = new THREE.BufferGeometry(), used = [...new Set(triangles)], at = new Map(used.map((old, i) => [old, i]));
  for (const [name, from] of Object.entries(geometry.attributes)) {
    const size = from.itemSize, plain = from as THREE.BufferAttribute, array = new ((plain as unknown as { isInterleavedBufferAttribute?: true }).isInterleavedBufferAttribute ? Float32Array : plain.array.constructor as Float32ArrayConstructor)(used.length * size);
    const to = new THREE.BufferAttribute(array, size, array instanceof Float32Array ? false : plain.normalized);
    used.forEach((old, i) => { for (let k = 0; k < size; k++) to.setComponent(i, k, from.getComponent(old, k)); });
    made.setAttribute(name, to);
  }
  made.setIndex(triangles.map((i) => at.get(i)!));
  return made;
}

/** `phone`: lit by the torch, like the rest there. */
export function createWreck(scene: THREE.Object3D, hinge: THREE.Object3D, phone: boolean) {
  const holder = new THREE.Group(), axis = new THREE.Quaternion(), flat = new THREE.Quaternion(), turn = new THREE.Euler();
  holder.name = 'wreck'; holder.visible = false;
  let books: ReturnType<typeof make>['books'] | undefined, dust: ReturnType<typeof make>['dust'] | undefined, leant = 0;
  function make() {
    let seed = 7;
    const any = () => (seed = seed * 16807 % 2147483647) / 2147483647, // (On the TV in the scene's own light, like the two of them: a colour that shines by itself is a toy's there.)
      covers = COLOURS.map((color) => phone ? prop({ color }, true) : new THREE.MeshStandardMaterial({ color, roughness: .85 }));
    const books = Array.from({ length: 34 }, (_, i) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(.03 + any() * .03, .19 + any() * .07, .14 + any() * .03), covers[i % covers.length]);
      holder.add(mesh);
      return { mesh, x: 3.08 + any() * 1.1, y: .5 + any() * 1.3, vx: (any() - .5) * 1.6, vz: .3 + any() * 1.6, vy: any() * 1.2, from: any() * .35, a: any() * 6, w: (any() - .5) * 11, axis: new THREE.Vector3(any() - .5, any() - .5, any() - .5).normalize() };
    });
    const canvas = document.createElement('canvas'), c = (canvas.width = canvas.height = 64, canvas.getContext('2d')!), round = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    round.addColorStop(0, 'rgba(190,180,165,.5)'); round.addColorStop(1, 'rgba(190,180,165,0)');
    c.fillStyle = round; c.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(canvas);
    const dust = Array.from({ length: 22 }, () => {
      const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
      holder.add(mesh);
      return { mesh, x: 2.8 + any() * 1.6, z: 9.6 + any() * 1.5, y: .05 + any() * .5, vx: (any() - .5) * .9, vy: .1 + any() * .35, size: .4 + any() * .7 };
    });
    scene.add(holder);
    return { books, dust };
  }
  return function update({ tilt, mess, lands = .55 }: Wreck) {
    if (tilt !== leant) {
      leant = tilt;
      hinge.quaternion.setFromEuler(turn.set(tilt * Math.PI / 180, 0, 0)); hinge.updateMatrix(); hinge.updateMatrixWorld(true);
    }
    holder.visible = mess !== undefined;
    if (mess === undefined) return;
    if (!books) ({ books, dust } = make());
    for (const { mesh, x, y, vx, vy, vz, from, a, w, axis: about } of books) {
      const u = mess - from;
      if (!(mesh.visible = u > 0)) continue;
      const down = (vy + Math.sqrt(vy * vy + 2 * 9.8 * (y - .03))) / 9.8, k = Math.min(u, down), slides = 1 - Math.exp(-Math.max(0, u - down) * 6);
      mesh.position.set(x + vx * (k + slides * .12), Math.max(.03, y + vy * k - 4.9 * k * k), 9.25 + vz * (k + slides * .12));
      mesh.quaternion.copy(axis.setFromAxisAngle(about, a + w * k));
      if (u > down) mesh.quaternion.slerp(flat.setFromEuler(turn.set(0, a, Math.PI / 2)), Math.min(1, (u - down) * 9));
    }
    for (const { mesh, x, y, z, vx, vy, size } of dust!) {
      const u = mess - lands;
      if (!(mesh.visible = u > 0 && u < 3)) continue;
      mesh.position.set(x + vx * (1 - Math.exp(-u * 2)), y + vy * (1 - Math.exp(-u * 1.5)), z);
      mesh.scale.setScalar(size * (1 + 1.4 * (1 - Math.exp(-u * 2.5))));
      mesh.material.opacity = .11 * Math.min(1, u * 12) * Math.exp(-u * 2.1);
    }
  };
}
