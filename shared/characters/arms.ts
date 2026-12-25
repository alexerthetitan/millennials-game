// M-115a: a body's hands put on something in the world, over whatever its clip does: the back a little straighter, the eyes on a point,
// and each arm bent at the elbow until the palm is there. After every pose of the frame and before the driver (clothes, forearms).
import * as THREE from 'three';
import type { Holds, Side } from './fingers.ts';

type V3 = readonly [number, number, number];
/** World space. `at`: the middle of the palm; `fingers`: the way they point from the knuckles; `palm`: the way it faces; `elbow`: the side it
 *  goes to (else as the clip has it). */
export interface Grasp { at: V3; fingers: V3; palm: V3; elbow?: V3 }
export interface Handwork {
  /** Degrees the back is taken up from the clip's own bend. */
  upright: number;
  /** Where the face turns to, and how much of the way. */
  look?: { at: V3; share: number };
  /** `share` 0 to 1. Without a `grasp`: the clip's own hand, moved by `shift` metres (as if the back had not been taken up). */
  hands: Partial<Record<Side, { share: number; shift?: V3; /** 0 to 1: how far the hand turns along with the forearm. */ loose?: number; grasp?: Grasp }>>;
  /** What the fingers do, where the clip does not know. */
  holds: Holds;
}
/** All it may turn: a body puts them back before the next frame. */
export const WORKED = ['Spine', 'Chest', 'UpperChest', 'Neck', 'Head', ...['Left', 'Right'].flatMap((side) => ['UpperArm', 'LowerArm', 'Hand'].map((part) => side + part))];
/** How far an arm may be stretched. */
const STRETCH = .985, PALM = .028;

export function createArms(model: THREE.Object3D, bones: Record<string, THREE.Object3D>) {
  // The palm in the hand's own frame: the way the fingers go, the way it faces, and its middle.
  const sides = (['Left', 'Right'] as const).flatMap((side) => {
    const upper = bones[side + 'UpperArm'], lower = bones[side + 'LowerArm'], hand = bones[side + 'Hand'];
    const middle = bones[side + 'MiddleProximal'], index = bones[side + 'IndexProximal'], little = bones[side + 'LittleProximal'];
    if (!upper || !lower || !hand || !middle || !index || !little) return [];
    const fingers = middle.position.clone().normalize(), across = index.position.clone().sub(little.position);
    const palm = side === 'Left' ? fingers.clone().cross(across).normalize() : across.clone().cross(fingers).normalize();
    const own = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers, palm, fingers.clone().cross(palm))).invert();
    return [{ side, upper, lower, hand, own, reach: middle.position.length() }];
  });
  const s = new THREE.Vector3(), e = new THREE.Vector3(), w = new THREE.Vector3(), to = new THREE.Vector3(), bent = new THREE.Vector3(), way = new THREE.Vector3(), pole = new THREE.Vector3();
  const f = new THREE.Vector3(), p = new THREE.Vector3(), side3 = new THREE.Vector3(), basis = new THREE.Matrix4();
  const q = new THREE.Quaternion(), up = new THREE.Quaternion(), size = new THREE.Vector3(), clips = sides.map(() => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), arm: new THREE.Quaternion() }));
  /** `turn`, in the world, before the bone's own. */
  function twist(bone: THREE.Object3D, turn: THREE.Quaternion) {
    bone.parent!.getWorldQuaternion(up);
    bone.quaternion.premultiply(up.clone().invert().multiply(turn).multiply(up));
    bone.updateWorldMatrix(false, true);
  }
  const axis = new THREE.Vector3();
  return function work({ upright, look, hands }: Handwork, weight: number) {
    if (weight < .001) return;
    model.updateWorldMatrix(true, true);
    sides.forEach(({ lower, hand }, i) => { lower.getWorldQuaternion(clips[i].arm); hand.getWorldPosition(clips[i].at); hand.getWorldQuaternion(clips[i].turn); });
    model.getWorldQuaternion(up);
    axis.set(1, 0, 0).applyQuaternion(up);
    if (upright) for (const name of ['Spine', 'Chest', 'UpperChest']) if (bones[name]) twist(bones[name], q.setFromAxisAngle(axis, -upright / 3 * Math.PI / 180 * weight));
    if (look && bones.Head) {
      // The face looks along the head's rest front: the model's +z, turned as the head is turned.
      for (const [name, part] of [['Neck', .4], ['Head', 1]] as const) {
        const bone = bones[name];
        if (!bone) continue;
        bones.Head.getWorldPosition(s);
        way.set(...look.at).sub(s).normalize();
        bones.Head.localToWorld(e.set(0, 0, 1)).sub(s).normalize();
        const angle = e.angleTo(way);
        if (angle < .001) continue;
        twist(bone, q.setFromAxisAngle(p.crossVectors(e, way).normalize(), Math.min(.9, angle) * part * look.share * weight));
      }
    }
    sides.forEach(({ side, upper, lower, hand, own, reach }, i) => {
      const it = hands[side];
      if (!it || it.share < .001) return;
      const share = it.share * weight, was = [upper, lower, hand].map((bone) => bone.quaternion.clone()), turn = clips[i].turn.clone();
      to.copy(clips[i].at);
      if (it.shift) to.add(side3.set(...it.shift));
      if (it.grasp) {
        f.set(...it.grasp.fingers).normalize();
        p.set(...it.grasp.palm);
        p.addScaledVector(f, -p.dot(f)).normalize();
        turn.setFromRotationMatrix(basis.makeBasis(f, p, side3.crossVectors(f, p))).multiply(own);
        to.set(...it.grasp.at).addScaledVector(f, -reach * hand.getWorldScale(size).x).addScaledVector(p, -PALM);
      }
      upper.getWorldPosition(s); lower.getWorldPosition(e); hand.getWorldPosition(w);
      const a = s.distanceTo(e), b = e.distanceTo(w), d = Math.max(Math.abs(a - b) + .01, Math.min((a + b) * STRETCH, way.copy(to).sub(s).length()));
      way.normalize();
      const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
      if (it.grasp?.elbow) pole.set(...it.grasp.elbow); else pole.copy(e).sub(s);
      pole.addScaledVector(way, -pole.dot(way)).normalize();
      bent.copy(s).addScaledVector(way, along).addScaledVector(pole, out);
      twist(upper, q.setFromUnitVectors(e.sub(s).normalize(), way.copy(bent).sub(s).normalize()));
      lower.getWorldPosition(e); hand.getWorldPosition(w);
      const end = to.sub(s);
      if (end.length() > d) end.setLength(d);
      end.add(s);
      twist(lower, q.setFromUnitVectors(w.sub(e).normalize(), way.copy(end).sub(e).normalize()));
      lower.getWorldQuaternion(up);
      if (it.loose) turn.slerp(q.copy(up).multiply(clips[i].arm.clone().invert()).multiply(clips[i].turn), it.loose);
      hand.quaternion.copy(up.invert().multiply(turn));
      [upper, lower, hand].forEach((bone, j) => { bone.quaternion.copy(was[j].slerp(bone.quaternion, share)); });
      upper.updateWorldMatrix(false, true);
    });
  };
}
