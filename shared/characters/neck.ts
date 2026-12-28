// M-178: a player's neck between chest and head. The clips come from other bodies: where the face looks ahead over a bent back, some of them push
// the neck far forward and fold the head back on it, like a turtle. A neck shares the way instead: here it takes about half of what the head is
// turned from the chest, and strays from that by no more than a person's does. The face keeps looking where it looked.
import * as THREE from 'three';
import type { Character } from '../constants.ts';

/** Of the head's turn from the chest, the neck's part; radians it may lean away from that: as it likes, and at the very most; and how far the head may
 *  be bent over it. */
export const NAPE = { part: .45, free: 3 * Math.PI / 180, most: 8 * Math.PI / 180, fold: 44 * Math.PI / 180 } as const;
/** Radians it strays for `off` in the clip: the same up to `free`, then ever less more. */
export const strays = (off: number) => off <= NAPE.free ? off : NAPE.most - (NAPE.most - NAPE.free) * Math.exp((NAPE.free - off) / (NAPE.most - NAPE.free));

/** Alex's and Rada's necks are long beside Sebi's: metres the head sits lower, down along the neck (Klax and Marica stay as they were: Xer). What is fitted to a head's height
 *  from outside (a hand before the mouth, on the ear) comes down by as much; the eye they play with stays. */
export const LOWER: Record<Character, number> = { alex: .026, rada: .028, marica: 0, klax: 0 };
/** Once per model, in the rest pose, after the skin is right (throat.ts) and before anything remembers where the bones are. No clip moves the head's joint,
 *  only turns it, so it stays; the skin between the two joints draws together by its own weights. */
export function shortenNeck(model: THREE.Object3D, who: Character) {
  const head = model.getObjectByName('Head');
  if (!head || head.parent?.name !== 'Neck') return;
  head.position.setLength(head.position.length() - LOWER[who] / head.parent.getWorldScale(new THREE.Vector3()).x);
  head.updateWorldMatrix(false, true);
}

/** Made in the rest pose. Call it once a frame, when everything has turned the bones and before the clothes follow (the bones come from their clip
 *  again in the next one). Returns how far the neck leaned from its share, in radians. */
export function createNeck(model: THREE.Object3D): () => number {
  const { UpperChest: chest, Neck: neck, Head: head } = Object.fromEntries(['UpperChest', 'Neck', 'Head'].map((name) => [name, model.getObjectByName(name)]));
  if (!chest || !neck || !head) return () => 0;
  model.updateWorldMatrix(true, true);
  const own = model.getWorldQuaternion(new THREE.Quaternion()).invert();
  const [chest0, neck0, head0] = [chest, neck, head].map((bone) => bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(own).invert());
  const front = new THREE.Quaternion(), back = new THREE.Quaternion(), face = new THREE.Quaternion(), turn = new THREE.Quaternion(), share = new THREE.Quaternion();
  const is = new THREE.Vector3(), should = new THREE.Vector3(), up = new THREE.Vector3(), axis = new THREE.Vector3();
  return () => {
    // Both against the chest, in the body's own axes.
    chest.getWorldQuaternion(front).multiply(chest0);
    back.copy(front).invert();
    head.getWorldQuaternion(face);
    turn.copy(back).multiply(face).multiply(head0);
    if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
    up.set(0, 1, 0).applyQuaternion(turn);
    should.set(0, 1, 0).applyQuaternion(share.identity().slerp(turn, NAPE.part));
    neck.getWorldQuaternion(turn).premultiply(back);
    is.set(0, 1, 0).applyQuaternion(share.copy(turn).multiply(neck0));
    const off = is.angleTo(should), far = off > NAPE.free;
    if (far) {
      turn.premultiply(share.setFromAxisAngle(axis.crossVectors(is, should).normalize(), off - strays(off)));
      is.applyQuaternion(share);
    }
    // What the head is folded back or down on it beyond that, the neck takes too.
    const past = is.angleTo(up) - NAPE.fold;
    if (past > 0) turn.premultiply(share.setFromAxisAngle(axis.crossVectors(is, up).normalize(), past));
    if (!far && past <= 0) return off;
    turn.premultiply(front);
    neck.quaternion.copy(neck.parent!.getWorldQuaternion(share).invert().multiply(turn));
    neck.updateWorldMatrix(false, true);
    head.quaternion.copy(share.copy(turn).invert().multiply(face));
    head.updateWorldMatrix(false, true);
    return off;
  };
}
