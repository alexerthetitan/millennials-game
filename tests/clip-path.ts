// Where a clip carries heads and hands, for shared/level/clearance.ts: the skeleton of the model (its nodes alone) under its own clips.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

type Node = { name: string; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[] };
const read = (file: string) => readFileSync(new URL('../' + file, import.meta.url));
/** The bones of a model, e.g. shared/sebi/phone/sebi.glb or shared/players/tv/rada.glb. */
export function skeleton(file: string) {
  const bytes = read(file), json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as { nodes: Node[]; scenes: { nodes: number[] }[] }, root = new THREE.Group();
  const grow = (n: number, into: THREE.Object3D) => {
    const it = json.nodes[n], o = new THREE.Object3D();
    o.name = it.name;
    if (it.translation) o.position.fromArray(it.translation);
    if (it.rotation) o.quaternion.fromArray(it.rotation as THREE.QuaternionTuple);
    if (it.scale) o.scale.fromArray(it.scale);
    into.add(o);
    for (const c of it.children ?? []) grow(c, o);
  };
  for (const n of json.scenes[0].nodes) grow(n, root);
  return root;
}
export async function clips(file: string) {
  const bytes = read(file);
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer, '')).animations;
}
/** The forehead, the middle of the head, and the hands. */
export const HEAD_AND_HANDS = [['Head', .12], ['Head', 0], ['LeftHand', 0], ['RightHand', 0]] as const;
/** Metres to the left and ahead of the clip's own origin, by its seconds. `points`: bones, and metres up and ahead of each. `shift`: where the
 *  scene puts this body from its middle (left, ahead). */
export function pathOf(root: THREE.Object3D, animations: THREE.AnimationClip[], name: string, from: number, to: number, points: readonly (readonly [string, number])[] = HEAD_AND_HANDS, shift: readonly [number, number] = [0, 0], step = .05) {
  const mixer = new THREE.AnimationMixer(root), v = new THREE.Vector3(), path: { t: number; left: number; ahead: number }[] = [];
  mixer.clipAction(animations.find((a) => a.name === name)!).play();
  for (let t = from; t <= to + .001; t += step) {
    mixer.setTime(t);
    root.updateMatrixWorld(true);
    for (const [bone, out] of points) { root.getObjectByName(bone)!.localToWorld(v.set(0, out, out)); path.push({ t, left: v.x + shift[0], ahead: v.z + shift[1] }); }
  }
  mixer.stopAllAction();
  return path;
}
/** Thinned out to a list short enough to write down: every place of the path is within `off` metres of one in it. */
export function thin(path: { left: number; ahead: number }[], off = .05): [number, number][] {
  const out: [number, number][] = [], near = (a: { left: number; ahead: number }, b: { left: number; ahead: number }) => Math.hypot(a.left - b.left, a.ahead - b.ahead) <= off;
  for (let left = path; left.length;) {
    let best = left[0], most = 0;
    for (const c of path) { const n = left.filter((p) => near(p, c)).length; if (n > most) { most = n; best = c; } }
    out.push([+best.left.toFixed(2), +best.ahead.toFixed(2)]);
    const from = best;
    left = left.filter((p) => !near(p, from));
  }
  return out;
}
