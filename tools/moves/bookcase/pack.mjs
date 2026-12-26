// M-145: the bookcase's chase as the players' and Sebi's clips. What the clip of M-128 showed (docs/cards/M-128-biblioteca-clip.ts.txt, its films
// are CMU motion capture, free to use) is drawn in the running game for each of the four (inpage.ts, items.ts: a page of the dev server), and both
// bodies are read off it, 30 a second, into <who>.json; this packs those: node tools/moves/bookcase/pack.mjs FOLDER (needs `npm install` in tools/gltf).
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const repo = new URL('../../../', import.meta.url).pathname, from = process.argv[2];
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { Document, NodeIO } = require('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions'), { dedup, resample } = require('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), FPS = 30, WHO = ['alex', 'rada', 'marica', 'klax'].filter((who) => existsSync(join(from, who + '.json')));
const got = Object.fromEntries(WHO.map((who) => [who, JSON.parse(readFileSync(join(from, who + '.json'), 'utf8'))]));
// Nobody through the floor and nobody in the air: a body laid on wrongly showed itself only here.
for (const who of WHO) for (const [body, clips] of [[who, got[who].K], ['sebi', got[who].S]]) for (const [name, { hips }] of Object.entries(clips)) for (const [, y] of hips) if (!(y > .15 && y < 1.15)) throw new Error(`${who}.json: ${body} in ${name}: hips at ${y} m`);
/** `clips`: [name, { hips, q }]. */
async function write(file, clips) {
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene(), nodes = new Map(), times = new Map();
  const node = (name) => { if (!nodes.has(name)) { const n = doc.createNode(name); nodes.set(name, n); scene.addChild(n); } return nodes.get(name); };
  for (const [name, { hips, q }] of clips) {
    const made = doc.createAnimation(name), n = hips.length;
    if (!times.has(n)) times.set(n, doc.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: n }, (_, i) => i / FPS)).setBuffer(buffer));
    const add = (bone, what, type, array) => { const s = doc.createAnimationSampler().setInput(times.get(n)).setOutput(doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)); made.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node(bone)).setTargetPath(what).setSampler(s)); };
    add('Hips', 'translation', 'VEC3', Float32Array.from(hips.flat()));
    for (const [bone, list] of Object.entries(q)) {
      let last;
      add(bone, 'rotation', 'VEC4', Float32Array.from(list.flatMap((v) => { const size = Math.hypot(...v), dot = last ? v.reduce((a, x, i) => a + x * last[i], 0) : 1; last = v.map((x) => x / size * (dot < 0 ? -1 : 1)); return last; })));
    }
  }
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 4e-4 }), dedup());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(repo, file), doc);
  console.log(file, Math.round(statSync(join(repo, file)).size / 1024) + ' KB', clips.map(([name]) => name).join(' '));
}
mkdirSync(join(repo, 'shared/act3/moves'), { recursive: true });
for (const who of WHO) await write(`shared/act3/moves/${who}.glb`, Object.entries(got[who].K).map(([name, clip]) => ['Book' + name, clip]));
const { Drag, Pair, ...same } = got.klax.S;
await write('shared/act3/moves/sebi.glb', [...Object.entries(same).map(([name, clip]) => ['Book' + name, clip]), ...WHO.flatMap((who) => [['BookDrag_' + who, got[who].S.Drag], ['BookPair_' + who, got[who].S.Pair]])]);
const row = (list, digits) => `[${list.map((v) => +v.toFixed(digits)).join(', ')}]`, { props } = got.klax;
writeFileSync(join(repo, 'shared/act3/tracks.ts'), `// Written by tools/moves/bookcase/pack.mjs: degrees the case leans, and radians the gaming room's door stands open, 30 a second.
export const TILTS = {
${['Falls', 'Out', 'Shut'].map((name) => `  ${name}: ${row(props[name].map(([tilt]) => tilt), 2)},`).join('\n')}
} as const;
export const LEAF: readonly number[] = ${row(props.Shut.map(([, angle]) => Math.abs(angle)), 4)};
`);
