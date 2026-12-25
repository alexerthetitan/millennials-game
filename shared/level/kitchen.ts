// M-100: the baked kitchen as Xer wants it, until a bake has it so: the light switch on the free side of the door (the
// open leaf stands over its old place), the fridge's doors on the side towards the kitchen door, the washing machine's
// porthole hinged on the right.
import * as THREE from 'three';
import { cling } from '../decor/surface.ts';
import { rooms } from './apartment.ts';
import type { ApartmentModel } from './model.ts';

const GRIP = 'andrei_white_plastic_gloss';

/** Tiles over the baked shadow of a switch that was moved, in the light beside it. */
export function coverSwitch(model: Pick<ApartmentModel, 'root' | 'surfaces' | 'coat'>, keep: <T extends THREE.BufferGeometry>(g: T) => T) {
  const node = model.root.getObjectByName('shell__kitchen__switch'), was = node?.userData.was as [number, number, number] | undefined;
  if (!node || !was) return;
  const wall = model.surfaces('kitchen').filter((s) => /^tiles_wall/.test(s.name)).map((s) => s.mesh);
  const sheet = cling(wall, { at: was, normal: [1, 0, 0], w: .16, h: .16, off: .002, part: 'own', light: [was[0], was[1] + .2, was[2]] });
  if (!sheet) return;
  node.attach(new THREE.Mesh(keep(sheet), model.coat('kitchen', { decal: true }, wall[0].material as THREE.Material)));
}

/** Once, on the loaded flat (after widenModel). A model that already has it is left as it is. */
export function fitKitchen(root: THREE.Object3D) {
  const at = rooms.find((room) => room.id === 'kitchen')!.switch;
  for (const name of ['shell__kitchen__switch', 'shell__kitchen__switch_rocker']) {
    const node = root.getObjectByName(name);
    if (!node) continue;
    const middle = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3());
    const by = at.z - middle.z;
    if (Math.abs(by) < .05) continue;
    // Its shadow is baked into the tiles there: props.ts lays clean ones over it (coverSwitch).
    node.userData.was = [middle.x, middle.y, middle.z];
    node.position.z += by;
    node.updateMatrixWorld(true);
  }
  const fridge = root.getObjectByName('kitchen__fridge');
  if (fridge) turnFridge(fridge);
  // The washing machine's porthole is hinged on its right edge, where Xer reads its hinge.
  const porthole = root.getObjectByName('hall__washingMachine__open_door');
  if (porthole) porthole.userData.open_max = Math.abs(Number(porthole.userData.open_max));
}

/** The baked fridge looks at the table; its doors belong on the side towards the kitchen door: a quarter turn where it stands. The
 *  hinge comes to the table's edge, the grips to the kitchen door's. */
function turnFridge(fridge: THREE.Object3D) {
  const inverse = fridge.matrixWorld.clone().invert(), local = (mesh: THREE.Object3D) => new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
  const boxOf = (node: THREE.Object3D, only = (_: THREE.Mesh) => true) => {
    const all = new THREE.Box3();
    node.traverse((m) => { if (m instanceof THREE.Mesh && only(m)) all.union(new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute).applyMatrix4(local(m))); });
    return all;
  };
  const leaves = ['door_freezer', 'door_fridge'].map((part) => fridge.getObjectByName(`kitchen__fridge__open_${part}`));
  if (!leaves[0] || !leaves[1]) return;
  const leaf = boxOf(leaves[1]).getSize(new THREE.Vector3());
  // Already modelled this way, or turned before.
  if (fridge.userData.faces === 'door' || leaf.z < leaf.x) return;
  fridge.userData.faces = 'door';
  const all = boxOf(fridge, (m) => (m.material as THREE.Material).name !== GRIP);
  // East to south: (x, z) goes to (-z, x). The front in the old south side's plane, the side on the old front's.
  const turn = new THREE.Matrix4().makeRotationY(-Math.PI / 2);
  turn.setPosition(all.max.x + all.min.z + .01, 0, all.max.z - all.max.x);
  lightSide(fridge, leaves as THREE.Object3D[], all, turn, local);
  fridge.matrix.multiply(turn);
  fridge.matrix.decompose(fridge.position, fridge.quaternion, fridge.scale);
  fridge.updateMatrixWorld(true);
}

/** The side that stood against the wall was baked black and now looks at the table: it takes the light the doors had there. */
function lightSide(fridge: THREE.Object3D, leaves: THREE.Object3D[], all: THREE.Box3, turn: THREE.Matrix4, local: (m: THREE.Object3D) => THREE.Matrix4) {
  const v = new THREE.Vector3();
  // A door's flat picture is one lit rectangle: its light by place.
  const sheets = leaves.flatMap((leaf) => {
    const found: { z: number; y: number; dz: number; dy: number; at: THREE.Vector2; alongZ: THREE.Vector2; alongY: THREE.Vector2 }[] = [];
    leaf.traverse((m) => {
      if (!(m instanceof THREE.Mesh) || !/magnets/.test((m.material as THREE.Material).name)) return;
      const p = m.geometry.getAttribute('position'), uv = m.geometry.getAttribute('uv1'), to = local(m);
      if (!uv || p.count !== 4) return;
      const corners = [0, 1, 2, 3].map((i) => { v.fromBufferAttribute(p, i).applyMatrix4(to); return { z: v.z, y: v.y, uv: new THREE.Vector2(uv.getX(i), uv.getY(i)) }; });
      const z0 = Math.min(...corners.map((c) => c.z)), y0 = Math.min(...corners.map((c) => c.y)), z1 = Math.max(...corners.map((c) => c.z)), y1 = Math.max(...corners.map((c) => c.y));
      const corner = (z: number, y: number) => corners.reduce((a, b) => Math.hypot(a.z - z, a.y - y) < Math.hypot(b.z - z, b.y - y) ? a : b).uv;
      const at = corner(z0, y0);
      found.push({ z: z0, y: y0, dz: z1 - z0, dy: y1 - y0, at, alongZ: corner(z1, y0).clone().sub(at), alongY: corner(z0, y1).clone().sub(at) });
    });
    return found;
  });
  // One of them, the tall one, over the whole side: a seam between two would show.
  const sheet = sheets.sort((a, b) => b.dy - a.dy)[0];
  if (!sheet) return;
  fridge.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || leaves.some((leaf) => leaf === m || leaf.getObjectById(m.id)) || !m.geometry.getAttribute('uv1')) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), p = g.getAttribute('position'), to = local(m);
    const was = g.getAttribute('uv1'), light = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { light[i * 2] = was.getX(i); light[i * 2 + 1] = was.getY(i); }
    let any = false;
    for (let t = 0; t < p.count; t += 3) {
      const at = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, t + k).applyMatrix4(to));
      if (at.some((c) => c.z > all.min.z + .03)) continue;
      any = true;
      at.forEach((c, k) => {
        const z = c.clone().applyMatrix4(turn).z, u = THREE.MathUtils.clamp((z - all.min.z) / (all.max.z - all.min.z), .02, .98), w = THREE.MathUtils.clamp((c.y - all.min.y) / (all.max.y - all.min.y), .02, .98);
        light[(t + k) * 2] = sheet.at.x + sheet.alongZ.x * u + sheet.alongY.x * w;
        light[(t + k) * 2 + 1] = sheet.at.y + sheet.alongZ.y * u + sheet.alongY.y * w;
      });
    }
    if (!any) { g.dispose(); return; }
    g.setAttribute('uv1', new THREE.BufferAttribute(light, 2));
    m.geometry = g;
  });
}
