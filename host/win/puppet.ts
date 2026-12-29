// M-037: a character posed by hand for the win scene: clips at a given time, then bone turns and two-bone IK on top.
// Every frame starts from the clips, so a pose depends on the clock only (a skip lands on the right one).
import * as THREE from 'three';
import type { Face } from '../../shared/characters/face.ts';
import type { Standing } from '../../shared/characters/light.ts';
import type { RoomId } from '../../shared/level/apartment.ts';

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const RAD = Math.PI / 180;
export type Side = 'Left' | 'Right';

export class Puppet {
  /** Feet at y = 0, facing +z. */
  readonly root = new THREE.Group();
  readonly meshes: THREE.Mesh[] = [];
  /** M-071: once posed, every frame, `t` the scene's clock: the clothes and the face to that pose. */
  settle?: (t: number) => void;
  /** M-076: the clothes alone. */
  clothes?: () => void;
  /** M-069: a player's face. */
  face?: Face;
  private readonly bones = new Map<string, THREE.Object3D>();
  private readonly clips: Map<string, THREE.AnimationClip>;
  private readonly playing = new Set<THREE.AnimationAction>();
  private readonly mixer: THREE.AnimationMixer;
  readonly light?: Standing;
  /** The clips it was given. */
  readonly own: readonly THREE.AnimationClip[];

  constructor(model: THREE.Object3D, clips: readonly THREE.AnimationClip[], mixer?: THREE.AnimationMixer) {
    this.root.add(model);
    this.own = clips;
    this.light = model.userData.light as Standing | undefined;
    this.mixer = mixer ?? new THREE.AnimationMixer(model);
    this.clips = new Map(clips.map((clip) => [clip.name, clip]));
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name, o);
      if ((o as THREE.Mesh).isMesh) this.meshes.push(o as THREE.Mesh);
    });
  }

  /** `room`: whose measured light they stand in. */
  place(x: number, z: number, yaw: number, y = 0, room: RoomId = 'living') {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, 0);
    // M-040: lit like the spot they stand on.
    this.light?.at(room, x, z, false, 0);
    this.root.updateMatrixWorld(true);
  }

  /** The pose of clip `name` at `t` seconds (looped), with `share` of a second clip mixed in. */
  clip(name: string, t: number, second?: { name: string; share: number; t: number }) {
    // Stopped first: that gives every bone its own pose back, so last frame's turns are gone.
    for (const action of this.playing) action.stop();
    this.playing.clear();
    const share = second?.share ?? 0;
    this.pose(name, 1 - share, t);
    if (second && share > 0) this.pose(second.name, share, second.t);
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
  }
  /** M-204: no clip on it any more: every bone as the clips found it. */
  still() {
    for (const action of this.playing) action.stop();
    this.playing.clear();
    this.root.updateMatrixWorld(true);
  }
  private pose(name: string, weight: number, t: number) {
    const clip = this.clips.get(name);
    if (!clip) throw new Error('win scene: no clip ' + name);
    const action = this.mixer.clipAction(clip);
    action.enabled = true;
    action.setEffectiveTimeScale(1).setEffectiveWeight(weight).play();
    action.time = THREE.MathUtils.euclideanModulo(t, clip.duration);
    this.playing.add(action);
  }

  /** A point in the character's own space (x its left, y up, z its front), in the world. */
  at(x: number, y: number, z: number) { return this.root.localToWorld(V(x, y, z)); }

  bone(name: string) {
    const bone = this.bones.get(name);
    if (!bone) throw new Error('win scene: no bone ' + name);
    return bone;
  }

  /** Turn a bone about the character's own axes, degrees: x nods forward, y turns to its left, z tilts. */
  turn(name: string, x: number, y = 0, z = 0) {
    const bone = this.bone(name);
    const parent = this.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(bone.parent!.getWorldQuaternion(new THREE.Quaternion()));
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(x * RAD, y * RAD, z * RAD, 'YXZ'));
    bone.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
    bone.updateMatrixWorld(true);
  }

  /** Neck and head toward a point in the world, as far as a neck goes. */
  look(target: THREE.Vector3, weight = 1) {
    const l = this.root.worldToLocal(target.clone());
    const yaw = THREE.MathUtils.clamp(Math.atan2(l.x, l.z) / RAD, -65, 65);
    const pitch = THREE.MathUtils.clamp(-Math.atan2(l.y - 1.62, Math.hypot(l.x, l.z)) / RAD, -25, 40);
    this.turn('Neck', pitch * .4 * weight, yaw * .4 * weight);
    this.turn('Head', pitch * .6 * weight, yaw * .6 * weight);
  }

  /** A hand to `target`, the elbow toward `pole` (both in the character's own space); `weight` blends from the clip. */
  reach(side: Side, target: readonly [number, number, number], pole: readonly [number, number, number], weight = 1) {
    if (weight <= 0) return;
    const upper = this.bone(side + 'UpperArm'), lower = this.bone(side + 'LowerArm'), hand = this.bone(side + 'Hand');
    const upper0 = upper.quaternion.clone(), lower0 = lower.quaternion.clone();
    const shoulder = where(upper), elbow = where(lower);
    const l1 = shoulder.distanceTo(elbow), l2 = elbow.distanceTo(where(hand));
    const direction = this.at(...target).sub(shoulder);
    const length = THREE.MathUtils.clamp(direction.length(), .05, (l1 + l2) * .995);
    direction.normalize();
    const cos = THREE.MathUtils.clamp((l1 * l1 + length * length - l2 * l2) / (2 * l1 * length), -1, 1);
    const out = this.at(...pole).sub(shoulder);
    out.addScaledVector(direction, -out.dot(direction)).normalize();
    swing(upper, lower, direction.clone().multiplyScalar(l1 * cos).addScaledVector(out, l1 * Math.sqrt(1 - cos * cos)));
    swing(lower, hand, shoulder.addScaledVector(direction, length).sub(where(lower)));
    if (weight >= 1) return;
    upper.quaternion.copy(upper0.slerp(upper.quaternion, weight));
    lower.quaternion.copy(lower0.slerp(lower.quaternion, weight));
    upper.updateMatrixWorld(true);
  }

  /** A hand exactly at `hand` (its bone's place and turn in the world), with its fingers; the elbow toward `pole`. */
  hold(side: Side, hand: THREE.Matrix4, fingers: Readonly<Record<string, readonly number[]>>, pole: readonly [number, number, number], weight = 1) {
    if (weight <= 0) return;
    const at = V(0, 0, 0), turn = new THREE.Quaternion();
    hand.decompose(at, turn, V(0, 0, 0));
    const { x, y, z } = this.root.worldToLocal(at);
    this.reach(side, [x, y, z], pole, weight);
    const bone = this.bone(side + 'Hand');
    turn.premultiply(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert());
    bone.quaternion.slerp(turn, weight);
    for (const [name, q] of Object.entries(fingers)) this.bone(name).quaternion.slerp(new THREE.Quaternion(q[0], q[1], q[2], q[3]), weight);
    bone.updateMatrixWorld(true);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.root.traverse((o) => { (o as THREE.SkinnedMesh).skeleton?.dispose(); });
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      const material = mesh.material as THREE.MeshStandardMaterial;
      for (const map of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap, material.emissiveMap]) map?.dispose();
      material.dispose();
    }
  }
}

const where = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
/** Swing `bone` so that its child lies in `direction` (world). */
function swing(bone: THREE.Object3D, child: THREE.Object3D, direction: THREE.Vector3) {
  const now = where(child).sub(where(bone)).normalize();
  const by = new THREE.Quaternion().setFromUnitVectors(now, direction.clone().normalize());
  const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.premultiply(parent.clone().invert().multiply(by).multiply(parent));
  bone.updateMatrixWorld(true);
}
