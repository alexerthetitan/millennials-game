// M-126: adds the saxophone's clips to the moves the game has: PlaySax (tools/sax/play.ts) for the four players, Sebi's two dances (tools/sax/dance.ts). Run it again
// after tools/moves/pack.mjs, which writes those files from the start.
//   node tools/sax/pack.mjs CLIPS_FOLDER     (GLTF=<folder with tools/gltf's node_modules>)
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions'), { dedup, prune, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [clips] = process.argv.slice(2), TWIST = /Twist2?$/;

/** Only the keys that count: the ones left give every other to .05 degrees (.1 mm). */
function thin(times, values) {
  const size = values.length / times.length, keep = [0];
  for (let from = 0, to = 2; to < times.length; to++) {
    let good = true;
    for (let i = from + 1; i < to && good; i++) { const k = (times[i] - times[from]) / (times[to] - times[from]); for (let c = 0; c < size; c++) if (Math.abs(values[from * size + c] * (1 - k) + values[to * size + c] * k - values[i * size + c]) > (size === 4 ? 4e-4 : 1e-4)) good = false; }
    if (!good) keep.push(from = to - 1);
  }
  keep.push(times.length - 1);
  return [keep.map((i) => times[i]), keep.flatMap((i) => values.slice(i * size, i * size + size))];
}

/** `add(put)`: put(clip name, bone, path, times, values) for every track. */
async function into(file, names, add) {
  const doc = await io.read(join(repo, file)), root = doc.getRoot(), buffer = root.listBuffers()[0], nodes = new Map(root.listNodes().map((n) => [n.getName(), n]));
  for (const old of root.listAnimations()) if (names.includes(old.getName())) { 
    const samplers = old.listSamplers(), keys = new Set(samplers.flatMap((it) => [it.getInput(), it.getOutput()]));
    for (const it of samplers) it.dispose();
    old.dispose();
    // Clips share their times: only what no other clip still reads.
    for (const it of keys) if (!it.listParents().some((user) => user.propertyType === 'AnimationSampler')) it.dispose();
  }
  const made = new Map();
  add((name, bone, path, allTimes, allValues) => {
    const node = nodes.get(bone);
    if (!node || TWIST.test(bone)) return;
    const [times, values] = thin(allTimes, allValues);
    if (!made.has(name)) made.set(name, doc.createAnimation(name));
    const sampler = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(times)).setBuffer(buffer))
      .setOutput(doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(Float32Array.from(values)).setBuffer(buffer));
    made.get(name).addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  });
  const tracks = root.listAnimations().map((clip) => clip.listChannels().length);
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-5 }), dedup(), prune({ keepLeaves: true }));
  if (root.listAnimations().some((clip, i) => clip.listChannels().length !== tracks[i])) throw new Error(`${file}: a track is gone`);
  if (!root.listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const was = statSync(join(repo, file)).size;
  await io.write(join(repo, file), doc);
  console.log(file, (was / 1e3).toFixed(0), '→', (statSync(join(repo, file)).size / 1e3).toFixed(0), 'KB', root.listAnimations().map((c) => `${c.getName()}:${c.listChannels().length}`).join(' '));
}
for (const who of ['klax', 'alex', 'rada', 'marica']) {
  const { fps, frames, bones, hips } = JSON.parse(readFileSync(join(clips, who + '.json'), 'utf8')), times = Array.from({ length: frames }, (_, i) => i / fps);
  await into(`shared/players/moves/${who}.glb`, ['PlaySax'], (put) => { for (const bone in bones) put('PlaySax', bone, 'rotation', times, bones[bone]); put('PlaySax', 'Hips', 'translation', times, hips); });
}
const his = JSON.parse(readFileSync(join(clips, 'sebi.json'), 'utf8')).clips;
await into('shared/sebi/moves.glb', Object.keys(his), (put) => {
  for (const [name, { times, bones, hips }] of Object.entries(his)) { for (const bone in bones) put(name, bone, 'rotation', times, bones[bone]); put(name, 'Hips', 'translation', times, hips); }
});
