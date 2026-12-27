// M-131: the coffee table's shadow is baked into the living room's rug. Shoved away, it leaves a black patch there: until it is back,
// the rug under it takes the light of the strip just beside it. In the bake the rug lies flat, so its light is a linear map of x and z.
import * as THREE from 'three';
import { furniture } from '../level/apartment.ts';
import { COFFEE_TABLE } from './stage.ts';

/** Metres round the table its shadow still reaches. */
const REACHES = .25;

export function createRugLight(root: THREE.Object3D) {
  let parts: { attribute: THREE.BufferAttribute; at: number[]; dark: number[]; lit: number[] }[] | undefined, gone = false;
  const find = () => {
    const { x, z, d } = furniture.find((f) => f.id === COFFEE_TABLE)!.box, v = new THREE.Vector3(), seen = new Set<unknown>();
    const found: NonNullable<typeof parts> = [];
    root.updateMatrixWorld();
    root.traverse((node) => {
      const mesh = node as THREE.Mesh, light = mesh.isMesh && /^living__(livingRug|decor__rug)/.test(mesh.name || mesh.parent?.name || '') && mesh.geometry.attributes.uv1 as THREE.BufferAttribute;
      if (!light || seen.has(light)) return;
      seen.add(light);
      const { position } = mesh.geometry.attributes, at: number[] = [], xs: number[] = [];
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(mesh.matrixWorld);
        // Its top only: the rim has its own place in the bake.
        if (v.y > .012 && v.x > x - REACHES && v.x < 11.17 && v.z < z + d + REACHES) { at.push(i); xs.push(v.x); }
      }
      if (at.length < 9) return;
      // How far a metre along x is in the bake.
      const mean = (of: (n: number) => number) => at.reduce((sum, _, n) => sum + of(n), 0) / at.length, middle = mean((n) => xs[n]!), spread = mean((n) => (xs[n]! - middle) ** 2);
      const slope = (get: (i: number) => number) => { const m = mean((n) => get(at[n]!)); return mean((n) => (xs[n]! - middle) * (get(at[n]!) - m)) / spread; };
      const du = slope((i) => light.getX(i)), dv = slope((i) => light.getY(i));
      const dark = at.flatMap((i) => [light.getX(i), light.getY(i)]);
      found.push({ attribute: light, at, dark, lit: at.flatMap((_, n) => { const by = xs[n]! - (x - REACHES); return [dark[2 * n]! - du * by, dark[2 * n + 1]! - dv * by]; }) });
    });
    return found;
  };
  return (away: boolean) => {
    if (away === gone) return;
    gone = away;
    for (const { attribute, at, dark, lit } of parts ??= find()) {
      const to = away ? lit : dark;
      at.forEach((i, n) => attribute.setXY(i, to[2 * n]!, to[2 * n + 1]!));
      attribute.needsUpdate = true;
    }
  };
}
