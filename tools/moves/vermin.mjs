// M-129: the players' clips for the washing machine (WasherOpen, WasherSearch, WasherBack) and the cockroaches (Brush, BrushEnd), into
// shared/players/moves/<who>.glb. Filmed motion (washing machine: CMU 23_03, 77_06, 76_03, 79_73; cockroaches: 15_05, 76_11), already fitted to each body, hands on the surface, by the
// card's trial (logs/m129, MODE=bake), which leaves <who>-<clip>.baked.json: { fps, f: [{ q: { bone: [x, y, z, w] }, hips: [x, y, z] }] }.
// The cockroaches' ways over each body (<who>-ways.baked.json) go together into shared/vermin/ways.json.
// Run after pack.mjs and tug.mjs: SRC=<folder with the .baked.json> node tools/moves/vermin.mjs [who ...]   (needs `npm install` in tools/gltf)
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(repo, 'tools', 'gltf', 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { prune, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const SRC = process.env.SRC ?? join(repo, 'logs/m129/motion'), asked = process.argv.slice(2);

for (const who of asked.length ? asked : ['alex', 'rada', 'marica', 'klax']) {
  const file = join(repo, `shared/players/moves/${who}.glb`), doc = await io.read(file), root = doc.getRoot(), buffer = root.listBuffers()[0], said = [];
  for (const name of ['WasherOpen', 'WasherSearch', 'WasherBack', 'Brush', 'BrushEnd']) {
    const from = join(SRC, `${who}-${name}.baked.json`);
    if (!existsSync(from)) throw new Error(`no ${from}`);
    const { fps, f } = JSON.parse(readFileSync(from, 'utf8'));
    for (const old of root.listAnimations()) if (old.getName() === name) { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
    const made = doc.createAnimation(name), input = doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(f, (_, i) => i / fps)).setBuffer(buffer);
    const add = (node, what, type, array) => {
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(array).setBuffer(buffer));
      made.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(what).setSampler(sampler));
    };
    let bones = 0;
    for (const bone of Object.keys(f[0].q)) {
      const node = root.listNodes().find((x) => x.getName() === bone);
      if (!node) continue;
      const all = new Float32Array(f.length * 4);
      f.forEach(({ q }, i) => {
        const near = i ? q[bone].reduce((sum, v, k) => sum + v * all[i * 4 - 4 + k], 0) : 1, long = Math.hypot(...q[bone]);
        q[bone].forEach((v, k) => { all[i * 4 + k] = (near < 0 ? -v : v) / long; });
      });
      add(node, 'rotation', 'VEC4', all);
      bones++;
    }
    add(root.listNodes().find((x) => x.getName() === 'Hips'), 'translation', 'VEC3', Float32Array.from(f.flatMap(({ hips }) => hips)));
    said.push(`${name} ${bones} bones ${f.length} frames`);
  }
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-5 }), prune({ keepLeaves: true }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(file, doc);
  console.log(who, said.join(' · '), Math.round(statSync(file).size / 1024) + ' KB');
}
const ways = Object.fromEntries(['alex', 'rada', 'marica', 'klax'].map((who) => [who, JSON.parse(readFileSync(join(SRC, `${who}-ways.baked.json`), 'utf8'))]));
writeFileSync(join(repo, 'shared/vermin/ways.json'), JSON.stringify(ways, (_, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
console.log('ways', Object.entries(ways).map(([who, all]) => `${who} ${all.length}`).join(' · '));
