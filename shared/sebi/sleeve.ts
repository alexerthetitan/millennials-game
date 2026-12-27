// M-162: something happens to him at night and he is ashamed of it. In acts 1 and 2 thin, half healed scratches come out from under the cuff
// of his left sleeve; after PARTING.line he pulls the sleeve down over them, and there it stays. His model is as it was: the scratches are a
// piece of the forearm's own skin drawn once more, a hair further out, in a picture made here; the sleeve is the shirt's own cloth slid
// along the arm.
import * as THREE from 'three';
import { atRest } from '../characters/waist.ts';
import type { SlapClip } from '../players/slaps.ts';

export const SCRATCHES = 'Sebi_Scratches';
/** Along the forearm, 0 the elbow, 1 the wrist (the cuff ends at .59): the scratches' picture; the cloth that slides, from none of it to
 *  all of it; how far (of the forearm). `off`: metres the scratches stand off the skin. `round`: radians of the arm the picture goes. */
const ALONG = { picture: [.46, .84], slides: [.08, .46], by: .24, off: .0006, round: 2.2 } as const;
/** His pull: seconds of the clip it takes in (tools/moves/sleeve.mjs), how fast it is played, the fades, and when the cloth goes along. */
export const PULL = { rate: .35, long: .4667, in: .35, out: .45, cloth: [.35, .44] } as const;
/** Seconds from the hand's first move until his arms hang again. */
export const PULL_SECONDS = PULL.long / PULL.rate + PULL.out;

/** `t` seconds into it: the clip's second, how much of it, and how far the sleeve is down. */
export function pulling(t: number) {
  const at = Math.min(PULL.long, Math.max(0, t * PULL.rate)), over = PULL.long / PULL.rate;
  return { at, weight: smooth(t / PULL.in) * (1 - smooth((t - over) / PULL.out)), down: smooth((at - PULL.cloth[0]) / (PULL.cloth[1] - PULL.cloth[0])) };
}
const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

const file = new URL('./sleeve.json', import.meta.url).href;
let asked: Promise<SlapClip> | undefined;
/** The clip, read once a page; without it only the cloth moves. */
export const pullClip = () => asked ??= fetch(file).then((r) => r.json() as Promise<{ fps: number; q: Record<string, number[][]> }>)
  .then(({ fps, q }) => Object.entries(q).map(([bone, turns]) => {
    const turn = new THREE.QuaternionLinearInterpolant(Float32Array.from(turns, (_, i) => i / fps), Float32Array.from(turns.flat()), 4);
    return { bone, what: 'quaternion' as const, at: (t: number) => turn.evaluate(t) as ArrayLike<number> };
  })).catch((): SlapClip => { asked = undefined; return []; });

/** Once, in his rest pose, before he is dressed. `down`: how far the sleeve is, 0 to 1. `bare`: his own look, not the possessed one. */
export function createSleeve(model: THREE.Object3D): (down: number, bare: boolean) => void {
  let shirt: THREE.SkinnedMesh | undefined, skin: THREE.SkinnedMesh | undefined;
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    if (/^Sebi_Shirt/.test(mesh.name)) shirt = mesh;
    if ((mesh.material as THREE.Material).name === 'M13_Hands_Tripo') skin = mesh;
  });
  if (!shirt || !skin) return () => {};
  const joint = (name: string) => shirt!.skeleton.bones.find((bone) => bone.name === name)!.getWorldPosition(new THREE.Vector3());
  const elbow = joint('LeftLowerArm'), axis = joint('LeftHand').sub(elbow), long = axis.length();
  axis.normalize();
  const scratches = scratched(skin, elbow, axis, long);
  skin.parent!.add(scratches);

  // The cloth of the left sleeve: where it is, and where it goes.
  const place = atRest(shirt), back = home(shirt), v = new THREE.Vector3(), moves: { i: number; x: number; y: number; z: number; share: number }[] = [];
  const way = axis.clone().multiplyScalar(ALONG.by * long).transformDirection(back).multiplyScalar(ALONG.by * long * back.getMaxScaleOnAxis());
  for (let i = 0; i < place.length; i += 3) {
    v.fromArray(place, i).sub(elbow);
    const t = v.dot(axis) / long, near = v.addScaledVector(axis, -t * long).length() < .12;
    v.fromArray(place, i).applyMatrix4(back).toArray(place, i);
    const share = near ? smooth((t - ALONG.slides[0]) / (ALONG.slides[1] - ALONG.slides[0])) : 0;
    if (share) moves.push({ i, x: v.x, y: v.y, z: v.z, share });
  }
  const cloth = new THREE.BufferAttribute(place, 3), geometry = shirt.geometry.clone();
  geometry.setAttribute('position', cloth);
  shirt.geometry = geometry;
  let was = 0;
  return (down, bare) => {
    scratches.visible = bare && down < 1;
    if (down === was) return;
    was = down;
    for (const { i, x, y, z, share } of moves) { place[i] = x + way.x * share * down; place[i + 1] = y + way.y * share * down; place[i + 2] = z + way.z * share * down; }
    cloth.needsUpdate = true;
  };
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

/** Three thin lines side by side, as nails leave them, and a short fourth: a dark crust with gaps, the skin around it still pink. */
const LINES = [{ y: .3, from: .02, to: .8, wide: 1 }, { y: .45, from: .05, to: .95, wide: 1.25 }, { y: .6, from: .02, to: .74, wide: .9 }, { y: .71, from: .34, to: .6, wide: .7 }];
function picture() {
  const W = 256, H = 160, data = new Uint8Array(W * H * 4), noise = (x: number, n: number) => Math.sin(x * 37.1 + n * 5.3) * .5 + Math.sin(x * 91.7 + n * 2.1) * .3 + Math.sin(x * 213.3 + n * 7.7) * .2;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const x = px / W, y = py / H;
    let crust = 0, pink = 0;
    LINES.forEach((line, n) => {
      const along = (x - line.from) / (line.to - line.from);
      if (along <= 0 || along >= 1) return;
      const thin = Math.min(1, along * 7, (1 - along) * 4), middle = line.y + .1 * (x - .4) + .035 * Math.sin(x * 4 + n) + .006 * noise(x, n), off = Math.abs(y - middle) * H;
      const wide = line.wide * thin * (1.5 + .5 * noise(x * .7, n + 3));
      crust = Math.max(crust, (1 - smooth((off - wide) / 1.3)) * smooth((noise(x * .55, n + 9) + .75) / .5) * thin);
      pink = Math.max(pink, (1 - smooth((off - wide) / 6)) * thin);
    });
    const alpha = crust * .88 + (1 - crust * .88) * pink * .42, dark = alpha ? crust * .88 / alpha : 0;
    data.set([176 + (84 - 176) * dark, 66 + (24 - 66) * dark, 58 + (20 - 58) * dark, alpha * 255], (py * W + px) * 4);
  }
  const map = new THREE.DataTexture(data, W, H);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
