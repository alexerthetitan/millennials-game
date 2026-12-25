// M-126: adds the saxophone's clips to the moves the game has: PlaySax (tools/sax/play.ts) for the four players, Sebi's two dances. Run it again
// after tools/moves/pack.mjs, which writes those files from the start.
//   node tools/sax/pack.mjs CLIPS_FOLDER DANCES.glb     (GLTF=<folder with tools/gltf's node_modules>)
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from '../gltf/linear.mjs';
const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions'), { dedup, prune, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [clips, dances] = process.argv.slice(2), TWIST = /Twist2?$/;

/** `add(put)`: put(clip name, bone, path, times, values) for every track. */
async function into(file, names, add) {
  const doc = await io.read(join(repo, file)), root = doc.getRoot(), buffer = root.listBuffers()[0], nodes = new Map(root.listNodes().map((n) => [n.getName(), n]));
  for (const old of root.listAnimations()) if (names.includes(old.getName())) old.dispose();
  const made = new Map();
  add((name, bone, path, times, values) => {
    const node = nodes.get(bone);
    if (!node || TWIST.test(bone)) return;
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
const his = await io.read(dances);
await into('shared/sebi/moves.glb', ['DanceCalus', 'DanceCalusKick'], (put) => {
  for (const clip of his.getRoot().listAnimations()) for (const channel of clip.listChannels()) {
    const path = channel.getTargetPath(), bone = channel.getTargetNode().getName(), sampler = channel.getSampler();
    if (path === 'scale' || path === 'translation' && bone !== 'Hips') continue;
    if (sampler.getInterpolation() === 'CUBICSPLINE') linear(his, sampler, path === 'rotation');
    const read = (accessor) => Array.from({ length: accessor.getCount() }, (_, i) => accessor.getElement(i, [])).flat();
    put(clip.getName(), bone, path, read(sampler.getInput()), read(sampler.getOutput()));
  }
});
