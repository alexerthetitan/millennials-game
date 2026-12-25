// M-105: how the cockroach moves its legs and feelers.
import * as THREE from 'three';
import { knee, rest, type Animal, type Pose } from './skin.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
/** `t` 0 to 1 through a stride. run: three legs down, three in the air; still: only the feelers search. */
export function roachPose(animal: Animal, kind: 'run' | 'still', t: number): Pose {
  const R = rest(animal), out: Pose = {}, a = t * TAU, run = kind === 'run';
  const bob = run ? .03 * Math.sin(a * 2) : .012 * Math.sin(a), yaw = run ? .05 * Math.sin(a) : 0;
  const body = (p: THREE.Vector3) => p.clone().applyAxisAngle(V(0, 1, 0), yaw).add(V(0, bob, 0));
  out.body = [body(R.body[0]), body(R.body[1])];
  for (const [s, k] of [[-1, 'L'], [1, 'R']] as const) {
    for (let i = 0; i < 3; i++) {
      const p = (t + ((i + (s > 0 ? 1 : 0)) % 2 ? .5 : 0)) % 1, duty = .52, u = p < duty ? 0 : (p - duty) / (1 - duty), e = u * u * (3 - 2 * u), reach = [.62, .8, 1][i];
      const step = !run ? V(0, 0, 0) : p < duty ? V(0, 0, reach * (.5 - p / duty)) : V(s * .08 * Math.sin(u * Math.PI), .22 * Math.sin(u * Math.PI), reach * (e - .5));
      const thigh = R['f' + i + k], shin = R['t' + i + k], foot = R['s' + i + k], hip = body(thigh[0]);
      const leg = knee(hip, foot[0].clone().add(step), thigh[0].distanceTo(thigh[1]), shin[0].distanceTo(shin[1]), V(s * .4, 1, 0));
      out['f' + i + k] = [hip, leg.knee];
      out['t' + i + k] = [leg.knee, leg.end];
      out['s' + i + k] = [leg.end, leg.end.clone().add(foot[1]).sub(foot[0])];
    }
    let from = body(R['a0' + k][0]);
    for (let i = 0; i < 3; i++) {
      const way = R['a' + i + k][1].clone().sub(R['a' + i + k][0]), wide = (run ? .12 : .34) * (.5 + i * .5);
      way.applyAxisAngle(V(0, 1, 0), wide * Math.sin(a + (s > 0 ? 1.9 : 0) - i * .8)).applyAxisAngle(V(1, 0, 0), wide * .5 * Math.sin(a * (run ? 2 : 1) + s - i));
      const to = from.clone().add(way);
      to.y = Math.max(.05, to.y);
      out['a' + i + k] = [from, to];
      from = to;
    }
  }
  return out;
}
