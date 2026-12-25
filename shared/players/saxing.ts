// M-126: whoever plays the saxophone (ACTS.sax) has it at their lips, in both hands. It follows chest, head and lips as it did when the
// clip was made (tools/sax/play.ts, which prints FIT); while the clip fades in or out it is in the right hand.
import * as THREE from 'three';
import type { Character } from '../constants.ts';
import { saxophone } from '../items/models.ts';
import type { PlayerRig } from './rig.ts';

type V3 = readonly [number, number, number];
type V4 = readonly [number, number, number, number];
/** `chest`, `head`: its turn in those bones; `lips`: the mouthpiece in the head's bone; `at`, `turn`: the whole thing in the right hand's. */
const chest: V4 = [-.1195, -.8265, -.0547, .5474];
const FIT: Record<Character, { chest: V4; head: V4; lips: V3; at: V3; turn: V4 }> = {
  klax: { chest, head: [-.1589, -.8283, .0055, .5373], lips: [.001, -.0109, .139], at: [.0602, .0886, -.1791], turn: [.4816, .0391, .4861, .7282] },
  alex: { chest, head: [-.1524, -.8283, -.0046, .5392], lips: [.0007, -.0133, .1488], at: [.0918, .1096, -.1579], turn: [.3721, .0151, .5593, .7406] },
  rada: { chest, head: [-.1589, -.8283, .0055, .5373], lips: [-.0011, .0029, .1705], at: [.1119, .0879, -.1437], turn: [.3119, -.0264, .5794, .7525] },
  marica: { chest, head: [-.1589, -.8283, .0055, .5373], lips: [.0003, -.0263, .1718], at: [.0787, .1328, -.1632], turn: [.4022, .0215, .6407, .6537] },
};
/** The mouthpiece's tip in the model, and how much of the head's turn it takes. */
const TIP = new THREE.Vector3(-.16417, .6547, .07309), HEAD = .15;
/** Seen from this much of the clip on: the hand is on its way up. On Rada it would be in the belly until later. */
const SHOWN: Record<Character, number> = { klax: .12, alex: .12, rada: .34, marica: .12 };

/** There is one in the flat, so one here. */
export function createSaxing() {
  const horn = new THREE.Group(), to = new THREE.Matrix4(), it = new THREE.Matrix4(), one = new THREE.Vector3();
  horn.name = 'saxophone';
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), s = new THREE.Quaternion(), tip = new THREE.Vector3();
  let holder: PlayerRig | undefined;
  const fill = () => { if (!horn.children.length) { const model = saxophone(); if (model) horn.add(model); } };
  function away() { horn.removeFromParent(); holder = undefined; }
  return {
    parts: [horn] as const,
    /** The model, once it is in (before the shaders are compiled). */
    fill,
    /** After a body has moved on. */
    follow(who: Character, rig: PlayerRig) {
      const weight = rig.saxing, shown = SHOWN[who];
      if (rig !== holder) {
        if (weight <= shown || holder && holder.saxing > weight) return;
        fill();
        holder = rig;
        rig.meshes[0].parent!.add(horn);
      }
      if (weight <= shown) { away(); return; }
      const { bones } = rig, fit = FIT[who], parent = horn.parent!;
      parent.updateWorldMatrix(true, false);
      to.copy(parent.matrixWorld).invert();
      const bone = (name: string, turn: THREE.Quaternion) => { bones[name].updateWorldMatrix(true, false); it.multiplyMatrices(to, bones[name].matrixWorld).decompose(p, turn, one); };
      bone('UpperChest', q); q.multiply(s.fromArray(fit.chest));
      bone('Head', r); r.multiply(s.fromArray(fit.head));
      q.slerp(r, HEAD).normalize();
      horn.position.fromArray(fit.lips).applyMatrix4(it).sub(tip.copy(TIP).applyQuaternion(q));
      horn.quaternion.copy(q);
      if (weight >= .999) return;
      bone('RightHand', r);
      const k = THREE.MathUtils.smoothstep(weight, .6, 1);
      p.fromArray(fit.at).applyMatrix4(it);
      r.multiply(s.fromArray(fit.turn));
      horn.position.lerpVectors(p, tip.copy(horn.position), k);
      horn.quaternion.slerpQuaternions(r, q, k);
    },
    /** Their body is out of the picture: somebody else may have it. */
    drop(rig?: PlayerRig) { if (rig && rig === holder) away(); },
    away,
    // (The model's shapes are shared with the flat's items.)
    dispose: away,
  };
}
