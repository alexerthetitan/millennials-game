// M-049: Bunica on floor 2. Reads the card's folder (read-only) and writes
//   shared/granny/{tv,phone}/granny.glb       body, both heads, the candle's wax, the six clips
//   shared/granny/{tv,phone}/possessed.ktx2   the body's colours while she is possessed (same UVs)
//   shared/granny/audio/*.m4a, shared/granny/video/*.webm   copied as they are (levelled already)
//   shared/granny/clips.ts                    how far her head is turned, 30 times a second of HeadTurn
// KTX2 (Basis), meshopt-compressed, quantized. Never simplify these meshes. The two faces are never blended.
// Run: node tools/granny/pack.mjs   (needs `basisu` and `npm install` in tools/gltf)   SRC=<another copy of the folder>
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from '../gltf/linear.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(repo, 'tools', 'gltf', 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } = require('@gltf-transform/extensions');
const { dedup, mergeDocuments, prune, quantize, reorder, unpartition } = require('@gltf-transform/functions');
const { MeshoptEncoder } = require('meshoptimizer');

const SRC = process.env.SRC ?? join(homedir(), 'Desktop/Brain/Xer/Projects/Millennials/Handoff/Task 49 files');
const OUT = join(repo, 'shared', 'granny');
/** `rdo`: how hard the faces (UASTC: ETC1S leaves blotches on skin, M-031) are squeezed. */
const PROFILES = { tv: { face: 1, body: true }, phone: { face: 1.5, body: false } };
const work = mkdtempSync(join(tmpdir(), 'granny-pack-'));
let n = 0;
function basis(bytes, fine, rdo) {
  const input = join(work, `in${n}.jpg`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, bytes);
  execFileSync('basisu', ['-ktx2', '-mipmap', '-output_file', output,
    ...fine ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', String(rdo)] : ['-comp_level', '2', '-q', '200'], input], { stdio: 'pipe' });
  return readFileSync(output);
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const [profile, { face, body }] of Object.entries(PROFILES)) {
  const dir = join(OUT, profile);
  mkdirSync(dir, { recursive: true });
  const doc = await io.read(join(SRC, 'Bunica_game.glb')), root = doc.getRoot();
  mergeDocuments(doc, await io.read(join(SRC, 'Bunica_candle.glb')));
  // One scene: the candle hangs in her hand from the start.
  const [scene, other] = root.listScenes(), socket = root.listNodes().find((node) => node.getName() === 'CandleAt');
  const candle = doc.createNode('Candle');
  for (const child of other.listChildren()) candle.addChild(child);
  other.dispose();
  socket.addChild(candle);
  root.setDefaultScene(scene);
  await doc.transform(unpartition());
  const count = () => root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
  const triangles = count();
  for (const clip of root.listAnimations()) {
    clip.setName(clip.getName().replace(/^Bunica_/, ''));
    for (const channel of clip.listChannels()) {
      if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
    }
  }
  for (const texture of root.listTextures()) texture.setImage(basis(Buffer.from(texture.getImage()), true, face)).setMimeType('image/ktx2').setURI('');
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(prune({ keepExtras: true, keepLeaves: true, keepAttributes: true }), dedup(), reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(dir, 'granny.glb'), doc);
  if (count() !== triangles) throw new Error(`${triangles} triangles became ${count()}`);
  writeFileSync(join(dir, 'possessed.ktx2'), basis(readFileSync(join(SRC, 'Bunica_body_possessed.jpg')), body, face));
  console.log(profile, triangles, 'triangles,', ['granny.glb', 'possessed.ktx2'].map((f) => (statSync(join(dir, f)).size / 1e6).toFixed(2) + ' MB').join(' + '));
}
for (const [folder, end] of [['audio', '.m4a'], ['video', '.webm']]) {
  mkdirSync(join(OUT, folder), { recursive: true });
  for (const file of readdirSync(SRC).filter((f) => f.endsWith(end))) writeFileSync(join(OUT, folder, file.replace('bunica-', '')), readFileSync(join(SRC, file)));
}
rmSync(work, { recursive: true, force: true });
