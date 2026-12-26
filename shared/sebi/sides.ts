// M-140: a second pose of Sebi's arms, for the mirrors. On the phone of the one he has by the ear his arm is stretched back under their eye
// (players/earhold.ts); a mirror shows that from the side, where his hand is on no ear. So the mirror's drawing borrows the pose the
// other screens have. Only while there is one: else it costs nothing.
import * as THREE from 'three';
import { WORKED } from '../characters/arms.ts';
import { CLOTH, createDriver } from './driver.ts';

/** `on`: false, and the mirrors show him as he is. */
export const SIDES = { on: true };

type Moving = THREE.Skeleton & { previousBoneMatrices?: Float32Array | null; previousBoneTexture?: THREE.DataTexture | null };
interface Pose { q: THREE.Quaternion[]; p: THREE.Vector3[]; cloth: number[] }

/** While he is in the rest pose (driver.ts). */
export function createSides(model: THREE.Object3D) {
  const bones: THREE.Object3D[] = [], cloth: [number[], number][] = [], skeletons = new Set<THREE.Skeleton>(), settle = createDriver(model);
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone && (WORKED.includes(o.name) || /Twist2?$/.test(o.name))) bones.push(o);
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) skeletons.add(mesh.skeleton);
    for (const [name, i] of Object.entries(mesh.morphTargetDictionary ?? {})) if (CLOTH.test(name)) cloth.push([mesh.morphTargetInfluences!, i]);
  });
  const empty = (): Pose => ({ q: bones.map(() => new THREE.Quaternion()), p: bones.map(() => new THREE.Vector3()), cloth: cloth.map(() => 0) });
  const own = empty(), clip = empty();
  let work: (() => void) | undefined, showing = false;
  const keep = (to: Pose) => { bones.forEach((bone, i) => { to.q[i].copy(bone.quaternion); to.p[i].copy(bone.position); }); cloth.forEach(([all, i], k) => { to.cloth[k] = all[i]; }); };
  const put = (from: Pose) => { bones.forEach((bone, i) => { bone.quaternion.copy(from.q[i]); bone.position.copy(from.p[i]); }); cloth.forEach(([all, i], k) => { all[i] = from.cloth[k]; }); };
  const draw = () => { model.updateMatrixWorld(true); for (const skeleton of skeletons) skeleton.update(); };
  return {
    /** Before his own arms are put anywhere: `arms` puts them as a mirror has them, once one is drawn (everybody stands where they are drawn by then). */
    pose(arms?: () => void) {
      work = SIDES.on ? arms : undefined;
      if (work) keep(clip);
    },
    /** For one drawing. The bones go to the graphics card again before and after: the picture around it is half drawn. */
    show(): (() => void) | undefined {
      if (!work || showing) return undefined;
      showing = true;
      // The laptop's picture asks where every bone was a frame ago (three's Skinning.js keeps it at the first drawing of a frame): not in the mirror's pose.
      const was = [...skeletons].map((skeleton) => [skeleton as Moving, skeleton.boneMatrices!.slice()] as const);
      keep(own);
      put(clip);
      work();
      settle();
      draw();
      return () => {
        put(own);
        draw();
        for (const [skeleton, matrices] of was) {
          skeleton.previousBoneMatrices?.set(matrices);
          if (skeleton.previousBoneTexture) skeleton.previousBoneTexture.needsUpdate = true;
        }
        showing = false;
      };
    },
  };
}
