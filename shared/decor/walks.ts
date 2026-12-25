// M-050: a small animal's way over a floor or a wall: runs, stops, runs, there and back along its path. No rays and no
// state: where it is follows from the time alone.
import * as THREE from 'three';
import type { RoomId } from '../level/apartment.ts';
import type { V } from './surface.ts';

/** Metres between two points of a path. */
export const STEP = .1;
/** The surfaces a path can lie on, by the way they face. */
export const NORMALS: readonly V[] = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
/** `paths`: base64 of 16-bit numbers; for each animal its surface (NORMALS), then `steps` + 1 points: x, y, z in
 *  millimetres and the lightmap's u and v in 65535ths. */
export interface Herd { room: RoomId; kind: 'rat' | 'roach'; steps: number; paths: string }

/** Metres a second, seconds of rest and metres of one dash; each animal has its own share of them. */
const GAIT = { rat: { speed: .55, rest: 1.6, dash: .45 }, roach: { speed: .22, rest: 1.2, dash: .22 } };

export interface Walk { normal: THREE.Vector3; points: Float32Array; steps: number; speed: number; rest: number; dash: number; phase: number }
export function readWalks({ kind, steps, paths }: Herd): Walk[] {
  const bytes = Uint8Array.from(atob(paths), (c) => c.charCodeAt(0)), data = new Uint16Array(bytes.buffer), size = 1 + (steps + 1) * 5, gait = GAIT[kind];
  return Array.from({ length: data.length / size }, (_, i) => {
    const points = new Float32Array((steps + 1) * 5), own = (k: number) => { const n = Math.sin((i + 1) * (12.9898 + k * 7.13)) * 43758.5453; return n - Math.floor(n); };
    for (let k = 0; k < points.length; k++) points[k] = data[i * size + 1 + k] / (k % 5 < 3 ? 1000 : 65535);
    // A whole number of dashes to the end: it turns round after a rest, not in the middle of a run.
    const long = steps * STEP, dash = long / Math.max(1, Math.round(long / (gait.dash * (.7 + .8 * own(1)))));
    return { normal: new THREE.Vector3(...NORMALS[data[i * size]]), points, steps, dash, speed: gait.speed * (.8 + .5 * own(2)), rest: gait.rest * (.4 + 1.3 * own(3)), phase: own(4) * 60 };
  });
}

export interface Step { at: THREE.Vector3; ahead: THREE.Vector3; uv: [number, number]; /** For the legs: does it run, the metres of ground so far, seconds. */ moving: boolean; gone: number; time: number }
export const newStep = (): Step => ({ at: new THREE.Vector3(), ahead: new THREE.Vector3(), uv: [0, 0], moving: false, gone: 0, time: 0 });
/** Where it is `t` seconds in, into `out`. */
export function walk({ normal, points, steps, dash, speed, rest, phase }: Walk, t: number, out: Step) {
  const run = dash / speed, cycle = run + rest, time = t + phase, turn = Math.floor(time / cycle), into = Math.min(1, (time - turn * cycle) / run);
  const dashes = Math.round(steps * STEP / dash), leg = turn % (2 * dashes), back = leg >= dashes;
  const gone = (leg + into) * dash / STEP, along = Math.min(steps - 1e-4, Math.max(0, back ? 2 * steps - gone : gone));
  const i = Math.floor(along), k = along - i, a = i * 5, b = a + 5;
  out.at.set(points[a] + (points[b] - points[a]) * k, points[a + 1] + (points[b + 1] - points[a + 1]) * k, points[a + 2] + (points[b + 2] - points[a + 2]) * k);
  out.uv[0] = points[a + 3] + (points[b + 3] - points[a + 3]) * k;
  out.uv[1] = points[a + 4] + (points[b + 4] - points[a + 4]) * k;
  // Round the corners: from the way of this piece towards the next one's.
  const near = k < .5 ? Math.max(0, i - 1) : Math.min(steps - 1, i + 1), share = Math.abs(k - .5), c = near * 5;
  for (const [axis, key] of [[0, 'x'], [1, 'y'], [2, 'z']] as const) out.ahead[key] = (points[b + axis] - points[a + axis]) * (1 - share) + (points[c + 5 + axis] - points[c + axis]) * share;
  if (back) out.ahead.negate();
  // At the ends of its path it turns on the spot as it sets off.
  if (leg % dashes === 0 && into < .3) out.ahead.applyAxisAngle(normal, Math.PI * (1 - into / .3));
  out.ahead.normalize();
  out.moving = into < 1;
  out.gone = (leg + into) * dash;
  out.time = time;
  return out;
}
