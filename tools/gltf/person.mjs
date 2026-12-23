// M-066: what tools/adita/pack.mjs and tools/granny/pack.mjs do alike with a character of "Task 66 files". Every triangle and
// shape comes out as it went in: never simplify, decimate or weld these meshes, least of all Hands_B.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from './linear.mjs';

const require = createRequire(import.meta.url);
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, KHRTextureBasisu } = require('@gltf-transform/extensions');
const { dedup, meshopt, prune, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');

export const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Xer's folder (read-only): tv/ and phone/, each with the models and the pictures of their second looks. */
export const TASK = process.env.SRC ?? join(homedir(), 'Desktop/Brain/Xer/Projects/Millennials/Handoff/Task 66 files');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const work = mkdtempSync(join(tmpdir(), 'person-pack-'));
process.on('exit', () => rmSync(work, { recursive: true, force: true }));
let n = 0;
/** One picture → KTX2, mipmapped. `kind`: 'colour' (sRGB, ETC1S), 'face' (sRGB, UASTC: ETC1S leaves blotches on skin, M-031),
 *  'normal' or 'data' (roughness), both linear. `most`: its longest side. */
export function basis(bytes, [w, h], kind = 'colour', most = 4096, rdo = 1.5) {
  const input = join(work, `in${n}.${bytes[0] === 0x89 ? 'png' : 'jpg'}`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, bytes);
  const scale = Math.min(1, most / Math.max(w, h)), four = (v) => String(Math.max(4, Math.round(v * scale / 4) * 4));
  execFileSync('basisu', ['-ktx2', '-mipmap', '-resample', four(w), four(h), '-output_file', output,
    ...kind === 'face' ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', String(rdo)] : ['-comp_level', '2', '-q', '200'],
    ...kind === 'normal' || kind === 'data' ? ['-linear'] : [], ...kind === 'normal' ? ['-normal_map'] : [], input], { stdio: 'pipe' });
  return readFileSync(output);
}
/** What must come out as it went in. */
const count = (root) => JSON.stringify([root.listMeshes().map((mesh) => mesh.listPrimitives().map((p) =>
  `${p.getMaterial().getName()}:${p.getIndices().getCount() / 3}:${p.listTargets().length}`).join('+')).sort(), root.listSkins()[0].listJoints().length]);

/** The clips `keep` (without `prefix`), and of their tracks the ones that say something. `twists`: false where the code turns
 *  the twist bones (driver.ts). */
export function clips(doc, { prefix, keep, twists }) {
  const root = doc.getRoot();
  for (const clip of root.listAnimations()) {
    clip.setName(clip.getName().replace(prefix, ''));
    const name = clip.getName(), hand = /^Hand.+_([LR])$/.exec(name)?.[1];
    if (!keep.includes(name)) { for (const sampler of clip.listSamplers()) sampler.dispose(); clip.dispose(); continue; }
    for (const channel of clip.listChannels()) {
      if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
      const node = channel.getTargetNode(), path = channel.getTargetPath(), bone = node.getName(), out = channel.getSampler().getOutput();
      const rest = path === 'scale' ? node.getScale() : node.getTranslation(), at = [];
      let still = path !== 'rotation';
      for (let i = 0; still && i < out.getCount(); i++) still = out.getElement(i, at).every((v, k) => Math.abs(v - rest[k]) < 1e-4);
      const finger = /^(Left|Right)(Index|Middle|Ring|Little|Thumb)/.exec(bone);
      if (still || !twists && /Twist2?$/.test(bone) || hand && finger?.[1][0] !== hand) channel.dispose();
    }
    // A sampler without its channel would stay in the file, keys and all.
    const used = new Set(clip.listChannels().map((channel) => channel.getSampler()));
    for (const sampler of clip.listSamplers()) if (!used.has(sampler)) sampler.dispose();
  }
  const names = root.listAnimations().map((clip) => clip.getName()), missing = keep.filter((name) => !names.includes(name));
  if (missing.length) throw new Error(`no ${missing}`);
}
/** Pictures to KTX2 and the file written. `size(material, kind)`: the longest side of that picture. */
export async function write(doc, file, size, rdo) {
  const root = doc.getRoot(), before = count(root), how = new Map();
  // The specular strength would make a physical material, a second and dearer shader; hair keeps its weak highlight as roughness.
  for (const extension of root.listExtensionsUsed()) if (extension.extensionName === 'KHR_materials_specular') extension.dispose();
  for (const m of root.listMaterials()) {
    if (/Hair/.test(m.getName())) m.setRoughnessFactor(.9);
    for (const [texture, kind] of [[m.getNormalTexture(), 'normal'], [m.getMetallicRoughnessTexture(), 'data'], [m.getBaseColorTexture(), /_Face$/.test(m.getName()) ? 'face' : 'colour']]) {
      if (texture) how.set(texture, [kind, size(m.getName(), kind)]);
    }
  }
  for (const texture of root.listTextures()) {
    if (!how.has(texture)) { texture.dispose(); continue; }
    texture.setImage(basis(Buffer.from(texture.getImage()), texture.getSize(), ...how.get(texture), rdo)).setMimeType('image/ktx2').setURI('');
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-4 }), prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
    dedup({ propertyTypes: ['Accessor', 'Texture'] }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  if (count(root) !== before) throw new Error(`${file}: the model changed\n${before}\n${count(root)}`);
  await io.write(file, doc);
  const pictures = root.listTextures().map((t) => `${root.listMaterials().find((m) => [m.getBaseColorTexture(), m.getNormalTexture(), m.getMetallicRoughnessTexture()].includes(t))?.getName().slice(0, 24)} ${(t.getImage().length / 1e3).toFixed(0)}`);
  console.log(file.replace(repo + '/', ''), (statSync(file).size / 1e6).toFixed(2), 'MB;', pictures.join(', '));
}
