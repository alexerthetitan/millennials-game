// M-145: the scene of the clip that passed the animation check (docs/cards/M-128-biblioteca-clip.ts.txt), opened up for the bake.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const root = new URL('../../../', import.meta.url).pathname;
export function writeScene(to) {
  let s = readFileSync(root + 'docs/cards/M-128-biblioteca-clip.ts.txt', 'utf8');
  // (Its cameras, its film and its checks stay behind.)
  const end = s.lastIndexOf('  return { end: 24.8'), views = s.indexOf('  const VIEW: Any');
  s = s.slice(0, views) + readFileSync(new URL('./moves.ts.txt', import.meta.url), 'utf8') + `  g.__THREE = THREE; g.__b = { LIFT, carry, anchor, deep, probe, hinge, slipped, none, shots, miss, pair, heave, path, ramp, lerp, S, K, V, Q, UP, swing, PX, open0, shutAt, tilt: (v: number | undefined) => v === undefined ? tilt : (tilt = v) };\n` + s.slice(end);
  // (After everything it uses.)
  s = s.replace('  g.__THREE = THREE;', () => readFileSync(new URL('../shoulder/shoulder.ts.txt', import.meta.url), 'utf8') + '  g.__THREE = THREE;');
  // His run down the hall at the speed of theirs, a real one (Xer, 27 Dec): 3.9 m/s, not 4.3.
  const run = '3.6 * sr * sr : 3.6 * (.36 + 1.2 * (sr - .6))';
  if (!s.includes(run)) throw new Error('his run down the hall is not where it was');
  s = s.replace(run, () => run.replaceAll('3.6', '3.25'));
  // The hand on the leaf: the film leaves Klax's elbow under the arm, the longer arms' over it. Theirs is told: down and out.
  const leaf = '{ aim, thumb: V(0, .6, -.8).applyAxisAngle(UP, turn * .25)';
  if (!s.includes(leaf)) throw new Error('the hand on the leaf is not where it was');
  s = s.replaceAll(leaf, leaf + ', pole: g.__elbow');
  // His catch as it is now; the clip's own went with Xer's word on it.
  const from = s.indexOf('  const pair = (m: number'), rest = s.indexOf('  let shutAt = 0;');
  if (from < 0 || rest < from) throw new Error('the catch is not where it was');
  s = s.slice(0, from) + readFileSync(new URL('./catch.ts.txt', import.meta.url), 'utf8') + s.slice(rest);
  writeFileSync(to, s);
}
export const filmed = Object.fromEntries(['pullR', 'pullL', 'heave', 'crash', 'pairA', 'pairB'].map((n) => { try { return [n, JSON.parse(gunzipSync(readFileSync(new URL(`./${n}.json.gz`, import.meta.url))))]; } catch { return [n]; } }));
