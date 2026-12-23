// M-067: the new body motion, clips only (a skeleton, no mesh), the same file for the TV and the phones. A clip here takes the place of
// the one with the same name in the model's own file; the rest are new. The clips are fitted to each body: never stretch them.
//   shared/players/moves/<id>.glb, shared/sebi/moves.glb, shared/adita/moves.glb, shared/granny/moves.glb
// The players' Sprint is the old one, from their models of M-071 (the game had left it out).
// The ear walk and the hammer are the later ones of M-072, not those in the M-067 files. Left out: Adiță's walk and post-credits
// (tools/adita/post.mjs makes those).
// Run: node tools/moves/pack.mjs [id ...]   (needs `npm install` in tools/gltf). SRC=<folder with <Name>.glb> to read another copy.
import { createRequire } from 'node:module';
import { mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from '../gltf/linear.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(repo, 'tools', 'gltf', 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { dedup, prune, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');

const SRC = process.env.SRC ?? join(homedir(), 'Desktop/Brain/Xer/Projects/Millennials/Handoff/Task 67 files/clips');
/** M-072: the ear walk and the hammer. */
const EAR = process.env.EAR ?? join(homedir(), 'Desktop/Brain/Xer/Projects/Millennials/Handoff/Task 72 files/clips');
/** The players' models, for their Sprint. */
const MODELS = process.env.MODELS ?? '/Volumes/Xer/Millenials/Ress/Art/Characters/Players-M071/phone';
const player = (name) => ({ from: name, more: [[join(MODELS, `${name.toLowerCase()}.glb`), 'Sprint'], ...['EarWalk', 'Hammer'].map((clip) => [join(EAR, `${name}_ear_hammer.glb`), clip])], to: `shared/players/moves/${name.toLowerCase()}.glb`, skip: /^(EarWalk|Hammer)$/ });
const FILES = {
  klax: player('Klax'), alex: player('Alex'), rada: player('Rada'), marica: player('Marica'),
  sebi: { from: 'Sebi', to: 'shared/sebi/moves.glb', skip: /^Ear_/, more: ['Klax', 'Alex', 'Rada', 'Marica'].map((name) => [join(EAR, 'Sebi_ear.glb'), `Ear_${name}`]) },
  adita: { from: 'Adita', to: 'shared/adita/moves.glb', prefix: /^Adita_/, skip: /^(Walk|PostCredits)$/ },
  granny: { from: 'Bunica', to: 'shared/granny/moves.glb', prefix: /^Bunica_/ },
};
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const wanted = process.argv.slice(2);
/** Another file's clip onto these bones, by name. */
async function borrow(doc, file, name) {
  const root = doc.getRoot(), nodes = new Map(root.listNodes().map((node) => [node.getName(), node])), buffer = root.listBuffers()[0];
  const source = (await io.read(file)).getRoot().listAnimations().find((clip) => clip.getName().replace(/^(Klax|Alex|Rada|Marica)_/, '') === name);
  if (!source) throw new Error(`${file}: no ${name}`);
  const clip = doc.createAnimation(name), copy = (from) => doc.createAccessor().setType(from.getType()).setNormalized(from.getNormalized()).setArray(from.getArray().slice()).setBuffer(buffer);
  for (const channel of source.listChannels()) {
    const bone = channel.getTargetNode().getName(), path = channel.getTargetPath(), node = nodes.get(bone);
    if (path === 'scale' || path === 'translation' && bone !== 'Hips' || !node) continue;
    const from = channel.getSampler(), sampler = doc.createAnimationSampler().setInterpolation(from.getInterpolation()).setInput(copy(from.getInput())).setOutput(copy(from.getOutput()));
    clip.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  }
}
for (const [id, { from, to, prefix, skip, more = [] }] of Object.entries(FILES)) {
  if (wanted.length && !wanted.includes(id)) continue;
  const doc = await io.read(join(SRC, `${from}.glb`)), root = doc.getRoot();
  const own = new Set(root.listAnimations());
  for (const [file, name] of more) await borrow(doc, file, name);
  for (const clip of root.listAnimations()) {
    if (prefix) clip.setName(clip.getName().replace(prefix, ''));
    const out = own.has(clip) && skip?.test(clip.getName());
    for (const channel of clip.listChannels()) {
      // The twist bones are driver.ts's.
      if (out || /Twist2?$/.test(channel.getTargetNode().getName())) { channel.dispose(); continue; }
      if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
    }
    const used = new Set(clip.listChannels().map((channel) => channel.getSampler()));
    for (const sampler of clip.listSamplers()) if (!used.has(sampler)) sampler.dispose();
    if (out) clip.dispose();
  }
  const clips = root.listAnimations(), tracks = clips.map((clip) => clip.listChannels().length);
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-5 }), dedup(), prune({ keepLeaves: true }));
  // A still bone keeps its track: without one it would do what another clip does.
  if (clips.some((clip, i) => clip.listChannels().length !== tracks[i])) throw new Error(`${id}: a track is gone`);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const file = join(repo, to);
  mkdirSync(dirname(file), { recursive: true });
  await io.write(file, doc);
  console.log(id, clips.length, 'clips,', (statSync(file).size / 1e3).toFixed(0), 'KB:', clips.map((clip) => clip.getName()).join(' '));
}
