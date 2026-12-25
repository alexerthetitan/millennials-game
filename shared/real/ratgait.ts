// M-105: how the rat walks, gallops and sniffs about.
import * as THREE from 'three';
import { knee, rest, type Animal, type Pose } from './skin.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
/** `t` 0 to 1 through one stride. walk: diagonal pairs; run: a bounding gallop with a bending back; sniff: standing, head and nose busy. */
export function ratPose(animal: Animal, kind: 'walk' | 'run' | 'sniff', t: number): Pose {
  const R = rest(animal), out: Pose = {}, a = t * TAU, run = kind === 'run', still = kind === 'sniff';
  // The trunk: points moved, bones follow.
  const flex = run ? Math.cos(a) : 0, bob = still ? .05 * Math.sin(a) : run ? .55 * Math.sin(a + .6) + .35 : .13 * Math.sin(a * 2), sway = kind === 'walk' ? .28 * Math.sin(a) : 0;
  const move = (p: THREE.Vector3) => {
    const q = p.clone();
    q.x += sway * Math.sin((p.z + 2) / 4.5);
    q.y += bob;
    if (run) { q.y += flex * .945 * (1 - ((p.z + 1.5) / 7) ** 2) - .5; q.z -= (p.z + 1) * .075 * flex; }
    return q;
  };
  for (const name of ['hips', 'loin', 'chest', 'neck']) out[name] = [move(R[name][0]), move(R[name][1])];
  const head = out.neck[1], look = still ? V(.9 * Math.sin(a), .55 + .45 * Math.sin(a * 2 + 1), 0) : V(sway * -.6, run ? .55 : .1 + .12 * Math.sin(a * 2), 0);
  if (still) { head.y += .35; head.x += .25 * Math.sin(a); }
  out.head = [head.clone(), head.clone().add(R.head[1]).sub(R.head[0]).add(look)];
  // The tail: a slow wave behind, held off the ground in a run.
  let from = out.hips[1].clone().add(R.tail0[0]).sub(R.hips[1]);
  for (let i = 0; i < 6; i++) {
    const way = R['tail' + i][1].clone().sub(R['tail' + i][0]), long = way.length();
    way.x += (still ? .55 : run ? .5 : 1) * Math.sin(a - i) * (.3 + i * .16) + (still ? .5 : 0);
    if (run) way.y += [.5, .9, .9, .5, .2, .1][i];
    const to = from.clone().addScaledVector(way.normalize(), long);
    to.y = Math.max(.3, to.y);
    out['tail' + i] = [from.clone(), to];
    from = to;
  }
  /** A foot's path: on the ground for `duty` of the stride. */
  const duty = run ? .38 : .62;
  const path = (at: number, reach: number, high: number) => {
    if (still) return { z: 0, y: 0, roll: 0 };
    const p = (at % 1 + 1) % 1;
    if (p < duty) return { z: reach * (.5 - p / duty), y: 0, roll: Math.max(0, p / duty - .6) * 1.6 };
    const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u);
    return { z: reach * (e - .5), y: high * Math.sin(u * Math.PI), roll: .64 * (1 - e) };
  };
  for (const [s, k] of [[-1, 'L'], [1, 'R']] as const) {
    const leg = ([upper, lower, foot]: readonly string[], step: ReturnType<typeof path>, ahead: number, stretch: number, roll: number, pole: THREE.Vector3) => {
      const top = move(R[upper + k][0]), long = (name: string) => R[name + k][1].distanceTo(R[name + k][0]) * stretch, sole = R[foot + k][1].clone().sub(R[foot + k][0]);
      const toe = R[foot + k][1].clone().add(V(0, step.y, step.z + (run ? ahead : 0))), heel = toe.clone().sub(sole.applyAxisAngle(V(1, 0, 0), step.roll * roll));
      const bent = knee(top, heel, long(upper), long(lower), pole);
      out[upper + k] = [top, bent.knee];
      out[lower + k] = [bent.knee, bent.end];
      out[foot + k] = [bent.end, bent.end.clone().add(toe).sub(heel)];
    };
    leg(['thigh', 'shin', 'foot'], path(t + (run ? s * .035 : s > 0 ? 0 : .5), run ? 8.2 : 4.4, run ? 1.7 : 1.1), .4, 1, 1.15, V(s * .35, .1, 1));
    leg(['arm', 'fore', 'paw'], path(t + (run ? .5 + s * .05 : s > 0 ? .55 : .05), run ? 7.2 : 4, run ? 1.6 : 1), .3, 1.05, 1.1, V(s * .4, 0, -1));
  }
  return out;
}
