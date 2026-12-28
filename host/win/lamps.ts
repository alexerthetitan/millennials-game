// M-083, on its own since M-159: small lamps a film has and the flat does not. They only light people, as numbers in the light
// measured where they stand (shared/characters/light.ts): a real light more would compile every material again.
import * as THREE from 'three';
import type { Body } from '../opening/body.ts';

export interface Lamp { at: readonly [number, number, number]; colour: THREE.Color; candela: number }
const way = new THREE.Vector3(), colour = new THREE.Color();
/** After place(), which has just written the light of a room with its lamp on. `dim`: the ceiling lamp is off, and so much of the
 *  other light is left. */
export function shine(bodies: Iterable<Body>, lamps: readonly Lamp[], dim?: number) {
  for (const body of bodies) {
    const light = body.puppet.light;
    if (!light || !body.root.visible) continue;
    const { rest, lamp: ceiling } = light;
    const chest = body.spot('UpperChest');
    if (dim !== undefined) for (const v of ceiling) v.set(0, 0, 0);
    if (dim !== undefined) for (const v of rest) v.multiplyScalar(dim);
    for (const lamp of lamps) {
      way.set(...lamp.at).sub(chest);
      const far = Math.max(.3, way.length());
      // What a white surface there sends back.
      colour.copy(lamp.colour).multiplyScalar(lamp.candela / (Math.PI * far * far));
      way.divideScalar(far);
      [.5, .5 * way.x, .5 * way.y, .5 * way.z].forEach((share, i) => { rest[i].x += colour.r * share; rest[i].y += colour.g * share; rest[i].z += colour.b * share; });
    }
  }
}
