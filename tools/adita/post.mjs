// DO NOT RUN (2026-12-24): host/win/wake/clip.glb and data.ts now hold the new motion of card/adita-motion, made outside this
// repo (Millenials/Ress/Art/Cutscene-M037/adita-motion-v2). This script would write the old motion back.
// M-045: Adiță's post-credits scene. Reads Xer's folder (read-only) and writes to host/win/wake/
//   clip.glb   only the skeleton and the clip PostCredits: the model, its morphs and the scare maps are the ones of
//              shared/adita/tv (tools/adita/pack.mjs), which come from the same files (checked here, bone by bone)
//   audio/     his five lines and the hit, copied as they are: never level the hit
//   data.ts    times, the bill's way, the mouth, the eyes and the scare
// Run: node tools/adita/post.mjs   (needs `npm install` in tools/gltf). SRC=<another copy of the folder with the sounds>
// M-066: the clip comes from his final model (M-067's body, fingers for the new hands), the numbers from M-067's postcredits.json.
// CLIP=<another model> DATA=<another json>
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from '../gltf/linear.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(repo, 'tools', 'gltf', 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { prune } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');

const SRC = process.env.SRC ?? '/Volumes/Xer/Millenials/Ress/Art/Characters/Adita-M045';
const TASKS = join(homedir(), 'Desktop/Brain/Xer/Projects/Millennials/Handoff');
const CLIP = process.env.CLIP ?? join(TASKS, 'Task 66 files/tv/adita.glb'), DATA = process.env.DATA ?? join(TASKS, 'Task 67 files/adita-postcredits/postcredits.json');
const OUT = join(repo, 'host', 'win', 'wake');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
mkdirSync(join(OUT, 'audio'), { recursive: true });

const doc = await io.read(CLIP), root = doc.getRoot();
const model = (await io.read(join(repo, 'shared', 'adita', 'tv', 'adita.glb'))).getRoot();
const bones = new Map(model.listNodes().map((node) => [node.getName(), node]));
for (const node of root.listNodes()) {
  const same = bones.get(node.getName());
  if (!same) {
    // M-067: the turns of bones the packed model does without (the code twists the forearms).
    if (!/Twist\d$/.test(node.getName())) throw new Error(`the packed model has no ${node.getName()}`);
    for (const clip of root.listAnimations()) for (const channel of clip.listChannels()) if (channel.getTargetNode() === node) channel.dispose();
    node.dispose();
    continue;
  }
  // M-067: a file with clips only has no rest pose of its own: the model's.
  if (!root.listMeshes().length) { node.setMatrix(same.getMatrix()); continue; }
  if (!node.getMesh() && node.getMatrix().some((v, i) => Math.abs(v - same.getMatrix()[i]) > 1e-3)) throw new Error(`${node.getName()} rests elsewhere in the packed model`);
}
for (const clip of root.listAnimations()) {
  clip.setName(clip.getName().replace(/^Adita_/, ''));
  if (clip.getName() !== 'PostCredits') { clip.dispose(); continue; }
  for (const channel of clip.listChannels()) {
    if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
  }
}
for (const node of root.listNodes()) node.setMesh(null).setSkin(null);
for (const list of [root.listMeshes(), root.listSkins(), root.listMaterials(), root.listTextures()]) for (const one of list) one.dispose();
for (const extension of root.listExtensionsUsed()) extension.dispose();
await doc.transform(prune({ keepLeaves: true }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(join(OUT, 'clip.glb'), doc);

const data = JSON.parse(readFileSync(DATA, 'utf8')), { events, voice, hit } = data;
const files = [...Object.values(voice).map((v) => v.file), hit.file];
for (const file of files) writeFileSync(join(OUT, file), readFileSync(join(SRC, file)));
/** Frames [from, to) where `list` is 1: one stretch, or this file is not what the game expects. */
const stretch = (list) => {
  const from = list.indexOf(1), to = list.lastIndexOf(1) + 1;
  if (from < 0 || list.slice(from, to).includes(0)) throw new Error('not one stretch');
  return [from, to];
};
const bill = data.bill.slice(0, data.bill.findLastIndex((row, i) => i && row.some((v, k) => v !== data.bill[i - 1][k])) + 1);
const lines = Object.entries(voice).map(([name, v]) => `    ${name.slice(0, 3)}: { file: '${name}', start: ${v.start}, end: ${v.end}, gain: ${v.gain} },`);
writeFileSync(join(OUT, 'data.ts'), `// Made by tools/adita/post.mjs from Xer's postcredits.json: seconds and frames (30 a second) since Adiță starts to wake up.
export const WAKE = {
  seconds: ${data.duration}, fps: ${data.fps},
  steps: ${JSON.stringify(events.steps)},
  voice: {\n${lines.join('\n')}\n  },
  hit: { file: '${hit.file.replace(/^audio\/|\.m4a$/g, '')}', start: ${hit.start}, seconds: ${hit.duration} },
  /** Frames, first and the one after the last. */
  scare: ${JSON.stringify(stretch(data.scare))}, eyesClosed: ${JSON.stringify(stretch(data.eyesClosed))},
} as const;
/** How far his mouth opens. */
export const MOUTH: readonly number[] = ${JSON.stringify(data.mouthOpen.map((v) => +v.toFixed(2)))};
/** The bill in his root's space: x, y, z, then a quaternion. It stays where the last one leaves it. */
export const BILL: readonly (readonly [number, number, number, number, number, number, number])[] = [
${bill.map((row) => '  ' + JSON.stringify(row)).join(',\n')},
];
`);
console.log('clip', (statSync(join(OUT, 'clip.glb')).size / 1e3).toFixed(0), 'kB,', bill.length, 'bill frames, sounds',
  (files.reduce((sum, f) => sum + statSync(join(OUT, f)).size, 0) / 1e3).toFixed(0), 'kB');
