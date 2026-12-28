// M-178: the skin under a player's chin. In the models it already leaves the head halfway along the underside of the jaw and goes with the neck: when
// the head is raised on a leaning neck, that skin stays behind and hangs from chin to collar as one bulge, a big double chin. On a person the
// underside of the jaw goes with the skull as far back as the hyoid bone, and only from that corner down does the throat stretch. So here the head
// keeps the skin to that corner, and gives it up over the front of the throat. The corner itself was blunt in the models too (122 to 129 degrees from
// the side, where Sebi has about 90 and a lean neck 105 to 120), so it is also drawn in, up and back, by about a centimetre. At rest nothing past REACH moves.
import * as THREE from 'three';
import type { Character } from '../constants.ts';

/** From the head's joint, metres: the corner between the underside of the jaw and the throat, forward and up; and over how much of the throat below it the head lets go. */
export const THROAT: Record<Character, { z: number; y: number; long: number }> = {
  alex: { z: .085, y: -.086, long: .06 },
  marica: { z: .095, y: -.12, long: .05 },
  klax: { z: .07, y: -.086, long: .055 },
  rada: { z: .1, y: -.074, long: .06 },
};
/** How far the corner is drawn in, metres, and how far round it the skin follows: sideways, up and down, front to back. The jaw's edge and the chin are outside. */
const DRAWN = new THREE.Vector3(0, .008, -.011), REACH = [.05, .045, .05] as const;
/** The corner's line rises so much towards the ear. Behind `from` (metres before the head's joint) the nape keeps its own; from `whole` on it is all new. */
const LINE = { rise: .55, from: -.01, whole: .05 } as const;
const STEPS = 255;
const done = new WeakSet<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>();

/** Once per model, in the rest pose. A geometry two models share is changed once. */
export function holdThroat(model: THREE.Object3D, who: Character) {
  const { z: front, y: under, long } = THROAT[who];
  model.updateWorldMatrix(true, true);
  const own = new THREE.Matrix4().copy(model.matrixWorld).invert(), at = new THREE.Vector3(), joint = new THREE.Vector3(), moved = new THREE.Vector3(), fall = new THREE.Vector3(), n = new THREE.Vector3();
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !/_Face$/.test(mesh.name)) return;
    const { skinIndex: index, skinWeight: weight, position } = mesh.geometry.attributes, bones = mesh.skeleton.bones, head = bones.findIndex((bone) => bone.name === 'Head');
    if (head < 0 || done.has(weight)) return;
    done.add(weight);
    joint.setFromMatrixPosition(bones[head].matrixWorld).applyMatrix4(own);
    // From the file's own numbers to the model's rest pose, the same for every point, and back.
    const out = new THREE.Matrix4().multiplyMatrices(own, mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(bones[head].matrixWorld).multiply(mesh.skeleton.boneInverses[head]).multiply(mesh.bindMatrix);
    const back = out.clone().invert(), turn = new THREE.Matrix3().getNormalMatrix(out), unturn = turn.clone().invert(), { normal } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld).applyMatrix4(own).sub(joint);
      // The corner drawn in. The normal turns with it, exactly, so that the light sees the new shape.
      const dy = at.y - under, dz = at.z - front, near = 1 - (at.x / REACH[0]) ** 2 - (dy / REACH[1]) ** 2 - (dz / REACH[2]) ** 2;
      if (near > 0) {
        const g = near * near;
        fall.set(at.x / REACH[0] ** 2, dy / REACH[1] ** 2, dz / REACH[2] ** 2).multiplyScalar(-4 * near);
        moved.copy(at).add(joint).addScaledVector(DRAWN, g).applyMatrix4(back);
        position.setXYZ(i, moved.x, moved.y, moved.z);
        n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
        n.addScaledVector(fall, -DRAWN.dot(n) / (1 + DRAWN.dot(fall))).applyMatrix3(unturn).normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
      }
      const much = THREE.MathUtils.smoothstep(at.z, LINE.from, LINE.whole), below = under + LINE.rise * Math.max(0, front - at.z) - at.y;
      if (!much || below < -.08) continue;
      const w = [0, 1, 2, 3].map((k) => weight.getComponent(i, k)), j = [0, 1, 2, 3].map((k) => index.getComponent(i, k));
      let slot = j.findIndex((bone, k) => bone === head && w[k] > 0);
      const had = slot < 0 ? 0 : w[slot], goal = THREE.MathUtils.lerp(had, 1 - THREE.MathUtils.smoothstep(below, 0, long), much), rest = w.reduce((a, b) => a + b, 0) - had;
      // Where the head had all of it, nothing says who else holds the skin.
      if (Math.abs(goal - had) < .004 || rest < .004) continue;
      if (slot < 0) { slot = w.indexOf(Math.min(...w)); w[slot] = 0; j[slot] = head; }
      const others = w.reduce((a, b, k) => a + (k === slot ? 0 : b), 0);
      // In whole steps of the file's bytes, together exactly one: a sum a step short pulls the point towards the floor.
      const steps = w.map((v, k) => Math.round(STEPS * (k === slot ? goal : v / others * (1 - goal))));
      steps[steps.indexOf(Math.max(...steps))] += STEPS - steps.reduce((a, b) => a + b, 0);
      for (let k = 0; k < 4; k++) { weight.setComponent(i, k, steps[k] / STEPS); index.setComponent(i, k, j[k]); }
    }
    weight.needsUpdate = index.needsUpdate = position.needsUpdate = normal.needsUpdate = true;
  });
}
