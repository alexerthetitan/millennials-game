// M-145: the bookcase's chase as the players' and Sebi's clips. What the clip of M-128 showed (docs/cards/M-128-biblioteca-clip.ts.txt, its films
// are CMU motion capture, free to use) is drawn in the running game for each of the four (inpage.ts, items.ts: a page of the dev server), and both
// bodies are read off it, 30 a second, into <who>.json; this packs those: node tools/moves/bookcase/pack.mjs FOLDER (needs `npm install` in tools/gltf).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repo, write } from './write.mjs';
const from = process.argv[2], WHO = ['alex', 'rada', 'marica', 'klax'].filter((who) => existsSync(join(from, who + '.json')));
const got = Object.fromEntries(WHO.map((who) => [who, JSON.parse(readFileSync(join(from, who + '.json'), 'utf8'))]));
// Nobody through the floor and nobody in the air: a body laid on wrongly showed itself only here.
for (const who of WHO) for (const [body, clips] of [[who, got[who].K], ['sebi', got[who].S]]) for (const [name, { hips }] of Object.entries(clips)) for (const [, y] of hips) if (!(y > .15 && y < 1.15)) throw new Error(`${who}.json: ${body} in ${name}: hips at ${y} m`);
mkdirSync(join(repo, 'shared/act3/moves'), { recursive: true });
for (const who of WHO) await write(`shared/act3/moves/${who}.glb`, Object.entries(got[who].K).map(([name, clip]) => ['Book' + name, clip]));
const { Drag, ...same } = got.klax.S;
await write('shared/act3/moves/sebi.glb', [...Object.entries(same).map(([name, clip]) => ['Book' + name, clip]), ...WHO.flatMap((who) => [['BookDrag_' + who, got[who].S.Drag]])]);
const row = (list, digits) => `[${list.map((v) => +v.toFixed(digits)).join(', ')}]`, { props } = got.klax;
writeFileSync(join(repo, 'shared/act3/tracks.ts'), `// Written by tools/moves/bookcase/pack.mjs: degrees the case leans, and radians the gaming room's door stands open, 30 a second.
export const TILTS = {
${['Falls', 'Out', 'Shut'].map((name) => `  ${name}: ${row(props[name].map(([tilt]) => tilt), 2)},`).join('\n')}
} as const;
export const LEAF: readonly number[] = ${row(props.Shut.map(([, angle]) => Math.abs(angle)), 4)};
`);
