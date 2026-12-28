// M-178: the skin under a player's chin. In the models it already leaves the head halfway along the underside of the jaw and goes with the neck: when
// the head is raised on a leaning neck, that skin stays behind and hangs from chin to collar as one bulge, a big double chin. On a person the
// underside of the jaw goes with the skull as far back as the hyoid bone, and only from that corner down does the throat stretch. So here the head
// keeps the skin to that corner, and gives it up over the front of the throat. The corner itself was blunt in the models too (122 to 129 degrees from
// the side, where Sebi has about 90 and a lean neck 105 to 120), so it is also drawn in, up and back, by about a centimetre. At rest nothing past REACH moves.
import * as THREE from 'three';
import type { Character } from '../constants.ts';

/** From the head's joint, metres: the corner between the underside of the jaw and the throat, forward and up; and over how much of the throat below it the head lets go.
 *  With the back level: from the corner down to the collar, and how far the middle of that is drawn in. */
export const THROAT: Record<Character, { z: number; y: number; long: number; collar: number; hollow: number }> = {
  alex: { z: .085, y: -.086, long: .06, collar: .062, hollow: .021 },
  marica: { z: .095, y: -.12, long: .05, collar: .048, hollow: .017 },
  klax: { z: .07, y: -.086, long: .055, collar: .068, hollow: .007 },
  rada: { z: .1, y: -.074, long: .06, collar: .062, hollow: .021 },
};
/** How far the corner is drawn in, metres, and how far round it the skin follows: sideways, up and down, front to back. The jaw's edge and the chin are outside. */
const DRAWN = new THREE.Vector3(0, .008, -.011), REACH = [.05, .045, .05] as const;
/** The corner's line rises so much towards the ear. Behind `from` (metres before the head's joint) the nape keeps its own; from `whole` on it is all new. */
const LINE = { rise: .55, from: -.01, whole: .05 } as const;
/** The back level and the face ahead (the race push, the ear walk): the head is bent back from the chest so far that the throat between corner and collar
 *  swells into a belly. This shape of the face's own mesh draws its middle in. Radians of that bend: none of it up to `from`, all of it at `whole`. */
export const HOLLOW = { name: 'throat_in', from: 40 * Math.PI / 180, whole: 66 * Math.PI / 180 } as const;
const INWARD = new THREE.Vector3(0, .3, -.95).normalize(), WIDE = .07;
/** How much of it a point has, from the head's joint: none at the corner and the collar, none at the sides and the nape. */
function hollow(who: Character, x: number, y: number, z: number) {
  const { y: under, collar } = THROAT[who], down = (under - y) / collar, side = 1 - (x / WIDE) ** 2;
  return down <= 0 || down >= 1 || side <= 0 ? 0 : (4 * down * (1 - down)) ** 1.25 * side * side * THREE.MathUtils.smoothstep(z, 0, .04);
}
/** Klax's and Marica's necks are nearly as wide as their heads (Sebi's: three quarters). So much of the width and of the depth goes, about the neck's own middle
 *  (`axis`: metres before the head's joint at its height, and how much further with each metre up). `ends`: Klax's skin stops just inside his collar, which
 *  a slim neck would show: from the collar's line (at the joint, and with each metre forward) it is drawn out downwards by so much. */
export const SLIM: Partial<Record<Character, { wide: number; deep: number; axis: readonly [number, number]; ends?: readonly [number, number, number] }>> = {
  marica: { wide: .25, deep: .18, axis: [.03, .12] },
  klax: { wide: .24, deep: .16, axis: [.01, .14], ends: [-.082, -.6, .035] },
};
/** How much of it a point has, from the head's joint: none on the jaw, the ears and the skull, all of it from a little under them down. */
function slim(who: Character, y: number, z: number) {
  const { z: front, y: under } = THROAT[who];
  return THREE.MathUtils.smoothstep(under + LINE.rise * Math.max(0, front - z) - y, -.012, .03);
}
const STEPS = 255;
const done = new WeakSet<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>();

/** Once per model, in the rest pose. A geometry two models share is changed once. What it returns goes after everything that turns the neck, once a frame. */
export function holdThroat(model: THREE.Object3D, who: Character): () => void {
  const { z: front, y: under, long, hollow: deep } = THROAT[who];
  model.updateWorldMatrix(true, true);
  const own = new THREE.Matrix4().copy(model.matrixWorld).invert(), at = new THREE.Vector3(), joint = new THREE.Vector3(), moved = new THREE.Vector3(), fall = new THREE.Vector3(), n = new THREE.Vector3(), draw = new THREE.Vector3();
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
    const shape = new Float32Array(position.count * 3), light = new Float32Array(position.count * 3), E = .0005;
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
      // The same for the hollow, as a shape: only what it changes.
      moved.fromBufferAttribute(position, i).applyMatrix4(out).sub(joint);
      const { x, y, z } = moved, part = hollow(who, x, y, z);
      if (part > 0) {
        draw.copy(INWARD).multiplyScalar(deep);
        fall.set(hollow(who, x + E, y, z) - hollow(who, x - E, y, z), hollow(who, x, y + E, z) - hollow(who, x, y - E, z), hollow(who, x, y, z + E) - hollow(who, x, y, z - E)).divideScalar(2 * E);
        moved.add(joint).addScaledVector(draw, part).applyMatrix4(back).sub(n.fromBufferAttribute(position, i)).toArray(shape, i * 3);
        n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
        n.addScaledVector(fall, -draw.dot(n) / (1 + draw.dot(fall))).applyMatrix3(unturn).normalize().sub(moved.fromBufferAttribute(normal, i)).toArray(light, i * 3);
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
    // Beside the face's 24, before anything is drawn.
    const { morphAttributes: shapes } = mesh.geometry, { morphTargetDictionary: names, morphTargetInfluences: influences } = mesh;
    if (!shapes.position || !names || !influences) return;
    shapes.position.push(new THREE.BufferAttribute(shape, 3));
    shapes.normal?.push(new THREE.BufferAttribute(light, 3));
    names[HOLLOW.name] = influences.push(0) - 1;
  });
  slimNeck(model, who);
  return follow(model);
}

/** The neck drawn in all round, skin and the hair on it alike. In the rest pose. */
function slimNeck(model: THREE.Object3D, who: Character) {
  const it = SLIM[who], head = model.getObjectByName('Head');
  if (!it || !head) return;
  const own = new THREE.Matrix4().copy(model.matrixWorld).invert(), joint = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld).applyMatrix4(own), p = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), E = .0005;
  const drawn = (v: THREE.Vector3) => {
    const part = slim(who, v.y, v.z), middle = it.axis[0] + it.axis[1] * v.y, [at, on, by] = it.ends ?? [0, 0, 0];
    return v.set(v.x * (1 - it.wide * part), v.y - by * THREE.MathUtils.smoothstep(at + on * v.z - v.y, 0, .035), middle + (v.z - middle) * (1 - it.deep * part));
  };
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !/_(Face|Hair)$/.test(mesh.name)) return;
    const { position, normal } = mesh.geometry.attributes, i0 = mesh.skeleton.bones.indexOf(head as THREE.Bone);
    if (i0 < 0 || slimmed.has(position)) return;
    slimmed.add(position);
    const out = new THREE.Matrix4().multiplyMatrices(own, mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(head.matrixWorld).multiply(mesh.skeleton.boneInverses[i0]).multiply(mesh.bindMatrix);
    const back = out.clone().invert(), turn = new THREE.Matrix3().getNormalMatrix(out), unturn = turn.clone().invert(), bend = new THREE.Matrix3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(out).sub(joint);
      if (!slim(who, p.y, p.z)) continue;
      // How the place itself is bent there: the normal turns with it.
      const [x, y, z] = [[E, 0, 0], [0, E, 0], [0, 0, E]].map(([dx, dy, dz]) => drawn(a.set(p.x + dx, p.y + dy, p.z + dz)).sub(drawn(b.set(p.x - dx, p.y - dy, p.z - dz))).divideScalar(2 * E).clone());
      bend.set(x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z).invert().transpose();
      n.fromBufferAttribute(normal, i).applyMatrix3(turn).applyMatrix3(bend).applyMatrix3(unturn).normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
      drawn(p).add(joint).applyMatrix4(back);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
  });
}
const slimmed = new WeakSet<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>();

function follow(model: THREE.Object3D) {
  const worn: [influences: number[], i: number][] = [], chest = model.getObjectByName('UpperChest'), head = model.getObjectByName('Head');
  model.traverse((o) => { const { morphTargetDictionary: names, morphTargetInfluences: influences } = o as THREE.Mesh, i = names?.[HOLLOW.name]; if (influences && i !== undefined) worn.push([influences, i]); });
  if (!chest || !head) return () => {};
  const q = new THREE.Quaternion(), up = new THREE.Vector3(), own = model.getWorldQuaternion(new THREE.Quaternion()).invert();
  const [chest0, head0] = [chest, head].map((bone) => bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(own).invert());
  return () => {
    // The head's up, seen from the chest: how far it is bent back.
    up.set(0, 1, 0).applyQuaternion(head.getWorldQuaternion(q).multiply(head0)).applyQuaternion(chest.getWorldQuaternion(q).multiply(chest0).invert());
    const bent = THREE.MathUtils.smoothstep(Math.atan2(-up.z, up.y), HOLLOW.from, HOLLOW.whole);
    for (const [influences, i] of worn) influences[i] = bent;
  };
}
