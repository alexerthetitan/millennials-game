// M-197: the pose of somebody in a real film on one of our bodies (takes.json, by tools/finale/motion.py).
import * as THREE from 'three';
import type { Body } from '../../host/opening/body.ts';
import takes from './takes.json' with { type: 'json' };
export type Take = Record<string, number[][]>;
export type Takes = Record<string, Take>;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const rests = new WeakMap<Body, Map<string, THREE.Quaternion>>();
/** Every bone's turn at rest, in the body's own space. */
function restOf(b: Body) {
  let it = rests.get(b); if (it) return it;
  const now = new Map<THREE.Object3D, THREE.Quaternion>(), back = b.root.quaternion.clone().invert(); it = new Map();
  b.root.traverse((o) => { if ((o as THREE.Bone).isBone) now.set(o, o.quaternion.clone()); });
  b.relax(); b.root.updateMatrixWorld(true);
  for (const o of now.keys()) it.set(o.name, back.clone().multiply(o.getWorldQuaternion(Q())));
  for (const [o, q] of now) o.quaternion.copy(q);
  rests.set(b, it); return it;
}
/** The turn that stands `up` up and has the left side toward `left`. */
function stands(up: THREE.Vector3, left: THREE.Vector3) { const y = up.clone().normalize(), x = left.clone().addScaledVector(y, -left.dot(y)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); }
export function at(take: Take, name: string, t: number) {
  const all = take[name], n = THREE.MathUtils.clamp(t * 30, 0, all.length - 1.001), i = Math.floor(n), k = n - i;
  return V(0, 0, 0).fromArray(all[i]).lerp(V(0, 0, 0).fromArray(all[Math.min(all.length - 1, i + 1)]), k).normalize();
}
export interface How { /** How much of it, over the pose as it is. */ share?: number; legs?: number; arms?: number; head?: number; /** Of its bend forward and back. */ deep?: number; /** Degrees the whole person leans back. */ back?: number }
export function wear(b: Body, take: Take, t: number, { share = 1, legs = 1, arms = 1, head = 1, deep = 1, back = 0 }: How = {}) {
  const rest = restOf(b), own = b.root.quaternion, tilt = Q().setFromAxisAngle(V(1, 0, 0), -back * Math.PI / 180);
  const turn = (name: string, to: THREE.Quaternion, k: number) => {
    if (k <= 0) return; const bone = b.bone(name), q = bone.parent!.getWorldQuaternion(Q()).invert().multiply(own.clone().multiply(tilt).multiply(to).multiply(rest.get(name)!));
    bone.quaternion.slerp(q, k); bone.updateMatrixWorld(true);
  };
  const flat = (v: THREE.Vector3) => { v.z *= deep; return v.normalize(); }, torso = flat(at(take, 'torso', t)), up = V(0, 1, 0);
  const hips = stands(up.clone().lerp(torso, .55), at(take, 'hips', t)), chest = stands(torso.clone().multiplyScalar(1.45).addScaledVector(up, -.45), at(take, 'chest', t));
  turn('Hips', hips, share); turn('Spine', hips.clone().slerp(chest, .35), share); turn('Chest', hips.clone().slerp(chest, .7), share); turn('UpperChest', chest, share);
  // (The nose lies lower than the ears: a face that looks straight ahead points a little down by them.)
  const left = at(take, 'ears', t), front = at(take, 'nose', t), face = stands(front.clone().cross(left), left).multiply(Q().setFromAxisAngle(V(1, 0, 0), -.3));
  turn('Neck', chest.clone().slerp(face, .5), share * head); turn('Head', face, share * head);
  if (take.kL) for (const [side, k] of [['Left', 'L'], ['Right', 'R']] as const) {
    const side_ = V(1, 0, 0).applyQuaternion(hips), thigh = stands(at(take, 'k' + k, t).negate(), side_), shin = stands(at(take, 'f' + k, t).negate(), side_), ahead = V(0, 0, 1).applyQuaternion(shin); ahead.y = 0;
    turn(side + 'UpperLeg', thigh, share * legs); turn(side + 'LowerLeg', shin, share * legs); turn(side + 'Foot', Q().setFromAxisAngle(up, Math.atan2(ahead.x, ahead.z)), share * legs);
  }
  if (arms > 0) for (const [side, k] of [['Left', 'L'], ['Right', 'R']] as const) {
    const s = b.spot(side + 'UpperArm'), l1 = s.distanceTo(b.spot(side + 'LowerArm')), l2 = b.spot(side + 'LowerArm').distanceTo(b.spot(side + 'Hand')), way = (n: string) => at(take, n + k, t).applyQuaternion(tilt).applyQuaternion(own);
    const e = way('e'); b.arm(side, s.clone().addScaledVector(e, l1).addScaledVector(way('w'), l2), s.clone().add(e), share * arms);
  }
  b.root.updateMatrixWorld(true);
}
/** Down or up until the lower foot is on the floor (as far off it as at rest). */
export function stand(b: Body) {
  const low = Math.min(b.spot('LeftToes').y, b.spot('RightToes').y, b.spot('LeftFoot').y - .06, b.spot('RightFoot').y - .06); b.root.position.y -= low - .025; b.root.updateMatrixWorld(true);
}

/** M-197: his hand through the door, and his arm round a neck (hands.py), `t` seconds into each; at its end it stays. */
const now = (list: number[][], t: number) => { const n = THREE.MathUtils.clamp(t * 30, 0, list.length - 1.001), i = Math.floor(n); return list[i].map((v, c) => v + (list[i + 1][c] - v) * (n - i)); };
export const HAND = (t: number) => { const [side, up, turn, open] = now((takes as unknown as Takes).Hand.at, t); return { side, up, turn, open }; };
export const ROUND = (t: number) => { const [past, over] = now((takes as unknown as Takes).Round.at, t); return { past, over }; };
/** Take `name` on them at second `t`. */
export const filmed = (b: Body, name: string, t: number, how?: How) => wear(b, (takes as unknown as Takes)[name], t, how);
