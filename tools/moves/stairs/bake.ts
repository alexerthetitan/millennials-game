// The scenes as clips for both: StairsUp (the lower flight; the half-landing is 1.7 up), StairsDown (tripped, down, taken), StairsKick (tripped, kicks, he falls).
// GLTF=<tools/gltf> JOLT=<jolt-physics> node tools/moves/stairs/bake.ts: all four, and Sebi, whose hand comes down on each back where that one is (StairsDown_rada).
import { A, S, read } from './scene.ts'; import { alexFirst, sebiFirst, alexLast, sebiLast } from './plans.ts'; import { falling } from './fall.ts'; import { write } from './write.mjs'; import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
mkdirSync('shared/act4/moves', { recursive: true });
const OTHERS = ['rada', 'marica', 'klax'], alone = A.who !== 'alex', part = (who: string) => `shared/act4/moves/.${who}.json`;
if (!alone) for (const who of OTHERS) execFileSync('node', [import.meta.filename], { env: { ...process.env, WHO: who }, stdio: 'inherit' });
// M-193: Alex's KICK and his fall fit all four: the sole is in the same place.
const fall = alone ? undefined : await falling((g) => sebiLast(g, 'kicks'));
const clips: [string, number, number, number, (g: number) => any, (g: number) => any][] = [['StairsUp', -.3, 2.6, 1.7, alexFirst.pose, sebiFirst.pose], ['StairsDown', -1.25, 3.5, 0, (g) => alexLast(g, 'taken'), (g) => sebiLast(g, 'taken')], ['StairsFlee', -1.25, 3.4, 0, (g) => alexLast(g, 'flees'), (g) => sebiLast(g, 'flees')], ['StairsKick', -1.25, 3.6, 0, (g) => alexLast(g, 'kicks'), (g) => fall!(g)]];
for (const [F, name, k] of [[A, A.who, 4], [S, 'sebi', 5]] as const) {
  const out: any[] = clips.filter((c) => !(alone && F === S) || /Down|Flee/.test(c[0])).map((c) => { const f = Array.from({ length: Math.round((c[2] - c[1]) * 30) + 1 }, (_, i) => { (c[k] as any)(c[1] + i / 30); const p = read(F); p.h.y += c[3]; return p; }); const top: [number, string][] = []; let hip = 0;
    f.forEach((p, i) => { if (!i) return; hip = Math.max(hip, p.h.distanceTo(f[i - 1].h)); let d = 0, b = ''; for (const q in p.q) { const v = 2 * Math.acos(Math.min(1, Math.abs(p.q[q].dot(f[i - 1].q[q])))) * 57.3; if (v > d) { d = v; b = q; } } top.push([d, `${b} ${(c[1] + i / 30).toFixed(2)}`]); });
    console.log(name, c[0], f.length, 'hips', (hip * 100).toFixed(0) + 'cm', top.sort((a, b) => b[0] - a[0]).slice(0, 6).map(([d, w]) => `${w} ${d.toFixed(0)}°`).join(' · '));
    return [alone && F === S ? `${c[0]}_${A.who}` : c[0], { hips: f.map((p) => p.h.toArray()), q: Object.fromEntries(Object.keys(f[0].q).map((b) => [b, f.map((p) => p.q[b].toArray())])) }]; });
  if (alone && F === S) { writeFileSync(part(A.who), JSON.stringify(out)); continue; }
  if (F === S) for (const who of OTHERS) { out.push(...JSON.parse(readFileSync(part(who), 'utf8'))); rmSync(part(who)); }
  await write(`shared/act4/moves/${name}.glb`, out);
}
