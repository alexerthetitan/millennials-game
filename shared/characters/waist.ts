// M-137: the trousers stay under the shirt. In a bend the two folded into each other and the trousers came out through the hem. Around
// the waist they are therefore drawn as if they were DEEPER.by further from the eye: the shirt wins where the two are that near each
// other; everything else, and their shape, stays to the point. The shirt's inside goes back with them, or it would win from below
// too. Worked out from the model itself when it is dressed (person.ts dress), so any file of these characters does and none is changed.
// (Leaving out what lies under the shirt did not help: they come out at the hem itself, and the gaps showed from below.)
import * as THREE from 'three';

const UNDER = /^(Alex|Marica)_Trousers|^Klax_Jeans|^(Rada|Sebi)_Shorts/, OVER = /^(Alex|Rada|Klax|Marica)_Tee|^Sebi_Shirt|^Marica_Jacket/;
/** Metres. `whole`, `none`: how far below the hem all of it and nothing of it is left. */
export const DEEPER = { by: .1, whole: .06, none: .15 } as const;
/** How far above the hem the shirt's inside goes back with the trousers: all of it, nothing of it. */
const INSIDE = [.2, .3] as const;
/** Marica only in front: metres before the hips from which none and all of it. Behind, the white tee
 *  comes out under the jacket in a bend: drawn over the trousers it left white scraps on them. */
const FRONT = { who: /^Marica_/, from: [0, .06] } as const;
/** What is drawn deeper: `all` of a part, or only its `inside`, what faces away from the eye. */
export type Deeper = 'all' | 'inside';
/** The cosine to the eye from which a point counts as inside, and until which not. */
export const AWAY = [-.1, .1] as const;
/** Getting up from the back the hips lean back and a thigh comes up to the chest: there the shirt is wound through the lap, and drawing it
 *  over tore the trousers' edge. `lean`: how far the hips' front looks up (its y), from none of the change to all of it; `fold`: degrees
 *  between thigh and chest, all of it to none. Bending, crouching, kneeling and sitting lean forward or not at all; lying flat has no fold. */
export const LAP = { lean: [.1, .3], fold: [95, 115] } as const;
/** A kick, standing: one thigh up and the other leg straight, under a trunk that leans back. Drawn deeper, the raised thigh had a hole at the hip
 *  (M-131). `lean` as above; `up`: degrees between thigh and chest, all of it to none; `down`: the same of the other leg, none of it to all. */
export const RAISED = { lean: [-.02, .02], up: [124, 130], down: [152, 158] } as const;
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

/** Once per model, in its rest pose, each part with a material of its own (outfit()). Returns how much of it holds in the pose of the
 *  moment, 0 to 1: the shaders ask at every drawing. */
export function tuck(model: THREE.Object3D): (() => number) | undefined {
  const under: THREE.SkinnedMesh[] = [], over: THREE.SkinnedMesh[] = [], rest: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    if (UNDER.test(mesh.name)) under.push(mesh);
    else (OVER.test(mesh.name) ? over : rest).push(mesh);
  });
  if (!under.length || !over.length) return;
  model.updateWorldMatrix(true, true);
  const points = new Map([...under, ...over, ...rest].map((mesh) => [mesh, atRest(mesh)])), hips = under[0].skeleton.bones.find((bone) => bone.name === 'Hips')!.getWorldPosition(new THREE.Vector3());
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
  // What lies on or in the trousers goes back with them, or it would come through: Marica's drawstring, bare legs in shorts.
  for (const mesh of [...under, ...rest]) {
    const { geometry } = mesh, at = points.get(mesh)!, count = at.length / 3, deeper = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // (Not the arms and hands, straight out at rest.)
      if (Math.hypot(at[i * 3] - hips.x, at[i * 3 + 2] - hips.z) > WIDE) continue;
      const above = at[i * 3 + 1] - line[way(at[i * 3], at[i * 3 + 2])];
      deeper[i] = DEEPER.by * THREE.MathUtils.smoothstep(above, -DEEPER.none, -DEEPER.whole);
      // (Nor the neck and the head.)
      if (rest.includes(mesh)) deeper[i] *= 1 - THREE.MathUtils.smoothstep(above, 0, .1);
    }
    if (!deeper.some((by) => by > 0)) continue;
    geometry.setAttribute('deeper', new THREE.BufferAttribute(deeper, 1));
    (mesh.material as THREE.Material).userData.deeper = 'all';
  }
  for (const mesh of over) {
    const at = points.get(mesh)!, deeper = new Float32Array(at.length / 3);
    for (let i = 0; i < deeper.length; i++) if (Math.hypot(at[i * 3] - hips.x, at[i * 3 + 2] - hips.z) <= WIDE) deeper[i] = DEEPER.by * (1 - THREE.MathUtils.smoothstep(at[i * 3 + 1] - line[way(at[i * 3], at[i * 3 + 2])], ...INSIDE));
    mesh.geometry.setAttribute('deeper', new THREE.BufferAttribute(deeper, 1));
    (mesh.material as THREE.Material).userData.deeper = 'inside';
  }
  if (FRONT.who.test(under[0].name)) for (const [mesh, at] of points) {
    const { deeper } = mesh.geometry.attributes;
    if (deeper) for (let i = 0; i < deeper.count; i++) deeper.setX(i, deeper.getX(i) * THREE.MathUtils.smoothstep(at[i * 3 + 2] - hips.z, ...FRONT.from));
  }
  const bone = (name: string) => under[0].skeleton.bones.find((b) => b.name === name)!;
  const pelvis = bone('Hips'), chest = bone('Chest'), legs = ['Left', 'Right'].map((side) => [bone(`${side}UpperLeg`), bone(`${side}LowerLeg`)]);
  const from = new THREE.Vector3(), up = new THREE.Vector3(), thigh = new THREE.Vector3();
  // (To the lower chest: with the upper one Sebi's scratch, bent over his own arm, counted as a lap too.)
  return () => {
    // (The hips' own front is their z.)
    const m = pelvis.matrixWorld.elements, back = m[9] / Math.hypot(m[8], m[9], m[10]), { smoothstep, RAD2DEG } = THREE.MathUtils;
    if (back <= RAISED.lean[0]) return 1;
    up.setFromMatrixPosition(chest.matrixWorld).sub(from.setFromMatrixPosition(pelvis.matrixWorld));
    const folds = legs.map(([hip, knee]) => thigh.setFromMatrixPosition(knee.matrixWorld).sub(from.setFromMatrixPosition(hip.matrixWorld)).angleTo(up) * RAD2DEG), fold = Math.min(...folds);
    return 1 - Math.max(smoothstep(back, ...LAP.lean) * (1 - smoothstep(fold, ...LAP.fold)),
      smoothstep(back, ...RAISED.lean) * (1 - smoothstep(fold, ...RAISED.up)) * smoothstep(Math.max(...folds), ...RAISED.down));
  };
}

/** WebGL: only the depth changes, not the place on the screen. (WebGPU: gpu/person.ts.) */
export const deeperVertex = (vertex: string, what: Deeper) => vertex.replace('#include <common>', '#include <common>\nattribute float deeper;\nuniform float tucked;')
  .replace('#include <project_vertex>', `#include <project_vertex>
	float deeperBy = deeper * tucked;${what === 'inside' ? `
	deeperBy *= 1.0 - smoothstep( ${AWAY[0].toFixed(2)}, ${AWAY[1].toFixed(2)}, dot( normalize( transformedNormal ), normalize( - mvPosition.xyz ) ) );` : ''}
	vec4 deeperAt = projectionMatrix * vec4( mvPosition.xy, mvPosition.z - deeperBy, 1.0 );
	gl_Position.z = deeperAt.z * gl_Position.w / deeperAt.w;`);
