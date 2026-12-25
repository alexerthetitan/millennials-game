// M-137: the trousers stay under the shirt. In a bend the two folded into each other and the trousers came out through the hem. Around
// the waist they are therefore drawn as if they were DEEPER.by further from the eye: the shirt wins where the two are that near each
// other; everything else, and their shape, stays to the point. Worked out from the model itself when it is dressed (person.ts dress), so
// any file of these characters does and none is changed. (Leaving out what lies under the shirt did not help: they come out at the hem
// itself, and the gaps showed from below.)
import * as THREE from 'three';

const UNDER = /^(Alex|Marica)_Trousers|^Klax_Jeans|^(Rada|Sebi)_Shorts/, OVER = /^(Alex|Rada|Klax|Marica)_Tee|^Sebi_Shirt|^Marica_Jacket/;
/** Marica's drawstring lies on her trousers (one mesh with her shoes, which are far below). */
const WITH = /^Marica_Rest/;
/** Metres. `whole`, `none`: how far below the hem all of it and nothing of it is left. */
export const DEEPER = { by: .07, whole: .02, none: .15 } as const;
/** The hem's height is read in this many directions around the body, no further out than a sleeve. */
const ROUND = 48, WIDE = .24;

/** The points at rest, in metres. */
export function atRest(mesh: THREE.SkinnedMesh) {
  const { position } = mesh.geometry.attributes, out = new Float32Array(position.count * 3), v = new THREE.Vector3();
  // (Every bone gives the same in the rest pose.)
  const own = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.bones[0].matrixWorld, mesh.skeleton.boneInverses[0]).multiply(mesh.bindMatrix);
  for (let i = 0; i < position.count; i++) v.fromBufferAttribute(position, i).applyMatrix4(own).toArray(out, i * 3);
  return out;
}

/** Once per model, in its rest pose, each part with a material of its own (outfit()). */
export function tuck(model: THREE.Object3D) {
  const under: THREE.SkinnedMesh[] = [], over: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    if (UNDER.test(mesh.name) || WITH.test(mesh.name)) under.push(mesh);
    else if (OVER.test(mesh.name)) over.push(mesh);
  });
  if (!under.length || !over.length) return;
  model.updateWorldMatrix(true, true);
  const points = new Map([...under, ...over].map((mesh) => [mesh, atRest(mesh)])), hips = under[0].skeleton.bones.find((bone) => bone.name === 'Hips')!.getWorldPosition(new THREE.Vector3());
  const way = (x: number, z: number) => Math.floor((Math.atan2(x - hips.x, z - hips.z) / 2 / Math.PI + 1) * ROUND) % ROUND;
  // The lowest of each top; where two lie over each other the higher one, and of a slanted hem the higher end.
  const lowest = over.map((mesh) => {
    const at = points.get(mesh)!, low = new Float32Array(ROUND).fill(Infinity);
    for (let i = 0; i < at.length; i += 3) if (Math.hypot(at[i] - hips.x, at[i + 2] - hips.z) < WIDE) { const w = way(at[i], at[i + 2]); low[w] = Math.min(low[w], at[i + 1]); }
    return low;
  });
  // (An open jacket's front has only its collar there: not a hem.)
  const hem = Array.from({ length: ROUND }, (_, w) => Math.max(-Infinity, ...lowest.map((low) => low[w]).filter((y) => y < hips.y + .15)));
  const line = hem.map((_, w) => { const near = [-1, 0, 1].map((k) => hem[(w + k + ROUND) % ROUND]); return Math.max(...near); });
  for (const mesh of under) {
    const { geometry } = mesh, at = points.get(mesh)!, count = at.length / 3, deeper = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // (Marica_Rest has scraps of her cuffs and hands too, out at the arms.)
      if (Math.hypot(at[i * 3] - hips.x, at[i * 3 + 2] - hips.z) > WIDE) continue;
      const above = at[i * 3 + 1] - line[way(at[i * 3], at[i * 3 + 2])];
      deeper[i] = DEEPER.by * THREE.MathUtils.smoothstep(above, -DEEPER.none, -DEEPER.whole);
    }
    geometry.setAttribute('deeper', new THREE.BufferAttribute(deeper, 1));
    (mesh.material as THREE.Material).userData.deeper = true;
  }
}

/** WebGL: only the depth changes, not the place on the screen. (WebGPU: gpu/person.ts.) */
export const deeperVertex = (vertex: string) => vertex.replace('#include <common>', '#include <common>\nattribute float deeper;')
  .replace('#include <project_vertex>', `#include <project_vertex>
	vec4 deeperAt = projectionMatrix * vec4( mvPosition.xy, mvPosition.z - deeper, 1.0 );
	gl_Position.z = deeperAt.z * gl_Position.w / deeperAt.w;`);
