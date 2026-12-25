// M-125: a player's own eyes stand a hand's breadth before the back of the chair they sit on, and their own body is not drawn: turned
// round, its corner stood in the bottom of their picture as a torn white shape. So on their own page, and only while their eyes are there,
// that chair has no back. Everybody else and the TV see all of it.
import * as THREE from 'three';
import type { Point } from './level/apartment.ts';

/** What of a chair is its back: a piece that hangs together, this high up on the whole and this far behind the seat's middle (m). */
const BACK = { up: .58, behind: .04 };
/** Where it stands on the seat (m above the floor). */
const FOOT = .47;
/** Its height by how far the eyes are from the seat's middle (m): none up to `none`, all from `all` on. Who stands next to it is further off. */
const NEAR = { none: .1, all: .5 };

/** `chair`: as it stands in the flat, its matrices up to date; `seat`: the middle of the seat, `yaw` as who sits there looks. */
export function createSeatBack(chair: THREE.Object3D, seat: Point & { yaw: number }) {
  const swaps: { mesh: THREE.Mesh; whole: THREE.BufferGeometry; open: THREE.BufferGeometry; back: THREE.Mesh }[] = [], at = new THREE.Vector3();
  chair.traverse((node) => {
    const mesh = node as THREE.Mesh, position = mesh.isMesh ? mesh.geometry.attributes.position : undefined;
    if (!position) return;
    const { index } = mesh.geometry, corners = index?.count ?? position.count, of = (i: number) => index ? index.getX(i) : i;
    // The corners at one place are one: what hangs together finds one another through them.
    const root = Array.from({ length: position.count }, (_, i) => i), first = new Map<string, number>();
    const find = (i: number) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    const up = new Float32Array(position.count), behind = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      up[i] = at.y;
      behind[i] = (at.x - seat.x) * Math.sin(seat.yaw) + (at.z - seat.z) * Math.cos(seat.yaw);
      const key = [at.x, at.y, at.z].map((v) => Math.round(v * 5000)).join(), same = first.get(key);
      if (same === undefined) first.set(key, i); else root[find(i)] = find(same);
    }
    for (let i = 0; i < corners; i += 3) { root[find(of(i + 1))] = find(of(i)); root[find(of(i + 2))] = find(of(i)); }
    const sums = new Map<number, [number, number, number]>();
    for (let i = 0; i < corners; i++) { const v = of(i), sum = sums.get(find(v)) ?? [0, 0, 0]; sum[0] += up[v]; sum[1] += behind[v]; sum[2]++; sums.set(find(v), sum); }
    const kept: number[] = [], gone: number[] = [];
    for (let i = 0; i < corners; i += 3) {
      const [high, far, n] = sums.get(find(of(i)))!;
      (high / n < BACK.up || far / n < BACK.behind ? kept : gone).push(of(i), of(i + 1), of(i + 2));
    }
    if (kept.length === corners) return;
    const part = (corners: number[]) => {
      const geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(name, attribute);
      return geometry.setIndex(corners);
    };
    // Under its mesh, so that it moves, hides and goes with the chair.
    const back = new THREE.Mesh(part(gone), mesh.material);
    back.name = 'seat-back';
    back.castShadow = mesh.castShadow; back.receiveShadow = mesh.receiveShadow; back.layers.mask = mesh.layers.mask;
    back.matrixAutoUpdate = back.visible = false;
    swaps.push({ mesh, whole: mesh.geometry, open: part(kept), back });
  });
  for (const { mesh, back } of swaps) mesh.add(back);
  let shown = 1;
  const squash = new THREE.Matrix4(), base = new THREE.Matrix4().makeTranslation(0, FOOT, 0), under = new THREE.Matrix4().makeTranslation(0, -FOOT, 0);
  return {
    /** How many of its meshes have a part of the back. */
    size: swaps.length,
    /** How much of its height it has for these eyes, 0 to 1. */
    height(eye: Point) {
      const k = Math.min(1, Math.max(0, (Math.hypot(eye.x - seat.x, eye.z - seat.z) - NEAR.none) / (NEAR.all - NEAR.none)));
      return k * k * (3 - 2 * k);
    },
    /** `k`: that height. It sinks into the seat and comes out of it, so nobody sees it jump, not even who looks at it while getting up. */
    show(k: number) {
      if (k === shown) return;
      shown = k;
      for (const { mesh, whole, open, back } of swaps) {
        mesh.geometry = k === 1 ? whole : open;
        back.visible = k > 0 && k < 1;
        if (!back.visible) continue;
        // Upright in the flat, whatever the chair's own axes are.
        squash.makeScale(1, k, 1).premultiply(base).multiply(under);
        back.matrix.copy(mesh.matrixWorld).invert().multiply(squash).multiply(mesh.matrixWorld);
        back.updateMatrixWorld(true);
      }
    },
    dispose() { for (const { mesh, whole, open, back } of swaps) { mesh.geometry = whole; back.removeFromParent(); back.geometry.dispose(); open.dispose(); } },
  };
}
