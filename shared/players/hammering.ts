// M-072: whoever has nailed something (ACTS.hammer) hammers for a moment (the clip Hammer), at a crate with a plank on it that is there
// only as long as the clip plays. The numbers belong to the clips: where each of them holds the hammer, and where it lands.
import * as THREE from 'three';
import type { Character } from '../constants.ts';
import { doors, DOOR_ROOMS } from '../level/apartment.ts';
import { freeAlong } from '../level/motion.ts';
import type { Intent } from '../protocol.ts';
import type { PlayerRig } from './rig.ts';

type V3 = readonly [number, number, number];
/** `axis`, `centre`, `face`: the hammer in the frame of the right hand's bone (along the handle, the middle of the grip, the way it strikes).
 *  `nail`, `plank`: in the model's own space (+z its front). */
export const HAMMER: Record<Character, { axis: V3; centre: V3; face: V3; nail: V3; top: number; plank: V3 }> = {
  klax: { axis: [-.769, .3866, .5091], centre: [.0012, .0711, -.0473], face: [.5803, .7562, .3023], nail: [-.0433, .8936, .5604], top: .814, plank: [.057, .799, .515] },
  alex: { axis: [-.8156, .3948, .4231], centre: [.0175, .0865, -.0386], face: [.577, .4987, .6468], nail: [-.0212, .9167, .6445], top: .837, plank: [.079, .822, .6] },
  rada: { axis: [-.721, .4979, .482], centre: [.0157, .0803, -.0376], face: [.6773, .6534, .3381], nail: [-.0518, .9638, .6231], top: .884, plank: [.048, .869, .578] },
  marica: { axis: [-.81, .3898, .4382], centre: [.0023, .0783, -.0429], face: [.5327, .8015, .2718], nail: [-.0309, .9252, .6631], top: .845, plank: [.069, .83, .618] },
};
const PLANK = { w: .7, h: .03, d: .27 };
/** Free floor in front of them for the crate; they are drawn back from the door for it, this far at most. */
const REACH = .6, BACK = .5;
/** The clip has faded this long after its end (ms). */
const GONE = 500;

/** Where they are drawn from where they stand: straight in front of the door (its `yaw`), a little back from it. */
export function atDoor(door: string, at: Intent, closed: string[]) {
  const it = doors.find((other) => other.id === door);
  if (!it) return undefined;
  // From the hall: which side of the door that is, as for the boards (props.ts).
  const plus = DOOR_ROOMS.get(door)![1] === 'hall', yaw = it.box.w > it.box.d ? plus ? 0 : Math.PI : plus ? Math.PI / 2 : -Math.PI / 2;
  const back = Math.max(0, Math.min(BACK, REACH - freeAlong(at, yaw, REACH, closed)));
  return { yaw, back: back && freeAlong(at, yaw + Math.PI, back, closed) };
}

/** That in the frame of somebody who looks to `at.yaw`, whichever way they look meanwhile. */
export function drawnFrom(place: { yaw: number; back: number }, at: Intent) {
  const turn = Math.atan2(Math.sin(place.yaw - at.yaw), Math.cos(place.yaw - at.yaw));
  return { turn, x: Math.sin(turn) * place.back, z: Math.cos(turn) * place.back };
}

/** M-115a: the same hammer in Sebi's right hand. */
export function heldHammer(root: THREE.Object3D) {
  const hand = root.getObjectByName('RightHand');
  if (!hand) return undefined;
  const hammer = new THREE.Group();
  hammer.name = 'hammer';
  const wood = new THREE.MeshStandardMaterial({ color: '#9a7d58', roughness: .8 }), steel = new THREE.MeshStandardMaterial({ color: '#5b6068', roughness: .35, metalness: .7 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number, z = 0) => { const it = new THREE.Mesh(geometry, material); it.position.set(0, y, z); it.userData.noCast = true; hammer.add(it); return it; };
  add(new THREE.CylinderGeometry(.0165, .019, .34, 12), wood, .1);
  add(new THREE.CylinderGeometry(.022, .022, .13, 12), steel, .26, .01).rotation.x = Math.PI / 2;
  const { axis, centre, face } = HAMMER.alex, y = new THREE.Vector3(...axis).normalize(), z = new THREE.Vector3(...face);
  z.addScaledVector(y, -z.dot(y)).normalize();
  hammer.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  hammer.position.set(...centre);
  hand.add(hammer);
  return hammer;
}

/** M-117: the hammer alone, in the player's own view; along y from the middle of the grip. */
export function hammerModel() {
  const model = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#9a7d58' }), steel = new THREE.MeshLambertMaterial({ color: '#7b818b' });
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => { const it = new THREE.Mesh(geometry, material); it.position.set(x, y, z); it.rotation.set(rx, ry, 0); model.add(it); };
  part(new THREE.CylinderGeometry(.0145, .0165, .3, 14), wood, 0, .085, 0);
  part(new THREE.CylinderGeometry(.015, .015, .07, 14), steel, 0, .22, .015, Math.PI / 2);
  part(new THREE.CylinderGeometry(.018, .018, .02, 14), steel, 0, .22, .05, Math.PI / 2);
  for (const side of [-1, 1]) part(new THREE.BoxGeometry(.009, .011, .06), steel, side * .009, .214, -.045, -.3, side * -.12);
  return { model, dispose() { for (const it of model.children) (it as THREE.Mesh).geometry.dispose(); wood.dispose(); steel.dispose(); } };
}

/** One set for the whole flat. */
export function createHammering() {
  const wood = new THREE.MeshStandardMaterial({ color: '#9a7d58', roughness: .8 }), dark = new THREE.MeshStandardMaterial({ color: '#5f4c36', roughness: .8 });
  const steel = new THREE.MeshStandardMaterial({ color: '#5b6068', roughness: .35, metalness: .7 });
  const geometries: THREE.BufferGeometry[] = [];
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const it = new THREE.Mesh(geometry, material);
    geometries.push(geometry);
    it.position.set(x, y, z);
    it.userData.noCast = true;
    parent.add(it);
    return it;
  };
  const hammer = new THREE.Group(), bench = new THREE.Group();
  hammer.name = 'hammer'; bench.name = 'bench';
  // Along y from the middle of the grip, striking to +z.
  mesh(new THREE.CylinderGeometry(.0145, .0165, .3, 14), wood, hammer, 0, .085);
  mesh(new THREE.CylinderGeometry(.015, .015, .07, 14), steel, hammer, 0, .22, .015).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(.018, .018, .02, 14), steel, hammer, 0, .22, .05).rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) { const claw = mesh(new THREE.BoxGeometry(.009, .011, .06), steel, hammer, side * .009, .214, -.045); claw.rotation.set(-.3, side * -.12, 0); }
  // A crate of slats as high as the plank wants it, one unit high here.
  const crate = new THREE.Group();
  mesh(new THREE.BoxGeometry(.56, 1, .2), dark, crate, 0, .5);
  for (const y of [.12, .37, .62, .87]) mesh(new THREE.BoxGeometry(.6, .19, .24), wood, crate, 0, y);
  const plank = mesh(new THREE.BoxGeometry(PLANK.w, PLANK.h, PLANK.d), wood, bench), nail = mesh(new THREE.CylinderGeometry(.003, .003, .03, 6), steel, bench);
  bench.add(crate);
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), basis = new THREE.Matrix4();
  /** M-117: the one found in the red room, in the hand of whoever found it. */
  const found = hammer.clone(true);
  let holder: PlayerRig | undefined, place: ReturnType<typeof atDoor>, over = 0;
  function grip(it: THREE.Object3D, who: Character) {
    const { axis, centre, face } = HAMMER[who];
    y.fromArray(axis).normalize();
    z.fromArray(face);
    z.addScaledVector(y, -z.dot(y)).normalize();
    it.quaternion.setFromRotationMatrix(basis.makeBasis(x.crossVectors(y, z), y, z));
    it.position.fromArray(centre);
  }
  function put(rig: PlayerRig, who: Character) {
    const hand = rig.root.getObjectByName('RightHand');
    if (!hand) return;
    const { nail: point, top, plank: middle } = HAMMER[who];
    grip(hammer, who);
    hand.add(hammer);
    // The model looks to +z in its file, to -z in the game.
    bench.rotation.y = Math.PI;
    plank.position.fromArray(middle);
    crate.position.set(middle[0], 0, middle[2]);
    crate.scale.y = top - PLANK.h;
    nail.position.set(point[0], top + .008, point[2]);
    rig.root.add(bench);
    holder = rig;
  }
  function away() {
    hammer.removeFromParent();
    bench.removeFromParent();
    holder?.root.position.set(0, 0, 0);
    if (holder) holder.root.rotation.y = 0;
    holder = undefined;
  }
  return {
    parts: [hammer, bench] as const,
    /** After a body has moved on. `door`: the one they nail at, if it is one. */
    follow(who: Character, rig: PlayerRig, at: Intent, nails: boolean, now: number, door: string | undefined, closed: string[]) {
      const weight = rig.hammering;
      if (rig !== holder) {
        if (!weight || !nails || holder && holder.hammering > weight) return;
        away();
        put(rig, who);
        place = door ? atDoor(door, at, closed) : undefined;
      }
      if (nails) over = now;
      // A body nobody looks at stands still in the middle of its clip: the crate does not wait for it.
      if (!weight || now - over > GONE) { away(); return; }
      const k = weight * weight * (3 - 2 * weight);
      const { turn, x, z } = place ? drawnFrom(place, at) : { turn: 0, x: 0, z: 0 };
      rig.root.position.set(x * k, 0, z * k);
      rig.root.rotation.y = turn * k;
      hammer.visible = bench.visible = weight > .5;
    },
    /** M-117: whose hand has the red room's hammer. */
    carry(who?: Character, rig?: PlayerRig) {
      const hand = who && rig?.root.getObjectByName('RightHand');
      if (!hand) { found.removeFromParent(); return; }
      if (found.parent !== hand) { grip(found, who); hand.add(found); }
    },
    away,
    dispose() {
      away();
      found.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const material of [wood, dark, steel]) material.dispose();
    },
  };
}
