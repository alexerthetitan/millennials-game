// M-165: the cloth of a trouser leg taken together in a fist. There is no leg inside it: as wide as it hangs, no hand closes round it. The
// points round the ankle go in toward the bone while somebody holds them, and back out when he lets go; the shoe stays as it is, and so does the model's file.
import * as THREE from 'three';
import type { Side } from './fingers.ts';

/** Metres: as thick as an ankle is with the cloth pressed on it, and how much of what stands out further is left; the fist's half width, and
 *  how far beyond it the cloth still gives; how deep the folds are that run out of it. */
const ANKLE = .045, LEFT = .08, FIST = .055, GIVES = .19, FOLD = .0045;
/** Where on the shin it is taken, from knee (0) to ankle (1). */
export const TAKEN = .85;

interface Piece { mesh: THREE.SkinnedMesh; list: Uint32Array; from: Float32Array; way: Float32Array; normals: Float32Array; turned: Float32Array }
export function createGather(bones: Record<string, THREE.Object3D>, meshes: readonly THREE.Object3D[], side: Side) {
  const pieces: Piece[] = [], v = new THREE.Vector3(), n = new THREE.Vector3(), knee = new THREE.Vector3(), ankle = new THREE.Vector3(), a = new THREE.Vector3(), back = new THREE.Matrix4();
  for (const it of meshes) it.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const all = mesh.skeleton.bones, at = (name: string) => all.indexOf(bones[side + name] as THREE.Bone), shin = at('LowerLeg'), foot = at('Foot');
    if (shin < 0 || foot < 0) return;
    // As the mesh was bound, all of it in one space.
    knee.setFromMatrixPosition(back.copy(mesh.skeleton.boneInverses[shin]).invert()); ankle.setFromMatrixPosition(back.copy(mesh.skeleton.boneInverses[foot]).invert());
    const long = a.copy(ankle).sub(knee).length(), g = mesh.geometry, { position, skinIndex, skinWeight, normal } = g.attributes, count = position.count; a.divideScalar(long);
    const own = new Uint8Array(count);
    for (let i = 0; i < count; i++) { let w = 0; for (let k = 0; k < 4; k++) { const b = skinIndex.getComponent(i, k); if (b === shin || b === foot) w += skinWeight.getComponent(i, k); } own[i] = w > .5 ? 1 : 0; }
    if (!own.includes(1)) return;
    // Which points hang together: the shoe is another piece than the cloth (the one that goes on far below the ankle).
    const root = Uint32Array.from({ length: count }, (_, i) => i), find = (i: number) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, same = new Map<string, number>();
    const space = (i: number) => v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).sub(knee);
    for (let i = 0; i < count; i++) if (own[i]) { const key = space(i).toArray().map((x) => Math.round(x * 4e3)).join(); const first = same.get(key); if (first === undefined) same.set(key, i); else root[find(i)] = find(first); }
    const index = g.index;
    if (index) for (let t = 0; t < index.count; t += 3) { const [p, q, r] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]; if (own[p] && own[q] && own[r]) { root[find(q)] = find(p); root[find(r)] = find(p); } }
    const top = new Map<number, number>(); for (let i = 0; i < count; i++) if (own[i]) { const r = find(i); top.set(r, Math.min(top.get(r) ?? 9, space(i).dot(a) / long)); }
    const list: number[] = [], from: number[] = [], way: number[] = [], normals: number[] = [], turned: number[] = [], u = new THREE.Vector3(1, 0, 0).addScaledVector(a, -a.x).normalize(), w = new THREE.Vector3().crossVectors(a, u);
    // (Points in the bind pose's space go back into the mesh's own.)
    back.copy(mesh.bindMatrix).invert();
    for (let i = 0; i < count; i++) {
      if (!own[i] || top.get(find(i))! > .7) continue;
      const along = space(i).dot(a), far = Math.abs(along - TAKEN * long), much = 1 - THREE.MathUtils.smoothstep(far, FIST, FIST + GIVES);
      if (much <= 0) continue;
      const out = v.clone().addScaledVector(a, -along), r = out.length(), angle = Math.atan2(out.dot(w), out.dot(u));
      if (r < 1e-4) continue;
      out.divideScalar(r);
      const beside = THREE.MathUtils.smoothstep(far, FIST * .8, FIST + .02) * much, near = r > ANKLE ? ANKLE + (r - ANKLE) * LEFT : r, to = r + (near - r) * much + FOLD * beside * Math.sin(angle * 9 + along * 25);
      list.push(i); from.push(position.getX(i), position.getY(i), position.getZ(i));
      v.addScaledVector(out, to - r).add(knee).applyMatrix4(back); way.push(v.x - position.getX(i), v.y - position.getY(i), v.z - position.getZ(i));
      // It narrows towards the fist: the cloth above looks down a little, the cloth below up.
      if (normal) { n.fromBufferAttribute(normal, i); normals.push(n.x, n.y, n.z); const slope = Math.sign(TAKEN * long - along) * Math.min(.8, Math.max(0, r - ANKLE) / GIVES * 1.5) * 4 * much * (1 - much), fold = -.55 * beside * Math.cos(angle * 9 + along * 25); n.addScaledVector(a, slope).addScaledVector(w.clone().multiplyScalar(Math.cos(angle)).addScaledVector(u, -Math.sin(angle)), fold).normalize(); turned.push(n.x, n.y, n.z); }
    }
    if (list.length) pieces.push({ mesh, list: Uint32Array.from(list), from: Float32Array.from(from), way: Float32Array.from(way), normals: Float32Array.from(normals), turned: Float32Array.from(turned) });
  });
  let is = 0;
  const fresh = (it: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { if ('data' in it) it.data.needsUpdate = true; else it.needsUpdate = true; };
  return {
    /** 0: as it hangs, 1: tight in the fist. */
    set(much: number) {
      const to = Math.max(0, Math.min(1, much));
      if (Math.abs(to - is) < .002 && (to !== 0 || is === 0)) return;
      is = to;
      for (const { mesh, list, from, way, normals, turned } of pieces) {
        const { position, normal } = mesh.geometry.attributes;
        list.forEach((i, k) => { position.setXYZ(i, from[k * 3] + way[k * 3] * to, from[k * 3 + 1] + way[k * 3 + 1] * to, from[k * 3 + 2] + way[k * 3 + 2] * to);
          if (normals.length) normal.setXYZ(i, normals[k * 3] + (turned[k * 3] - normals[k * 3]) * to, normals[k * 3 + 1] + (turned[k * 3 + 1] - normals[k * 3 + 1]) * to, normals[k * 3 + 2] + (turned[k * 3 + 2] - normals[k * 3 + 2]) * to); });
        fresh(position); if (normals.length) fresh(normal);
      }
    },
    /** How many points it moves, for a test. */
    size: pieces.reduce((sum, { list }) => sum + list.length, 0),
  };
}
