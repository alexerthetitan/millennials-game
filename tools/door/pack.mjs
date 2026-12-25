// M-115b: the filmed motions the bodies at the door are made of (shared/players/door/bracing.ts): the frames the scene uses, as
// turns from the rest pose. In: the films read from the CMU archive's BVH files (docs/cards/M-115b.md), as JSON. Out: films.ts.
//   node tools/door/pack.mjs logs/m115b/src.json
import { readFileSync, writeFileSync } from 'node:fs';
const USED = { '19_03': [54, 119], '19_06': [58, 99], '82_05': [8, 197], '22_02': [36, 63] };
const src = JSON.parse(readFileSync(process.argv[2], 'utf8')), bones = Object.keys(src['19_03'].D), films = {}, turns = [];
const round = (v) => +v.toFixed(4);
for (const [name, [from, to]] of Object.entries(USED)) {
  const it = src[name];
  films[name] = { from, frames: to - from + 1, at: turns.length / 4, leg: round(it.leg), hip: it.hip.slice(from, to + 1).map(round), rest: Object.fromEntries(bones.map((b) => [b, it.rest[b].map(round)])) };
  for (let f = from; f <= to; f++) for (const b of bones) turns.push(...it.D[b][f].map((v) => Math.round(v * 32767)));
}
writeFileSync(new URL('../../shared/players/door/films.ts', import.meta.url), `// Packed by tools/door/pack.mjs. Motions from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), free to use:
// ${Object.keys(USED).join(', ')}. Per film its first frame, the leg's length, the hips' height by frame, the joints at rest; \`TURNS\`: every
// frame's turn of every bone from its rest, four 16-bit numbers each, base64.
export const BONES = ${JSON.stringify(bones)} as const;
export const FILMS = ${JSON.stringify(films)};
export const TURNS = '${Buffer.from(new Int16Array(turns).buffer).toString('base64')}';
`);
