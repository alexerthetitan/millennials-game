// M-115a: a body's hands put on something in the world, over whatever its clip does: the back a little straighter, the eyes on a point,
// and each arm bent at the elbow until the palm is there. After every pose of the frame and before the driver (clothes, forearms).
import * as THREE from 'three';
import type { Holds, Side } from './fingers.ts';

type V3 = readonly [number, number, number];
/** World space. `at`: the middle of the palm; `fingers`: the way they point from the knuckles; `palm`: the way it faces; `elbow`: the side it
 *  goes to (else as the clip has it). */
export interface Grasp { at: V3; fingers: V3; palm: V3; elbow?: V3 }
export interface Handwork {
  /** Nothing in his hand (Sebi's is his hammer's, else). */
  bare?: true;
  /** Degrees the back is taken up from the clip's own bend. */
  upright: number;
  /** M-140, 0 to 1: how much of what is too far for a neck is taken back (else all of it). */
  neck?: number;
  /** Where the face turns to, and how much of the way. */
  look?: { at: V3; share: number };
  /** `share` 0 to 1 (over 1: whole before the pose is). Without a `grasp`: the clip's own hand, moved by `shift` metres (as if the back had not been taken up); `own`: to the body's left, up and ahead of it, not the world's: a body turns later than it is told to. A `grasp` too: from where it stands, the way its hips are turned. */
  hands: Partial<Record<Side, { share: number; shift?: V3; own?: true; /** A `grasp` in the head's own frame, from its bone, as it is turned by then: x to its left, z ahead. */ head?: true; /** 0 to 1: how far the hand turns along with the forearm. */ loose?: number; grasp?: Grasp; /** 0 to 1: how far it has gone from the clip's own to the `grasp` (all the way, unless said). */ held?: number }>>;
  /** What the fingers do, where the clip does not know. */
  holds: Holds;
  /** M-140: what a mirror shows of them instead: they are put there for one pair of eyes, and a mirror looks from the side. Asked for as the mirror is drawn. */
  mirrored?: () => Handwork;
}
/** All it may turn: a body puts them back before the next frame. */
export const WORKED = ['Spine', 'Chest', 'UpperChest', 'Neck', 'Head', ...['Left', 'Right'].flatMap((side) => ['UpperArm', 'LowerArm', 'Hand'].map((part) => side + part))];
/** How far an arm may be stretched. */
const STRETCH = .985, PALM = .028;
/** Radians a wrist goes sideways: to the little finger, to the thumb. */
const WRIST = [-28, 17].map((degrees) => degrees * Math.PI / 180);

/** Radians a head goes from the chest, each way alone; and how much of that it uses. */
const NECK = { nod: .98, lean: .66, turn: 1.4 }, REACH = .85;
/** One over how much of the way to a grasp the elbow's own direction takes to give way. */
const EASE = 4;
/** Radians an upper arm turns about its own length. */
const ROLL = 104 * Math.PI / 180;
/** Radians the head is bent over the neck at most. */
const KINK = 32 * Math.PI / 180;

export function createArms(model: THREE.Object3D, bones: Record<string, THREE.Object3D>) {
  // The palm in the hand's own frame: the way the fingers go, the way it faces, and its middle.
  const sides = (['Left', 'Right'] as const).flatMap((side) => {
    const upper = bones[side + 'UpperArm'], lower = bones[side + 'LowerArm'], hand = bones[side + 'Hand'];
    const middle = bones[side + 'MiddleProximal'], index = bones[side + 'IndexProximal'], little = bones[side + 'LittleProximal'];
    if (!upper || !lower || !hand || !middle || !index || !little) return [];
    const fingers = middle.position.clone().normalize(), across = index.position.clone().sub(little.position);
    const palm = side === 'Left' ? fingers.clone().cross(across).normalize() : across.clone().cross(fingers).normalize();
    const own = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers, palm, fingers.clone().cross(palm))).invert();
    // (Made before any clip plays: the rest pose.)
    return [{ side, upper, lower, hand, own, palm, thumb: across.addScaledVector(fingers, -across.dot(fingers)).normalize(), reach: middle.position.length(), rest: [upper.quaternion.clone(), lower.quaternion.clone()] }];
  });
  const s = new THREE.Vector3(), e = new THREE.Vector3(), w = new THREE.Vector3(), to = new THREE.Vector3(), bent = new THREE.Vector3(), way = new THREE.Vector3(), pole = new THREE.Vector3();
  const f = new THREE.Vector3(), p = new THREE.Vector3(), side3 = new THREE.Vector3(), basis = new THREE.Matrix4();
  const q = new THREE.Quaternion(), up = new THREE.Quaternion(), mine = new THREE.Quaternion(), size = new THREE.Vector3(), clips = sides.map(() => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), arm: new THREE.Quaternion() }));
  /** `turn`, in the world, before the bone's own. */
  function twist(bone: THREE.Object3D, turn: THREE.Quaternion) {
    bone.parent!.getWorldQuaternion(up);
    bone.quaternion.premultiply(up.clone().invert().multiply(turn).multiply(up));
    bone.updateWorldMatrix(false, true);
  }
  const axis = new THREE.Vector3(), nape = [bones.Neck, bones.Head].map((bone) => bone && new THREE.Vector3(0, 1, 0).applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(bone.getWorldQuaternion(new THREE.Quaternion())).invert()));
  const restOf = (bone?: THREE.Object3D) => bone && model.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
  const hipsRest = restOf(bones.Hips), UP = new THREE.Vector3(0, 1, 0), front = new THREE.Vector3();
  /** Which way the hips are turned: while the feet step round, the model itself turns in jumps. */
  function heads(out: THREE.Quaternion) {
    if (!bones.Hips || !hipsRest) return model.getWorldQuaternion(out);
    const now = bones.Hips.getWorldQuaternion(new THREE.Quaternion());
    front.set(0, 0, 1).applyQuaternion(out.copy(hipsRest).invert()).applyQuaternion(now);
    // Bent far over, their front points at the floor and says nothing of where they face: then it is square to their left.
    const steep = front.y ** 4, left = new THREE.Vector3(1, 0, 0).applyQuaternion(out).applyQuaternion(now);
    front.x -= left.z * steep; front.z += left.x * steep;
    return out.setFromAxisAngle(UP, Math.atan2(front.x, front.z));
  }
  const chest = bones.UpperChest ?? bones.Chest, chestRest = restOf(chest), headRest = restOf(bones.Head);
  /** Turned, bent and leaning at once, a head gets less far than with one of them: beyond `REACH` it comes back toward the chest's front. */
  function reachable(weight: number) {
    const head = bones.Head;
    if (!head || !chestRest || !headRest) return;
    const front = chest.getWorldQuaternion(up).multiply(q.copy(chestRest).invert()), turned = front.clone().invert().multiply(head.getWorldQuaternion(q)).multiply(q.copy(headRest).invert());
    if (turned.w < 0) turned.set(-turned.x, -turned.y, -turned.z, -turned.w);
    e.set(0, 1, 0).applyQuaternion(turned);
    const far = Math.hypot(Math.atan2(e.z, e.y) / NECK.nod, Math.asin(Math.max(-1, Math.min(1, e.x))) / NECK.lean, 2 * Math.atan2(turned.y, turned.w) / NECK.turn);
    if (far <= REACH) return;
    turned.slerp(q.identity(), (1 - REACH / far) * weight);
    head.quaternion.copy(head.parent!.getWorldQuaternion(q).invert().multiply(front).multiply(turned).multiply(headRest));
    head.updateWorldMatrix(false, true);
  }
  /** What the head is bent over the neck beyond `KINK` the neck takes: the face stays as it looks. */
  function unkink(weight: number) {
    const { Neck: neck, Head: head } = bones;
    if (!neck || !head) return;
    e.copy(nape[0]!).applyQuaternion(neck.getWorldQuaternion(up)); w.copy(nape[1]!).applyQuaternion(head.getWorldQuaternion(q));
    const past = e.angleTo(w) - KINK;
    if (past <= 0) return;
    const face = q.clone();
    twist(neck, q.setFromAxisAngle(p.crossVectors(e, w).normalize(), past * weight));
    head.quaternion.copy(neck.getWorldQuaternion(up).invert().multiply(face));
    head.updateWorldMatrix(false, true);
  }
  return function work({ upright, look, hands, neck = 1 }: Handwork, weight: number) {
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
    reachable(weight * neck);
    unkink(weight * neck);
    sides.forEach(({ side, upper, lower, hand, own, palm, thumb, reach, rest }, i) => {
      const it = hands[side];
      if (!it || it.share < .001) return;
      const share = Math.min(1, it.share * weight), was = [upper, lower, hand].map((bone) => bone.quaternion.clone()), turn = clips[i].turn.clone();
      to.copy(clips[i].at);
      if (it.shift) { side3.set(...it.shift); if (it.own) side3.applyQuaternion(model.getWorldQuaternion(q)); to.add(side3); }
      const held = it.grasp ? it.held ?? 1 : 0;
      if (it.grasp && held > 0) {
        f.set(...it.grasp.fingers).normalize();
        p.set(...it.grasp.palm);
        const frame = it.head && bones.Head && headRest ? bones.Head.getWorldQuaternion(q).multiply(up.copy(headRest).invert()) : it.own ? heads(q) : undefined;
        if (frame) { f.applyQuaternion(frame); p.applyQuaternion(frame); mine.copy(frame); }
        p.addScaledVector(f, -p.dot(f)).normalize();
        turn.slerp(q.setFromRotationMatrix(basis.makeBasis(f, p, side3.crossVectors(f, p))).multiply(own), held);
        to.lerp((frame ? side3.set(...it.grasp.at).applyQuaternion(mine).add((it.head ? bones.Head : model).getWorldPosition(size)) : side3.set(...it.grasp.at)).addScaledVector(f, -reach * hand.getWorldScale(size).x).addScaledVector(p, -PALM), held);
      }
      upper.getWorldPosition(s); lower.getWorldPosition(e); hand.getWorldPosition(w);
      const a = s.distanceTo(e), b = e.distanceTo(w), d = Math.max(Math.abs(a - b) + .01, Math.min((a + b) * STRETCH, way.copy(to).sub(s).length()));
      way.normalize();
      const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
      // Where the clip's elbow is off its own line from shoulder to hand; an arm nearly straight says so by the way it would fold.
      pole.copy(e).sub(s).divideScalar(a);
      if (held) {
        const own = bent.copy(pole).addScaledVector(way, -pole.dot(way)).normalize();
        side3.copy(w).sub(s).normalize();
        pole.addScaledVector(f.set(side === 'Left' ? -1 : 1, 0, 0).applyQuaternion(upper.getWorldQuaternion(q)), .15);
        pole.addScaledVector(side3, -pole.dot(side3)).applyQuaternion(q.setFromUnitVectors(side3, way)).normalize().lerp(own, Math.max(0, 1 - held * EASE));
      }
      pole.addScaledVector(way, -pole.dot(way)).normalize();
      if (it.grasp?.elbow) {
        // Round the line from shoulder to hand, an even turn by way of below and behind: straight across, the elbow would whip round halfway.
        const under = f.set(side === 'Left' ? .3 : -.3, -1, -.5).applyQuaternion(model.getWorldQuaternion(q));
        under.addScaledVector(way, -under.dot(way)).normalize();
        side3.set(...it.grasp.elbow);
        if (it.own || it.head) side3.applyQuaternion(heads(q));
        side3.addScaledVector(way, -side3.dot(way)).normalize();
        const from = Math.atan2(bent.crossVectors(under, pole).dot(way), under.dot(pole)), goal = Math.atan2(bent.crossVectors(under, side3).dot(way), under.dot(side3));
        pole.copy(under).applyAxisAngle(way, from + (goal - from) * held);
      }
      // On the way to a grasp the arm loses the turns the clip gave it about its own length.
      if (held) { upper.quaternion.slerp(rest[0], held); lower.quaternion.slerp(rest[1], held); upper.updateWorldMatrix(false, true); lower.getWorldPosition(e); }
      bent.copy(s).addScaledVector(way, along).addScaledVector(pole, out);
      twist(upper, q.setFromUnitVectors(e.sub(s).normalize(), way.copy(bent).sub(s).normalize()));
      lower.getWorldPosition(e); hand.getWorldPosition(w);
      const end = to.sub(s);
      if (end.length() > d) end.setLength(d);
      end.add(s);
      const aim = () => { lower.getWorldPosition(e); hand.getWorldPosition(w); twist(lower, q.setFromUnitVectors(w.sub(e).normalize(), way.copy(end).sub(e).normalize())); };
      aim();
      // An elbow is a hinge: the upper arm rolls until the forearm, away from the pole, lies where it folds to (rest pose: the bone's own x, outward).
      if (held) {
        const bone = bent.sub(s).normalize(), folds = p.set(side === 'Left' ? 1 : -1, 0, 0).applyQuaternion(upper.getWorldQuaternion(up));
        const off = Math.atan2(-side3.crossVectors(folds, pole).dot(bone), folds.dot(bone) * pole.dot(bone) - folds.dot(pole));
        twist(upper, q.setFromAxisAngle(bone, off * Math.min(1, held * 1.04)));
        const turned = q.copy(upper.quaternion).multiply(up.copy(rest[0]).invert()), length = p.copy(lower.position).normalize().applyQuaternion(rest[0]);
        const roll = 2 * Math.atan2(turned.x * length.x + turned.y * length.y + turned.z * length.z, turned.w), over = Math.atan2(Math.sin(roll), Math.cos(roll)), past = over - Math.max(-ROLL, Math.min(ROLL, over));
        if (past) twist(upper, q.setFromAxisAngle(bone, -past));
        aim();
      }
      lower.getWorldQuaternion(up);
      if (it.loose) turn.slerp(q.copy(up).multiply(clips[i].arm.clone().invert()).multiply(clips[i].turn), it.loose);
      // Further than a wrist goes sideways the hand gives, in the plane of its palm.
      lower.getWorldPosition(e); hand.getWorldPosition(w);
      const aside = Math.asin(Math.max(-1, Math.min(1, -w.sub(e).normalize().applyQuaternion(q.copy(turn).invert()).dot(thumb)))), past = aside - Math.max(WRIST[0], Math.min(WRIST[1], aside));
      if (past) turn.multiply(q.setFromAxisAngle(palm, side === 'Left' ? -past : past));
      hand.quaternion.copy(up.invert().multiply(turn));
      [upper, lower, hand].forEach((bone, j) => { bone.quaternion.copy(was[j].slerp(bone.quaternion, share)); });
      upper.updateWorldMatrix(false, true);
    });
  };
}
