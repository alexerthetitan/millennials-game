// M-076: a person of the opening scene. A Puppet (host/win/puppet.ts) that starts every picture in its rest pose, so what a turn, an
// arm or a grip did to a bone in the last one is gone, whether a clip moves that bone or not. Ported from the approved scene's
// own kit; the numbers in shots.ts are for these. World space, metres and degrees.
import * as THREE from 'three';
import type { RoomId } from '../../shared/level/apartment.ts';
import type { Mood, Viseme } from '../../shared/characters/face.ts';
import { HANDS } from '../../shared/characters/moves.ts';
import { CLOTH } from '../../shared/sebi/driver.ts';
import { V, type Puppet, type Side } from '../win/puppet.ts';
import grips from './grips.json' with { type: 'json' };

const RAD = Math.PI / 180;
const FINGER = /(Thumb|Index|Middle|Ring|Little)/;
export type Point = THREE.Vector3;
export type Grip = keyof typeof grips;
/** How a hand holds something: its fingers, and where the thing lies in it. */
export interface Hold { fingers: Readonly<Record<string, readonly number[]>>; objectInHand: readonly number[] }
/** A hand from a clip that has only that: `HandGrip`, `HandPress`…, and how much of it. */
export type Hand = readonly [clip: string, share: number];

/** X along `x` as far as `y` lets it, Y along `y`. */
function basis(y: Point, x: Point) {
  const up = y.clone().normalize(), side = x.clone().addScaledVector(up, -x.dot(up)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, side.clone().cross(up)));
}
const turned = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
const where = (o: THREE.Object3D) => o.getWorldPosition(V(0, 0, 0));

export class Body {
  private readonly rest = new Map<THREE.Object3D, { q: THREE.Quaternion; p: Point; world: THREE.Quaternion }>();
  private readonly clips: Map<string, THREE.AnimationClip>;
  private readonly tracks = new Map<THREE.KeyframeTrack, { bone: THREE.Object3D; what: 'quaternion' | 'position'; at: (t: number) => ArrayLike<number> }>();
  private readonly faces: THREE.Mesh[];
  readonly puppet: Puppet;
  private readonly settle: () => void;
  /** `puppet`: in its rest pose. `settle`: its clothes to a pose. */
  constructor(puppet: Puppet, clips: readonly THREE.AnimationClip[], settle: () => void) {
    this.puppet = puppet;
    this.settle = settle;
    this.clips = new Map(clips.map((clip) => [clip.name, clip]));
    puppet.root.position.set(0, 0, 0);
    puppet.root.rotation.set(0, 0, 0);
    puppet.root.updateMatrixWorld(true);
    puppet.root.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.rest.set(o, { q: o.quaternion.clone(), p: o.position.clone(), world: turned(o) });
    });
    this.faces = puppet.meshes.filter((mesh) => mesh.morphTargetDictionary);
  }
  get root() { return this.puppet.root; }
  bone(name: string) { return this.puppet.bone(name); }
  /** Where a bone is. */
  spot(name: string) { return where(this.bone(name)); }
  /** A point in their own space (x their left, z their front), and a direction. */
  at(x: number, y: number, z: number) { return this.puppet.at(x, y, z); }
  way(x: number, y: number, z: number) { return V(x, y, z).applyQuaternion(this.root.quaternion); }

  place(room: RoomId, x: number, z: number, degrees: number, y = 0) {
    this.root.visible = true;
    this.puppet.place(x, z, degrees * RAD, y, room);
  }

  /** Back to the rest pose (the win scene's clips start from there too). */
  relax() {
    for (const [bone, { q, p }] of this.rest) { bone.quaternion.copy(q); bone.position.copy(p); }
  }
  /** Clip `name` at `t`, some of a second one, and a hand on either side. */
  pose(name: string, t: number, { and, right, left }: { and?: { clip: string; t: number; share: number; /** These bones only. */ only?: RegExp }; right?: Hand; left?: Hand } = {}) {
    this.relax();
    this.put(name, t, 1);
    if (and && and.share > 0) this.put(and.clip, and.t, and.share, and.only);
    if (this.clips.has(HANDS)) this.put(HANDS, 0, 1, FINGER);
    if (right) this.put(right[0] + '_R', Infinity, right[1], /^Right(Thumb|Index|Middle|Ring|Little)/);
    if (left) this.put(left[0] + '_L', Infinity, left[1], /^Left(Thumb|Index|Middle|Ring|Little)/);
    this.root.updateMatrixWorld(true);
  }
  /** M-159: some of another clip over the pose as it is, on these bones only. */
  lean(name: string, t: number, share: number, only: RegExp) {
    if (share <= 0) return;
    this.put(name, t, share, only);
    this.root.updateMatrixWorld(true);
  }
  /** M-159: where a clip has the hips at `t`, against its start: to their left, ahead. */
  travel(name: string, t: number): [number, number] {
    const at = (when: number) => { this.relax(); this.put(name, when, 1); return this.bone('Hips').position.clone(); };
    const from = at(0), to = at(t);
    this.relax();
    return [to.x - from.x, to.z - from.z];
  }
  /** `t` Infinity: its last picture. */
  private put(name: string, t: number, share: number, only?: RegExp) {
    const clip = this.clips.get(name);
    if (!clip) throw new Error('opening scene: no clip ' + name);
    const time = t === Infinity ? clip.duration * .999 : THREE.MathUtils.euclideanModulo(t, clip.duration);
    for (const track of clip.tracks) {
      let it = this.tracks.get(track);
      if (!it) {
        const [bone, what] = track.name.split('.');
        const node = this.root.getObjectByName(bone);
        // No travel: only the hips have a height of their own.
        if (!node || !this.rest.has(node) || what !== 'quaternion' && !(what === 'position' && bone === 'Hips')) continue;
        // An interpolant of its own: the round's mixers read the same tracks.
        const curve = (track as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant();
        this.tracks.set(track, it = { bone: node, what, at: (at) => curve.evaluate(at) as ArrayLike<number> });
      }
      if (only && !only.test(it.bone.name)) continue;
      const v = it.at(time);
      if (it.what === 'position') it.bone.position.lerp(V(v[0], v[1], v[2]), share);
      else it.bone.quaternion.slerp(new THREE.Quaternion(v[0], v[1], v[2], v[3]), share);
    }
  }

  turn(bone: string, x: number, y = 0, z = 0) { this.puppet.turn(bone, x, y, z); }
  /** Where the face points. */
  ahead() {
    const head = this.bone('Head');
    return V(0, 0, 1).applyQuaternion(turned(head).multiply(this.rest.get(head)!.world.clone().invert()));
  }
  /** Neck and head toward a point, from where they are now. */
  look(to: Point, share = 1) {
    const inverse = this.root.quaternion.clone().invert();
    const f = this.ahead().applyQuaternion(inverse), l = to.clone().sub(this.spot('Head')).applyQuaternion(inverse);
    const yaw = THREE.MathUtils.clamp((Math.atan2(l.x, l.z) - Math.atan2(f.x, f.z)) / RAD, -60, 60);
    const pitch = THREE.MathUtils.clamp((Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)) - Math.atan2(l.y, Math.hypot(l.x, l.z))) / RAD, -30, 35);
    this.turn('Neck', pitch * .4 * share, yaw * .4 * share);
    this.turn('Head', pitch * .6 * share, yaw * .6 * share);
  }

  /** The hand to `target`, the elbow toward `pole`, folded on its own hinge. `fingers`, `palm`: which way they point. */
  arm(side: Side, target: Point, pole: Point, share = 1, fingers?: Point, palm?: Point) {
    if (share <= 0) return;
    const sign = side === 'Left' ? 1 : -1;
    const upper = this.bone(side + 'UpperArm'), lower = this.bone(side + 'LowerArm'), hand = this.bone(side + 'Hand');
    const all = [upper, lower, hand], before = all.map((bone) => bone.quaternion.clone());
    const shoulder = where(upper), l1 = shoulder.distanceTo(where(lower)), l2 = where(lower).distanceTo(where(hand));
    const way = target.clone().sub(shoulder), length = THREE.MathUtils.clamp(way.length(), .08, (l1 + l2) * .995);
    way.normalize();
    const cos = THREE.MathUtils.clamp((l1 * l1 + length * length - l2 * l2) / (2 * l1 * length), -1, 1);
    const out = pole.clone().sub(shoulder);
    out.addScaledVector(way, -out.dot(way)).normalize();
    const elbow = shoulder.clone().addScaledVector(way, l1 * cos).addScaledVector(out, l1 * Math.sqrt(1 - cos * cos));
    const down = elbow.clone().sub(shoulder).normalize(), on = shoulder.clone().addScaledVector(way, length).sub(elbow).normalize();
    const world = basis(down, on.clone().multiplyScalar(sign));
    upper.quaternion.copy(turned(upper.parent!).invert().multiply(world));
    upper.updateMatrixWorld(true);
    const straight = this.rest.get(lower)!.q;
    lower.quaternion.setFromUnitVectors(V(0, 1, 0).applyQuaternion(straight), on.applyQuaternion(world.invert())).multiply(straight);
    lower.updateMatrixWorld(true);
    hand.quaternion.copy(this.rest.get(hand)!.q);
    if (fingers && palm) {
      // At rest they stand in a T, palms down.
      const from = basis(V(sign, 0, 0), V(0, -1, 0)), to = basis(fingers, palm);
      hand.quaternion.copy(turned(lower).invert().multiply(to.multiply(from.invert())).multiply(this.rest.get(hand)!.world));
    }
    if (share < 1) all.forEach((bone, i) => bone.quaternion.copy(before[i].slerp(bone.quaternion, share)));
    upper.updateMatrixWorld(true);
  }

  /** The object leads: it is at `at` with its long side along `up` and its face (what looks away from the palm) toward `face`; the hand
   *  and the fingers are where they hold it so. `own`: how the object's own model lies in that. */
  carry(side: Side, grip: Grip | Hold, object: THREE.Object3D | undefined, at: Point, up: Point, face: Point, pole: Point, own?: THREE.Matrix4) {
    const { fingers, objectInHand }: Hold = typeof grip === 'string' ? grips[grip] : grip;
    const y = up.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize();
    const hand = new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z).setPosition(at).multiply(new THREE.Matrix4().fromArray(objectInHand as number[]).invert());
    const along = V(0, 0, 0).setFromMatrixColumn(hand, 0), palm = V(0, 0, 0).setFromMatrixColumn(hand, 1);
    this.arm(side, V(0, 0, 0).setFromMatrixPosition(hand), pole, 1, along, palm);
    for (const [bone, q] of Object.entries(fingers)) this.bone(bone).quaternion.fromArray(q as number[]);
    this.root.updateMatrixWorld(true);
    if (!object) return;
    // From the hand as it is now, not as it was asked for: an arm too short takes the object along.
    const held = this.palm(side).multiply(new THREE.Matrix4().fromArray(objectInHand as number[]));
    if (own) held.multiply(own);
    held.decompose(object.position, object.quaternion, V(0, 0, 0));
    object.visible = true;
  }
  /** The hand's own space: x along the fingers, y out of the palm. */
  palm(side: Side) {
    const hand = this.bone(side + 'Hand'), q = turned(hand).multiply(this.rest.get(hand)!.world.clone().invert());
    const x = V(side === 'Left' ? 1 : -1, 0, 0).applyQuaternion(q), y = V(0, -1, 0).applyQuaternion(q);
    return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(where(hand));
  }

  /** Cold: small fast shakes, the shoulders up. */
  shiver(t: number, k: number, seed: number) {
    if (k <= 0) return;
    const n = (f: number, p: number) => (Math.sin(t * f + p + seed) + .6 * Math.sin(t * f * 1.63 + p * 2.1 + seed)) * k * (.75 + .25 * Math.sin(t * 5 + seed));
    this.turn('Spine', 5 * k, n(47, 0) * .5, n(53, 1) * .7);
    this.turn('UpperChest', 5 * k, n(61, 2) * .6, n(58, 3) * .6);
    this.turn('LeftShoulder', 0, 0, 9 * k + n(56, 4));
    this.turn('RightShoulder', 0, 0, -9 * k - n(56, 5));
    this.turn('Neck', 4 * k, n(66, 6) * .5, 0);
    this.turn('Head', n(71, 7) * .5, n(63, 8) * .7, n(59, 9) * .5);
  }
  /** Both hands on the other upper arm. */
  hug() {
    const shoulder = this.spot('LeftUpperArm').y;
    const level = (x: number, y: number, z: number) => { const p = this.at(x, 0, z); p.y = y; return p; };
    const right = level(-.42, shoulder - .5, .22), left = level(.42, shoulder - .5, .22);
    this.arm('Right', level(.2, shoulder - .2, .2), right);
    this.arm('Left', level(-.2, shoulder - .2, .2), left);
    const sleeve = (side: Side, share: number) => this.spot(side + 'UpperArm').lerp(this.spot(side + 'LowerArm'), share);
    // Each hand moves the arm the other one lies on.
    for (let i = 0; i < 3; i++) {
      const r = sleeve('Left', .62).add(this.way(-.045, .01, .075)), l = sleeve('Right', .72).add(this.way(.055, -.035, .055));
      this.arm('Right', r, right, 1, this.way(.95, .12, -.3), this.way(-.3, -.05, -1));
      this.arm('Left', l, left, 1, this.way(-.95, .1, -.32), this.way(.3, -.05, -1));
    }
  }

  /** A face, shape by shape (Sebi has no other way); whatever is not named is at rest. */
  face(shapes: Readonly<Record<string, number>>) {
    for (const mesh of this.faces) for (const [name, i] of Object.entries(mesh.morphTargetDictionary!)) {
      if (!CLOTH.test(name)) mesh.morphTargetInfluences![i] = shapes[name] ?? 0;
    }
  }
  /** A player's face at `t` of the scene's clock (characters/face.ts), with some shapes over it. */
  feel(mood: Mood, t: number, { says = null, over = {} }: { says?: Viseme | null; over?: Readonly<Record<string, number>> } = {}) {
    const { face } = this.puppet;
    if (!face) return;
    face.setMood(mood);
    face.setViseme(says);
    face.at(t);
    for (const mesh of this.faces) for (const [name, level] of Object.entries(over)) {
      const i = mesh.morphTargetDictionary![name];
      if (i !== undefined) mesh.morphTargetInfluences![i] = Math.max(mesh.morphTargetInfluences![i], level);
    }
  }
  /** Once posed: the clothes. */
  done() { this.root.updateMatrixWorld(true); this.settle(); }
}
