// M-105: a mesh with bones, posed on the CPU into still geometries that are shown in turn: no shader work, the same on every screen.
import * as THREE from 'three';
import { bytes, colours, type Packed } from './models.ts';

/** `bones`: name, from, to, in centimetres. `mesh`: positions in 1/1000 cm; three bones a vertex and their weights. */
export interface Animal { bones: [string, number, number, number, number, number, number][]; mesh: Packed & { bone: string; w: string } }
export type Bone = [from: THREE.Vector3, to: THREE.Vector3];
export type Pose = Record<string, Bone>;
export const rest = ({ bones }: Animal): Pose => Object.fromEntries(bones.map(([name, a, b, c, x, y, z]) => [name, [new THREE.Vector3(a, b, c), new THREE.Vector3(x, y, z)]]));

/** Each call: the mesh in that pose, `scale` metres to its unit. All of them share their colours and triangles. */
export function skinner(animal: Animal, scale: number) {
  const { mesh } = animal, { n } = mesh, position = new Int16Array(bytes(mesh.pos)), normal = new Int8Array(bytes(mesh.nor)), bone = new Uint8Array(bytes(mesh.bone)), weight = new Uint8Array(bytes(mesh.w));
  const index = new THREE.BufferAttribute(new Uint16Array(bytes(mesh.idx)), 1), color = colours(mesh), still = rest(animal), names = animal.bones.map(([name]) => name);
  const one = new THREE.Vector3(1, 1, 1);
  return (pose: Pose) => {
    const moved = names.map((name) => {
      const [a, b] = still[name], [p, q] = pose[name] ?? still[name];
      const turn = new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), q.clone().sub(p).normalize());
      return new THREE.Matrix4().compose(p, turn, one).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z)).elements;
    });
    const at = new Float32Array(n * 3), to = new Int8Array(n * 3);
    for (let i = 0; i < n * 3; i += 3) {
      const x = position[i] / 1000, y = position[i + 1] / 1000, z = position[i + 2] / 1000, u = normal[i], v = normal[i + 1], w = normal[i + 2];
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 3; k++) {
        const f = weight[i + k] / 255;
        if (!f) continue;
        const e = moved[bone[i + k]];
        px += f * (e[0] * x + e[4] * y + e[8] * z + e[12]); py += f * (e[1] * x + e[5] * y + e[9] * z + e[13]); pz += f * (e[2] * x + e[6] * y + e[10] * z + e[14]);
        nx += f * (e[0] * u + e[4] * v + e[8] * w); ny += f * (e[1] * u + e[5] * v + e[9] * w); nz += f * (e[2] * u + e[6] * v + e[10] * w);
      }
      const l = 127 / (Math.hypot(nx, ny, nz) || 1);
      at[i] = px * scale; at[i + 1] = py * scale; at[i + 2] = pz * scale;
      to[i] = Math.round(nx * l); to[i + 1] = Math.round(ny * l); to[i + 2] = Math.round(nz * l);
      // M-185: a point that faces nowhere (some of the files' do) gives no colour at all under a lamp, and the TV's glow then spreads that over the whole picture.
      if (!to[i] && !to[i + 1] && !to[i + 2]) to[i + 1] = 127;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(to, 3, true));
    g.setAttribute('color', color);
    g.setIndex(index);
    return g;
  };
}

/** The knee of a two-bone leg from `a` to `c`, bent towards `pole`, and where the leg ends if `c` is too far. */
export function knee(a: THREE.Vector3, c: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) {
  const way = c.clone().sub(a), far = Math.min(way.length(), (l1 + l2) * .995);
  way.normalize();
  const x = (l1 * l1 - l2 * l2 + far * far) / (2 * far), high = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const out = pole.clone().addScaledVector(way, -pole.dot(way)).normalize();
  return { knee: a.clone().addScaledVector(way, x).addScaledVector(out, high), end: a.clone().addScaledVector(way, far) };
}
