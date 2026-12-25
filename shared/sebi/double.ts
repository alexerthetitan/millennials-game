// M-033 B: a second Sebi for the jumpscares: the same model (its geometry, materials and maps, so nothing more to load and no shader
// of its own), standing still in poses of his own, wherever a scare puts him: in a mirror's picture only, at a camera's lens, before a
// player's eyes. It is never where the real one is said to be (server/scares.ts) and it touches nothing in the game.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { CLOTH, createDriver } from './driver.ts';
import { turnBone } from './talk.ts';

/** `stand`: arms down, the head low, the eyes on you. `stare`: the same, his face up to a camera on the wall. `face`: the neck stretched to you, the mouth open. `reach`: the right hand in
 *  front of him, flat. */
export type DoublePose = 'stand' | 'stare' | 'face' | 'reach';

/** How far the mouth opens at `mouth: 1`, in the word shape's own measure: further than any word. By the shape alone: on
 *  M-070's model the Jaw bone holds the chin only, not the lip, the teeth or the tongue. */
export const GAPE = 1.9;

export interface Double {
  readonly root: THREE.Group;
  pose(name: DoublePose, more?: { mouth?: number; turn?: number }): void;
  /** On his feet, facing `yaw` (forward is -sin, -cos). `size`: 1 is his own. `thin`: flat like paper, to fit behind a window. */
  stand(x: number, y: number, z: number, yaw: number, size?: number, thin?: number): void;
  /** Before a camera, looking into it: the face or the palm `far` metres away, `x` right and `y` up from the middle of the picture,
   *  turned by `roll`. Drawn small and close (it looks the same), so nothing of the flat is ever between. */
  before(camera: THREE.Camera, part: 'face' | 'hand', far: number, x?: number, y?: number, roll?: number, near?: number): void;
  dispose(): void;
}

/** `model`: the rig's root (feet at y = 0, facing -z). `standing`: its bones in the rest pose (the model itself moves already).
 *  `idle`: the clip whose first picture he stands in. */
export function createDouble(model: THREE.Group, standing: ReadonlyMap<string, THREE.Quaternion>, idle: THREE.AnimationClip | undefined, material?: THREE.Material): Double {
  const root = clone(model) as THREE.Group;
  root.name = 'sebi-double';
  root.scale.setScalar(1);
  root.removeFromParent();
  // M-115a: not with his hammer.
  root.getObjectByName('hammer')?.removeFromParent();
  const frame = root.children[0], bones: Record<string, THREE.Object3D> = {}, faces: THREE.Mesh[] = [], skeletons = new Set<THREE.Skeleton>();
  root.traverse((node) => {
    if ((node as THREE.Bone).isBone) bones[node.name] = node;
    const mesh = node as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    if (material) mesh.material = material;
    if (mesh.skeleton) skeletons.add(mesh.skeleton);
    if (mesh.morphTargetDictionary) faces.push(mesh);
  });
  // M-070: his clothes and forearms follow his poses too.
  for (const [name, q] of standing) bones[name]?.quaternion.copy(q);
  const settle = createDriver(frame);
  if (idle) {
    const mixer = new THREE.AnimationMixer(frame);
    mixer.clipAction(idle).play();
    mixer.update(.01);
    // Its picture is kept below; the mixer has done its work.
  }
  const rest = new Map(Object.values(bones).map((bone) => [bone, bone.quaternion.clone()] as const));
  const turn = (bone: string, x: number, y = 0, z = 0) => turnBone(frame, bones[bone], x, y, z);
  const at = new THREE.Vector3(), eye = new THREE.Vector3(), way = new THREE.Vector3(), look = new THREE.Quaternion(), spin = new THREE.Quaternion(), to = new THREE.Euler();
  return {
    root,
    pose(name, { mouth = 0, turn: aside = 0 } = {}) {
      for (const [bone, q] of rest) bone.quaternion.copy(q);
      root.updateMatrixWorld(true);
      // x: a negative turn swings an arm forward and lifts the chin.
      if (name === 'stand') { turn('Neck', 6); turn('Head', 4, aside); }
      if (name === 'stare') { turn('UpperChest', -8); turn('Neck', -16); turn('Head', -20, aside); }
      if (name === 'face') { turn('UpperChest', 10); turn('Neck', 8); turn('Head', -20, aside); }
      if (name === 'reach') { turn('RightUpperArm', -78, 0, 8); turn('RightLowerArm', -8); turn('RightHand', -70); }
      const weights: Record<string, number> = { horror_stare: 1, eyes_wide: name === 'face' ? .7 : .4, viseme_D: GAPE * mouth };
      for (const mesh of faces) for (const [key, i] of Object.entries(mesh.morphTargetDictionary!)) if (!CLOTH.test(key)) mesh.morphTargetInfluences![i] = weights[key] ?? 0;
      settle();
    },
    stand(x, y, z, yaw, size = 1, thin = 1) {
      root.scale.set(size, size, size * thin);
      root.position.set(x, y, z);
      root.rotation.set(0, yaw, 0, 'YXZ');
      root.updateMatrixWorld(true);
    },
    before(camera, part, far, x = 0, y = 0, roll = 0, near = .5) {
      camera.getWorldPosition(eye);
      camera.getWorldQuaternion(look);
      root.scale.setScalar(near);
      root.position.set(0, 0, 0);
      root.quaternion.copy(look).multiply(spin.setFromEuler(to.set(0, Math.PI, roll)));
      root.updateMatrixWorld(true);
      const bone = bones[part === 'face' ? 'Head' : 'RightHand'];
      if (!bone) return;
      bone.getWorldPosition(at);
      // The bone is at the top of the neck: the eyes are 9 cm above it, and the face 9 cm before it.
      if (part === 'face') at.add(way.set(0, .09 * near, -.09 * near).applyQuaternion(root.quaternion));
      root.position.copy(eye).add(way.set(x * near, y * near, -far * near).applyQuaternion(look)).sub(at);
      root.updateMatrixWorld(true);
    },
    dispose() { for (const skeleton of skeletons) skeleton.dispose(); root.removeFromParent(); },
  };
}
