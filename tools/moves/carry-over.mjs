// After a join in which both sides packed clips into the same file: lays the named clips of one file onto another.
// Run: node tools/moves/carry-over.mjs FROM.glb INTO.glb Clip [Clip ...]   (needs `npm install` in tools/gltf, or GLTF=<that folder>)
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [from, into, ...names] = process.argv.slice(2), source = (await io.read(from)).getRoot(), doc = await io.read(into), root = doc.getRoot(), buffer = root.listBuffers()[0];
for (const name of names) {
  const clip = source.listAnimations().find((a) => a.getName() === name);
  if (!clip) throw new Error(`no ${name} in ${from}`);
  for (const old of root.listAnimations()) if (old.getName() === name) { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
  const made = doc.createAnimation(name), copies = new Map();
  const copy = (a) => copies.get(a) ?? copies.set(a, doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buffer)).get(a);
  for (const channel of clip.listChannels()) {
    const bone = channel.getTargetNode().getName(), node = root.listNodes().find((n) => n.getName() === bone), s = channel.getSampler();
    if (!node) throw new Error(`no bone ${bone} in ${into}`);
    const sampler = doc.createAnimationSampler().setInput(copy(s.getInput())).setOutput(copy(s.getOutput())).setInterpolation(s.getInterpolation());
    made.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(channel.getTargetPath()).setSampler(sampler));
  }
}
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(into, doc);
console.log(into, names.join(' '), Math.round(statSync(into).size / 1024) + ' KB', root.listAnimations().length + ' clips');
