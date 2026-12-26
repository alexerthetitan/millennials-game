// M-145: the scene of the clip that passed the animation check (docs/cards/M-128-biblioteca-clip.ts.txt), opened up for the bake.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const root = new URL('../../../', import.meta.url).pathname;
export function writeScene(to) {
  let s = readFileSync(root + 'docs/cards/M-128-biblioteca-clip.ts.txt', 'utf8');
  // (Its cameras, its film and its checks stay behind.)
  const end = s.lastIndexOf('  return { end: 24.8'), views = s.indexOf('  const VIEW: Any');
  s = s.slice(0, views) + `  g.__b = { none, shots, miss, pair, heave, path, ramp, lerp, S, K, V, Q, UP, swing, PX, open0, shutAt, tilt: (v: number | undefined) => v === undefined ? tilt : (tilt = v) };\n` + s.slice(end);
  // The hand on the leaf: the film leaves Klax's elbow under the arm, the longer arms' over it. Theirs is told: down and out.
  const leaf = '{ aim, thumb: V(0, .6, -.8).applyAxisAngle(UP, turn * .25)';
  if (!s.includes(leaf)) throw new Error('the hand on the leaf is not where it was');
  s = s.replaceAll(leaf, leaf + ', pole: g.__elbow');
  writeFileSync(to, s);
}
export const filmed = Object.fromEntries(['pullR', 'pullL', 'heave', 'crash', 'pairA', 'pairB'].map((n) => { try { return [n, JSON.parse(gunzipSync(readFileSync(new URL(`./${n}.json.gz`, import.meta.url))))]; } catch { return [n]; } }));
