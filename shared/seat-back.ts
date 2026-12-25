// M-125: a player's own eyes stand a hand's breadth before the back of the chair they sit on, and their own body is not drawn: turned
// round, its corner stood in the bottom of their picture as a torn white shape. So on their own page, and only while their eyes are there,
// that chair has no back. Everybody else and the TV see all of it.
import * as THREE from 'three';
import type { Point } from './level/apartment.ts';

/** What of a chair is its back: a piece that hangs together, this high up on the whole and this far behind the seat's middle (m). */
const BACK = { up: .58, behind: .04 };
/** The eyes are at the seat: this near its middle (m). Who stands next to it is further off. */
const NEAR = .3;

/** `chair`: as it stands in the flat, its matrices up to date; `seat`: the middle of the seat, `yaw` as who sits there looks. */
export function createSeatBack(chair: THREE.Object3D, seat: Point & { yaw: number }) {
  const swaps: { mesh: THREE.Mesh; whole: THREE.BufferGeometry; open: THREE.BufferGeometry }[] = [], at = new THREE.Vector3();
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
    const kept: number[] = [];
    for (let i = 0; i < corners; i += 3) {
      const [high, far, n] = sums.get(find(of(i)))!;
      if (high / n < BACK.up || far / n < BACK.behind) kept.push(of(i), of(i + 1), of(i + 2));
    }
    if (kept.length === corners) return;
    const open = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) open.setAttribute(name, attribute);
    open.setIndex(kept);
    swaps.push({ mesh, whole: mesh.geometry, open });
  });
  return {
    /** Whether these eyes are those of who sits there. */
    at: (eye: Point) => Math.hypot(eye.x - seat.x, eye.z - seat.z) < NEAR,
    /** How many of its meshes have a part of the back. */
    size: swaps.length,
    show(back: boolean) { for (const { mesh, whole, open } of swaps) mesh.geometry = back ? whole : open; },
    dispose() { for (const { mesh, whole, open } of swaps) { mesh.geometry = whole; open.dispose(); } },
  };
}
