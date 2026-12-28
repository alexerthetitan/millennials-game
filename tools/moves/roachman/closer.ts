// M-167: Marica's open jacket tears where a hand goes far across. The filmed brushing (6 s into `Brush` on: the left hand along the right forearm),
// done nearer to the body: both hands moved together, the left one a little towards the wrist, the elbows lower. Found by search: least tear of
// the jacket with the hand still on the forearm and both hands before the body. The hands keep their filmed turn and path.
import * as THREE from 'three'; import type { Fig } from './figure.ts';
const BY = [-.03, -.04, -.15], LEFT = [.03, -.12, .12], DOWN = { Left: 1.04, Right: .24 }, CALM: Record<string, number> = { Spine: .18, Chest: .18, UpperChest: .18, LeftShoulder: .26, RightShoulder: .26 };
/** Before the chest, metres: how far the left hand goes out freely, and the share of the rest that both hands come back. */
const NEAR = .19, BACK = .8;
export function closer(A: Fig) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), pos = (b: string): THREE.Vector3 => A.bones[b].getWorldPosition(V()), world = (b: string): THREE.Quaternion => A.bones[b].getWorldQuaternion(Q());
  const turn = (b: string, by: THREE.Quaternion) => { const up = A.bones[b].parent.getWorldQuaternion(Q()); A.bones[b].quaternion.copy(up.clone().invert().multiply(by).multiply(up).multiply(A.bones[b].quaternion)); A.root.updateMatrixWorld(true); };
  A.reset(); A.play('Back', 1.63); const calm = Object.fromEntries(Object.keys(CALM).map((b) => [b, A.bones[b].quaternion.clone()]));
  /** The pose that is played on the bones now, made nearer. */
  return () => {
    A.root.updateMatrixWorld(true); const chest = A.bones.UpperChest.matrixWorld.clone().invert(), turned = world('UpperChest').invert();
    // As the left hand goes out along the arm, both come back by most of it: the same stroke, but no far reach.
    const out = Math.max(0, pos('LeftHand').applyMatrix4(chest).z - NEAR) * BACK;
    const hands = (['Left', 'Right'] as const).map((s) => ({ s, at: pos(s + 'Hand').applyMatrix4(chest).add(new THREE.Vector3(...BY.map((v, i) => v + (s === 'Left' ? LEFT[i] : 0) - (i === 2 ? out : 0)) as [number, number, number])), q: turned.clone().multiply(world(s + 'Hand')) }));
    for (const b in CALM) A.bones[b].quaternion.slerp(calm[b], CALM[b]); A.root.updateMatrixWorld(true);
    for (const { s, at, q } of hands) {
      const [a, b, c] = ['UpperArm', 'LowerArm', 'Hand'].map((n) => s + n), to = at.clone().applyMatrix4(A.bones.UpperChest.matrixWorld), hand = world('UpperChest').multiply(q), S = pos(a), E = pos(b), H = pos(c), u = E.distanceTo(S), l = H.distanceTo(E), far = Math.min(to.distanceTo(S), (u + l) * .995);
      const bend = (d: number) => Math.acos(Math.max(-1, Math.min(1, (u * u + l * l - d * d) / (2 * u * l)))), axis = S.clone().sub(E).cross(H.clone().sub(E)).normalize();
      turn(b, Q().setFromAxisAngle(axis, bend(far) - bend(H.distanceTo(S)))); turn(a, Q().setFromUnitVectors(pos(c).sub(S).normalize(), to.sub(S).normalize()));
      // The elbow towards straight down, round the line from shoulder to hand.
      const line = pos(c).sub(S).normalize(), flat = (v: THREE.Vector3) => v.addScaledVector(line, -v.dot(line)).normalize(), is = flat(pos(b).sub(S)), low = flat(new THREE.Vector3(0, -1, 0)), full = Math.atan2(is.clone().cross(low).dot(line), is.dot(low));
      turn(a, Q().setFromAxisAngle(line, Math.sign(full) * Math.min(Math.abs(full), DOWN[s]))); turn(c, hand.multiply(world(c).invert()));
    }
  };
}
