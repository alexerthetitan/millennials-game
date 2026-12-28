// The scene as clips: Rail (the run), RailTrip, RailKick, RailVault, RailFall, RailStomp, RailUp, RailTaken. GLTF=<tools/gltf> node tools/moves/rail/bake.ts:
// all four, and Sebi, who has a clip of his own for each of them wherever his hand goes to another place than on Alex (RailTaken_rada).
import { A, S, alex, sebi, bake, T, type Part } from './scene.ts'; import { write } from './write.mjs'; import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
type Clip = [string, { hips: number[][]; q: Record<string, number[][]> }];
const parts: [string, Part, number, number][] = [['Rail', 'run', T.from, T.held], ['RailTrip', 'trip', T.held, 1.1], ['RailKick', 'kick', 0, 1], ['RailVault', 'vault', 0, 2.4], ['RailFall', 'fall', 0, 2.4], ['RailStomp', 'stomp', 0, 1.3], ['RailUp', 'up', 0, 4], ['RailTaken', 'taken', 0, 3.5]];
const OTHERS = ['rada', 'marica', 'klax'], alone = A.who !== 'alex', left = (who: string) => `shared/rail/moves/.${who}.json`;
mkdirSync('shared/rail/moves', { recursive: true });
if (!alone) for (const who of OTHERS) execFileSync('node', [import.meta.filename], { env: { ...process.env, BODY: who }, stdio: 'inherit' });
/** As good as the same: under a degree and half a centimetre all along. */
const same = (a: Clip, b: Clip) => a[1].hips.every((h, i) => Math.hypot(...h.map((v, k) => v - b[1].hips[i][k])) < .005) && Object.entries(a[1].q).every(([bone, list]) => list.every((q, i) => 2 * Math.acos(Math.min(1, Math.abs(q.reduce((n, v, k) => n + v * b[1].q[bone][i][k], 0)))) < Math.PI / 180));
for (const [F, who] of [[A, alex], [S, sebi]] as const) {
  const clips = parts.map(([clip, part, a, b]): Clip => {
    const f = bake(F, who, part, a, b); let jump = 0, at = '';
    f.forEach(({ p, t }, i) => { if (i && !(clip === 'Rail' && Math.abs(t - T.cut) < .05)) for (const k in p.q) { const d = 2 * Math.acos(Math.min(1, Math.abs(p.q[k].dot(f[i - 1].p.q[k])))) * 57.3; if (d > jump) { jump = d; at = `${k} ${t.toFixed(2)}`; } } });
    console.log(A.who, F.who, clip, f.length, 'most in a frame', jump.toFixed(0) + '°', at);
    return [clip, { hips: f.map(({ p }) => p.h.toArray()), q: Object.fromEntries(Object.keys(f[0].p.q).map((k) => [k, f.map(({ p }) => p.q[k].toArray())])) }];
  });
  if (F === S && alone) { writeFileSync(left(A.who), JSON.stringify(clips)); continue; }
  if (F === S) for (const other of OTHERS) { const theirs: Clip[] = JSON.parse(readFileSync(left(other), 'utf8')); rmSync(left(other)); for (const [i, clip] of theirs.entries()) if (!same(clip, clips[i])) clips.push([`${clip[0]}_${other}`, clip[1]]); }
  await write(`shared/rail/moves/${F.who}.glb`, clips);
}
