// M-145: onto Sebi's shoulder and off as clips: shoulder<who>.json (items.ts with `part: 'shoulder'`) cut into ShoulderUp (the lift and his first
// steps) and ShoulderWalk (two double steps, a loop, the way he goes taken out of it), and the table of where his shoulder is in each picture.
// node tools/moves/shoulder/pack.mjs FOLDER
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FPS, repo, write } from '../bookcase/write.mjs';
const from = process.argv[2], WHO = ['alex', 'rada', 'marica', 'klax'].filter((who) => existsSync(join(from, `shoulder${who}.json`))), UP = 80, LOOP = 88, SEAM = 9;
const got = Object.fromEntries(WHO.map((who) => [who, JSON.parse(readFileSync(join(from, `shoulder${who}.json`), 'utf8'))]));
const smooth = (v) => v * v * (3 - 2 * v), mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w), round = (v) => Math.round(v * 1e5) / 1e5;
const turn = (a, b, w) => { const s = a.reduce((n, v, i) => n + v * b[i], 0) < 0 ? -1 : 1, q = a.map((v, i) => v + (b[i] * s - v) * w), n = Math.hypot(...q); return q.map((v) => v / n); };
const first = got[WHO[0]].S.Shoulder.hips, along = [0, 2].map((k) => (first[UP + LOOP][k] - first[UP][k]) / LOOP);
/** Picture `k` of the loop: the last ones go over into those before its first. */
const looped = (list, blend, place) => Array.from({ length: LOOP + 1 }, (_, k) => {
  const at = (i) => { const v = list[UP + i]; return place ? [v[0] - along[0] * i, v[1], v[2] - along[1] * i] : v; }, w = Math.max(0, (k - LOOP + SEAM) / SEAM);
  return w ? blend(at(k), at(k - LOOP), smooth(w)) : at(k);
});
const cut = ({ hips, q }) => ({ ShoulderUp: { hips: hips.slice(0, UP + 1), q: Object.fromEntries(Object.entries(q).map(([b, v]) => [b, v.slice(0, UP + 1)])) },
  ShoulderWalk: { hips: looped(hips, mix, true), q: Object.fromEntries(Object.entries(q).map(([b, v]) => [b, looped(v, turn, false)])) } });
mkdirSync(join(repo, 'shared/players/carry'), { recursive: true });
for (const who of WHO) await write(`shared/players/carry/${who}.glb`, Object.entries(cut(got[who].K.Shoulder)));
await write('shared/players/carry/sebi.glb', WHO.flatMap((who) => Object.entries(cut(got[who].S.Shoulder)).map(([name, clip]) => [`${name}_${who}`, clip])));
const rows = (list) => `[${list.map((p) => `[${p.map((v) => +v.toFixed(3)).join(', ')}]`).join(', ')}]`;
writeFileSync(join(repo, 'shared/players/carry/table.ts'), `// Written by tools/moves/shoulder/pack.mjs. Seconds of the lift and of the loop after it; metres a second he goes, along the film's z (and its x).
export const UP = ${UP / FPS}, LOOP = ${LOOP / FPS}, SPEED = ${round(along[1] * FPS)}, ASIDE = ${round(along[0] * FPS)};
/** Where his right shoulder is, 30 a second, in the film's own metres. */
export const SHOULDER: Partial<Record<'alex' | 'rada' | 'marica' | 'klax', { up: readonly (readonly [number, number, number])[]; walk: readonly (readonly [number, number, number])[] }>> = {
${WHO.map((who) => { const list = got[who].props.Shoulder; return `  ${who}: { up: ${rows(list.slice(0, UP + 1))},\n    walk: ${rows(looped(list, mix, true))} },`; }).join('\n')}
};
`);
