// The scenes as clips for both: StairsUp (the lower flight; the half-landing is 1.7 up), StairsOver (tripped and past), StairsDown (tripped, down, taken).
// GLTF=<tools/gltf> node tools/moves/stairs/bake.ts
import { A, S, read } from './scene.ts'; import { alexFirst, sebiFirst, alexLast, sebiLast } from './plans.ts'; import { alexDark, sebiDark } from './dark.ts'; import { write } from './write.mjs'; import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('shared/act4/moves', { recursive: true });
const clips: [string, number, number, number, (g: number) => any, (g: number) => any][] = [['StairsUp', -.3, 2.6, 1.7, alexFirst.pose, sebiFirst.pose], ['StairsOver', -1.25, 2.3, 0, (g) => alexLast(g, 'over'), (g) => sebiLast(g, 'over')], ['StairsDown', -1.25, 3.5, 0, (g) => alexLast(g, 'taken'), (g) => sebiLast(g, 'taken')], ['StairsFlee', -1.25, 3.4, 0, (g) => alexLast(g, 'flees'), (g) => sebiLast(g, 'flees')],
  ['StairsDark', -.3, 9, 1.7, (g) => alexDark(g, 'past'), (g) => sebiDark(g, 'past')], ['StairsFound', -.3, 6.4, 1.7, (g) => alexDark(g, 'found'), (g) => sebiDark(g, 'found')]];
for (const [F, name, k] of [[A, 'alex', 4], [S, 'sebi', 5]] as const) {
  const out = clips.map((c) => { const f = Array.from({ length: Math.round((c[2] - c[1]) * 30) + 1 }, (_, i) => { (c[k] as any)(c[1] + i / 30); const p = read(F); p.h.y += c[3]; return p; }); const top: [number, string][] = []; let hip = 0;
    f.forEach((p, i) => { if (!i) return; hip = Math.max(hip, p.h.distanceTo(f[i - 1].h)); let d = 0, b = ''; for (const q in p.q) { const v = 2 * Math.acos(Math.min(1, Math.abs(p.q[q].dot(f[i - 1].q[q])))) * 57.3; if (v > d) { d = v; b = q; } } top.push([d, `${b} ${(c[1] + i / 30).toFixed(2)}`]); });
    console.log(name, c[0], f.length, 'hips', (hip * 100).toFixed(0) + 'cm', top.sort((a, b) => b[0] - a[0]).slice(0, 6).map(([d, w]) => `${w} ${d.toFixed(0)}°`).join(' · '));
    return [c[0], { hips: f.map((p) => p.h.toArray()), q: Object.fromEntries(Object.keys(f[0].q).map((b) => [b, f.map((p) => p.q[b].toArray())])) }]; });
  await write(`shared/act4/moves/${name}.glb`, out);
}
