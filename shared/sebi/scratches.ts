// M-162: something happens to him at night and he is ashamed of it. While he is himself, thin, half healed scratches come out from under
// the cuff of his left sleeve. His model is as it was: they are a piece of the forearm's own skin drawn once more, a hair further out, in
// a picture made here.
import * as THREE from 'three';
import { atRest } from '../characters/waist.ts';

export const SCRATCHES = 'Sebi_Scratches';
/** Along the forearm, 0 the elbow, 1 the wrist (the cuff ends at .59): the picture. `off`: metres it stands off the skin. `round`: radians
 *  of the arm it goes. */
const ALONG = { picture: [.46, .84], off: .0006, round: 2.2 } as const;
const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** Once, in his rest pose, before he is dressed. */
export function createScratches(model: THREE.Object3D): THREE.SkinnedMesh | undefined {
  let skin: THREE.SkinnedMesh | undefined;
  model.updateMatrixWorld(true);
  model.traverse((o) => { const mesh = o as THREE.SkinnedMesh; if (mesh.isSkinnedMesh && (mesh.material as THREE.Material).name === 'M13_Hands_Tripo') skin = mesh; });
  if (!skin) return;
  const joint = (name: string) => skin!.skeleton.bones.find((bone) => bone.name === name)!.getWorldPosition(new THREE.Vector3());
  const elbow = joint('LeftLowerArm'), axis = joint('LeftHand').sub(elbow), long = axis.length();
  const scratches = scratched(skin, elbow, axis.normalize(), long);
  skin.parent!.add(scratches);
  return scratches;
}

/** From the rest pose in metres back into the mesh's own numbers. */
const home = ({ skeleton: { bones, boneInverses }, bindMatrix }: THREE.SkinnedMesh) =>
  new THREE.Matrix4().multiplyMatrices(bones[0].matrixWorld, boneInverses[0]).multiply(bindMatrix).invert();

/** The skin under the scratches once more. */
function scratched(skin: THREE.SkinnedMesh, elbow: THREE.Vector3, axis: THREE.Vector3, long: number) {
  const { geometry: was } = skin, place = atRest(skin), uv = new Float32Array(place.length / 3 * 2), v = new THREE.Vector3(), back = home(skin);
  // The side one sees when the arm hangs: between its back (up, in the rest pose) and the thumb (his front).
  const up = new THREE.Vector3(0, 1, 0), front = new THREE.Vector3(0, 0, 1), mid = up.addScaledVector(front, .8).projectOnPlane(axis).normalize(), side = axis.clone().cross(mid);
  const [from, to] = ALONG.picture, near: boolean[] = [];
  for (let i = 0; i < place.length / 3; i++) {
    v.fromArray(place, i * 3).sub(elbow);
    const t = v.dot(axis) / long;
    v.addScaledVector(axis, -t * long);
    const round = Math.atan2(v.dot(side), v.dot(mid));
    uv.set([(t - from) / (to - from), .5 + round / ALONG.round], i * 2);
    near.push(t > from - .2 && t < to + .12 && v.length() < .08 && Math.abs(round) < 2.2);
    v.normalize().multiplyScalar(ALONG.off).add(elbowed(place, i)).applyMatrix4(back).toArray(place, i * 3);
  }
  const index: number[] = [], all = was.index!;
  for (let i = 0; i < all.count; i += 3) { const corners = [all.getX(i), all.getX(i + 1), all.getX(i + 2)]; if (corners.every((c) => near[c])) index.push(...corners); }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  for (const name of ['normal', 'skinIndex', 'skinWeight']) geometry.setAttribute(name, was.getAttribute(name));
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const material = new THREE.MeshStandardMaterial({ name: SCRATCHES, map: picture(), roughness: .7, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = SCRATCHES;
  mesh.position.copy(skin.position); mesh.quaternion.copy(skin.quaternion); mesh.scale.copy(skin.scale);
  mesh.bind(skin.skeleton, skin.bindMatrix);
  return mesh;
}
const elbowed = (place: Float32Array, i: number) => new THREE.Vector3().fromArray(place, i * 3);

/** Three thin lines side by side, as nails leave them, and a short fourth: a thin brown crust with gaps, the skin around it still pink. */
const LINES = [{ y: .27, from: .02, to: .74, wide: .7, tilt: .16 }, { y: .44, from: .05, to: .92, wide: .95, tilt: .1 }, { y: .63, from: .02, to: .66, wide: .65, tilt: .03 }, { y: .72, from: .4, to: .62, wide: .5, tilt: .12 }];
function picture() {
  const W = 256, H = 160, data = new Uint8Array(W * H * 4), noise = (x: number, n: number) => Math.sin(x * 37.1 + n * 5.3) * .5 + Math.sin(x * 91.7 + n * 2.1) * .3 + Math.sin(x * 213.3 + n * 7.7) * .2;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const x = px / W, y = py / H;
    let crust = 0, pink = 0;
    LINES.forEach((line, n) => {
      const along = (x - line.from) / (line.to - line.from);
      if (along <= 0 || along >= 1) return;
      const thin = Math.min(1, along * 7, (1 - along) * 4), middle = line.y + line.tilt * (x - .4) + .035 * Math.sin(x * 4 + n) + .006 * noise(x, n), off = Math.abs(y - middle) * H;
      const wide = line.wide * thin * (1.5 + .5 * noise(x * .7, n + 3));
      crust = Math.max(crust, (1 - smooth((off - wide) / 1.3)) * smooth((noise(x * .55, n + 9) + .75) / .5) * thin);
      pink = Math.max(pink, (1 - smooth((off - wide) / 6)) * thin);
    });
    const scab = crust * .74, alpha = scab + (1 - scab) * pink * .3, dark = alpha ? scab / alpha : 0;
    data.set([178 + (98 - 178) * dark, 84 + (46 - 84) * dark, 72 + (34 - 72) * dark, alpha * 255], (py * W + px) * 4);
  }
  const map = new THREE.DataTexture(data, W, H);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
