// M-115a: whom the thermostat reaches when it is thrown: the server and the thrower's own screen ask the same.
import { FINALE } from '../finale.ts';
import { inRed, onStairs, type Point } from './apartment.ts';
import { clearLine } from './plush.ts';

/** Whom a throw from `at` reaches: the one nearest to the middle of the picture. */
export function catcher<P extends Point>(at: Point & { yaw: number }, people: readonly P[], closed: readonly string[]): P | undefined {
  let best: P | undefined, least: number = FINALE.aim;
  for (const p of people) {
    const x = p.x - at.x, z = p.z - at.z, far = Math.hypot(x, z);
    if (far > FINALE.reach || far < 1e-3 || inRed(p) || onStairs(p)) continue;
    const off = Math.abs(Math.acos(Math.max(-1, Math.min(1, (-Math.sin(at.yaw) * x - Math.cos(at.yaw) * z) / far))));
    if (off <= least && clearLine(at, p, closed)) { best = p; least = off; }
  }
  return best;
}
