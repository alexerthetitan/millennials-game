// M-146: the windows' light in the air on WebGPU (shafts.ts, the same sums), added to the finished picture of the room: it goes as
// far as what the picture shows there, so nothing that stands in it cuts it off with a line.
import * as THREE from 'three/webgpu';
import { float, Fn, getViewPosition, If, mix, uniform, uv, vec3, vec4 } from 'three/tsl';
import { SHAFTS, type Air } from '../shafts.ts';

type AnyNode = any;

/** The light between `camera` and what `depth` shows. */
export function airLight(air: Air, camera: THREE.PerspectiveCamera, depth: AnyNode): AnyNode {
  const unproject: AnyNode = uniform(camera.projectionMatrixInverse), world: AnyNode = uniform(camera.matrixWorld);
  // The wall's cameras follow one another in a frame: by picture, not by frame.
  const light: AnyNode = uniform(new THREE.Color()).onRenderUpdate(() => air.light);
  const windows = air.into.map((into, i): AnyNode => ({ into: uniform(into), level: uniform(0).onRenderUpdate(() => air.level[i]), travel: uniform(air.travel[i]) }));
  const away: AnyNode = uniform(1).onRenderUpdate(() => air.away);
  return (Fn as AnyNode)(() => {
    const at: AnyNode = uv(), there: AnyNode = world.mul(vec4((getViewPosition as AnyNode)(at, depth.sample(at).r, unproject), 1)).xyz, eye: AnyNode = world.mul(vec4(0, 0, 0, 1)).xyz.toVar();
    const way: AnyNode = there.sub(eye).toVar(), sum: AnyNode = float(0).toVar(), ahead: AnyNode = way.normalize().toVar();
    for (const { into, level, travel } of windows) {
      (If as AnyNode)(level.greaterThan(0), () => {
        const from: AnyNode = into.mul(vec4(eye, 1)).xyz.toVar(), ray: AnyNode = into.mul(vec4(way, 0)).xyz.add(1e-6).toVar(), one: AnyNode = vec3(1).div(ray).toVar();
        const a: AnyNode = vec3(0, -1, -1).sub(from).mul(one).toVar(), b: AnyNode = vec3(1).sub(from).mul(one).toVar(), near: AnyNode = a.min(b).toVar(), far: AnyNode = a.max(b).toVar();
        const enter: AnyNode = near.x.max(near.y).max(near.z).max(0).toVar(), leave: AnyNode = far.x.min(far.y).min(far.z).min(1).toVar();
        (If as AnyNode)(leave.greaterThan(enter), () => {
          const lit: AnyNode = float(0).toVar();
          for (let i = 0; i < SHAFTS.steps; i++) {
            const p: AnyNode = from.add(ray.mul(mix(enter, leave, (i + .5) / SHAFTS.steps))).toVar(), s: AnyNode = p.yz.mul(p.yz).oneMinus().max(0).toVar(), d: AnyNode = p.x.oneMinus().clamp(0, 1).toVar();
            lit.addAssign(s.x.mul(s.x).mul(s.y).mul(s.y).mul(d).mul(d));
          }
          const against: AnyNode = ahead.dot(travel).mul(-.5).add(.5);
          sum.addAssign(lit.mul(mix(away, 1, against.mul(against))).div(SHAFTS.steps).mul(leave.sub(enter)).mul(level));
        });
      });
    }
    return light.mul(sum).mul(way.length());
  })();
}
