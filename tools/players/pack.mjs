// M-037, M-038, M-060: the players' models (and Adiță, passed out, for the TV). Reads Xer's exports (read-only) and writes
//   shared/players/tv/<id>.glb      body map 2048 (Alex, Rada 1920), face 1024 (the win scene's close-ups are drawn from these too), and a
//                                   192 px glow map per material: their own colours with black lifted and white held
//                                   down, for the night cameras (its strength is 0 in the file, the round sets it)
//   shared/players/phone/<id>.glb   every map 512
//   shared/players/slap/<id>.glb    M-058: the slaps, clips only (skeleton, no mesh), the same file for the TV and the phones;
//                                   and table.ts, the numbers of slaps.json
//   shared/players/catch/<id>.glb, shared/sebi/catch.glb   M-061: Sebi's slap when he catches somebody, packed the same way (his own from
//                                   Sebi-M070-final, for his longer arms); table.ts: catch.json
// KTX2 (Basis), meshopt-compressed, quantized; every clip kept; no scale changed.
// Never simplify these meshes (gltf-transform / meshopt `simplify`): it opens holes in the shirts. They were reduced in
// Blender already. The round and the win scene use the same files (shared/players/models.ts).
// Run: node tools/players/pack.mjs [tv|phone|slap|catch] [id ...]   (needs `basisu`, `ffmpeg` and `npm install` in tools/gltf, like tools/gltf/pack.mjs)
// SRC=<folder with Characters/ and Cutscene-M037/> to read another copy.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from '../gltf/linear.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const require = createRequire(join(repo, 'tools', 'gltf', 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } = require('@gltf-transform/extensions');
const { dedup, prune, quantize, reorder, resample } = require('@gltf-transform/functions');
const { MeshoptEncoder } = require('meshoptimizer');

const SRC = process.env.SRC ?? '/Volumes/Xer/Millenials/Ress/Art';
const wanted = process.argv.slice(2);
const profile = ['phone', 'slap', 'catch'].includes(wanted[0]) ? wanted[0] : 'tv';
if (['tv', 'phone', 'slap', 'catch'].includes(wanted[0])) wanted.shift();
const phone = profile === 'phone';
const OUT = process.env.OUT ?? join(repo, 'shared', 'players', profile);
const player = (id) => join(SRC, 'Characters', 'Players-M060', `${id}_${profile}.glb`);
const FILES = { klax: player('klax'), alex: player('alex'), rada: player('rada'), marica: player('marica'),
  ...phone ? {} : { adita: join(SRC, 'Cutscene-M037', 'models', 'Adita_PassedOut.glb') } };
/** Colour maps: longest side. A face is UASTC (ETC1S leaves blue-grey blotches on skin, M-031), on the TV at half the size. */
const COLOUR = Number(process.env.COLOUR ?? (phone ? 512 : 2048)), FACE = Number(process.env.FACE ?? (phone ? 512 : 1024));
/** M-060: at most 2.5 MB each on the TV; these two were just over it, so their body map is a little smaller (never the face). */
const SMALLER = phone ? {} : { alex: 1920, rada: 1920 };

const work = mkdtempSync(join(tmpdir(), 'players-pack-'));
let n = 0;
/** The night cameras' map: a black shirt and a white hat a few steps apart instead of a hundred, the hue kept. */
function glow(texture) {
  const size = 192, input = join(work, `glow${n}.${texture.getMimeType() === 'image/png' ? 'png' : 'jpg'}`), output = join(work, `glow${n++}-out.png`);
  writeFileSync(input, Buffer.from(texture.getImage()));
  const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgb24'], area = `scale=${size}:${size}:flags=area`;
  const pixels = execFileSync('ffmpeg', ['-v', 'error', '-i', input, '-vf', area, ...raw, '-'], { maxBuffer: 1 << 24 });
  const linear = (v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const srgb = (v) => Math.round(255 * Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));
  for (let i = 0; i < pixels.length; i += 3) {
    const c = [0, 1, 2].map((k) => linear(pixels[i + k]) + .03), l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
    c.forEach((v, k) => { pixels[i + k] = srgb(v / l * l ** .45); });
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...raw, '-s', `${size}x${size}`, '-i', '-', output], { input: pixels });
  return readFileSync(output);
}
function basis(texture, face, id) {
  const ext = texture.getMimeType() === 'image/png' ? 'png' : 'jpg';
  const input = join(work, `in${n}.${ext}`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, Buffer.from(texture.getImage()));
  const [w, h] = texture.getSize(), scale = Math.min(1, (face ? FACE : Math.min(COLOUR, SMALLER[id] ?? COLOUR)) / Math.max(w, h));
  const four = (v) => String(Math.max(4, Math.round(v * scale / 4) * 4));
  execFileSync('basisu', ['-ktx2', '-mipmap', '-resample', four(w), four(h), '-output_file', output,
    ...face ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1'] : ['-comp_level', '2', '-q', '230'], input], { stdio: 'pipe' });
  texture.setImage(readFileSync(output)).setMimeType('image/ktx2').setURI('');
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
mkdirSync(OUT, { recursive: true });
/** M-058. Every bone keeps its track, the still ones too: without one it would fall back to the rest pose. */
async function clipsOnly(id, file, out, want) {
  const doc = await io.read(file), root = doc.getRoot();
  const clips = root.listAnimations(), names = clips.map((clip) => clip.getName()).sort().join();
  if (names !== [...want].sort().join()) throw new Error(`${id}: ${names}`);
  for (const clip of clips) for (const channel of clip.listChannels()) {
    if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
  }
  const tracks = clips.map((clip) => clip.listChannels().length);
  await doc.transform(resample({ tolerance: 1e-6 }), dedup(), prune({ keepLeaves: true }));
  if (clips.some((clip, i) => clip.listChannels().length !== tracks[i])) throw new Error(`${id}: a track is gone`);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(out, doc);
  console.log(profile, id, clips.length, 'clips,', tracks[0], 'tracks,', (statSync(out).size / 1e6).toFixed(3), 'MB');
}
async function slaps() {
  const from = join(SRC, 'Characters', 'Slaps-M058'), ids = ['alex', 'rada', 'marica', 'klax'];
  const { start, hit, end, distance } = JSON.parse(readFileSync(join(from, 'slaps.json'), 'utf8'));
  for (const id of ids) {
    if (wanted.length && !wanted.includes(id)) continue;
    await clipsOnly(id, join(from, `${id}_slap.glb`), join(OUT, `${id}.glb`),
      ['SlapFaceHit', 'SlapBackHit', ...ids.filter((o) => o !== id).flatMap((o) => [`SlapFace_${o}`, `SlapBack_${o}`])]);
  }
  const rows = (side) => Object.entries(distance[side]).map(([by, to]) => `    ${by}: { ${Object.entries(to).map(([who, d]) => `${who}: ${d}`).join(', ')} },`).join('\n');
  writeFileSync(join(OUT, 'table.ts'), `// M-058, written by tools/players/pack.mjs slap (slaps.json): the slaps' clock in clip seconds, and how far apart the two stand,
// in metres: distance[side][slapper][slapped].
import type { Character } from '../../constants.ts';

export type SlapSide = 'face' | 'back';
type Pairs = { readonly [by in Character]: { readonly [to in Character]?: number } };
export const SLAP_CLIP: { readonly start: number; readonly hit: number; readonly end: number; readonly distance: { readonly [side in SlapSide]: Pairs } } = {
  start: ${start}, hit: ${hit}, end: ${end},
  distance: { face: {
${rows('face')}
  }, back: {
${rows('back')}
  } },
};
`);
}
/** M-061. */
async function catches() {
  const from = join(SRC, 'Characters', 'CatchSlap-M061'), ids = ['alex', 'rada', 'marica', 'klax'];
  const { start, hit, end, distance } = JSON.parse(readFileSync(join(from, 'catch.json'), 'utf8'));
  for (const id of ['sebi', ...ids]) {
    if (wanted.length && !wanted.includes(id)) continue;
    await clipsOnly(id, id === 'sebi' ? join(SRC, 'Characters', 'Sebi-M070-final', 'contact-clips', 'sebi_catch.glb') : join(from, `${id}_catch.glb`), id === 'sebi' ? join(repo, 'shared', 'sebi', 'catch.glb') : join(OUT, `${id}.glb`),
      id === 'sebi' ? ids.map((who) => `CatchSlap_${who}`) : ['CatchSlapHit']);
  }
  writeFileSync(join(OUT, 'table.ts'), `// M-061, written by tools/players/pack.mjs catch (catch.json): the clock of Sebi's slap in clip seconds, and how far in front of
// him each of them stands, in metres, their back to him.
import type { Character } from '../../constants.ts';

export const CATCH_CLIP: { readonly start: number; readonly hit: number; readonly end: number; readonly distance: { readonly [who in Character]: number } } = {
  start: ${start}, hit: ${hit}, end: ${end},
  distance: { ${ids.map((who) => `${who}: ${distance[who]}`).join(', ')} },
};
`);
}
if (profile === 'slap') await slaps();
else if (profile === 'catch') await catches();
else for (const [id, file] of Object.entries(FILES)) {
  if (wanted.length && !wanted.includes(id)) continue;
  const doc = await io.read(file);
  const root = doc.getRoot();
  // One name per clip for everybody ("Adita_PassedOut" → "PassedOut").
  for (const clip of root.listAnimations()) clip.setName(clip.getName().replace(/^Adita_/, ''));
  for (const clip of root.listAnimations()) for (const channel of clip.listChannels()) {
    if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
  }
  // Each player's head is a mesh of its own and starts at the neck (M-060: Marică's too); Adiță's (seen from above, a
  // bill on it) is not one.
  const faces = new Set();
  let triangles = 0;
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    triangles += p.getIndices().getCount() / 3;
    if (id !== 'adita' && p.getAttribute('POSITION').getMin([])[1] > 1.2 && mesh.getName() !== 'hat') faces.add(p.getMaterial()?.getBaseColorTexture());
  }
  // Adiță's hair: a weaker highlight as roughness, not as the one physical material of the scene (a shader of its own).
  for (const m of root.listMaterials()) if (m.getExtension('KHR_materials_specular')) m.setExtension('KHR_materials_specular', null).setRoughnessFactor(.88);
  if (!phone && id !== 'adita') for (const m of root.listMaterials()) {
    const colour = m.getBaseColorTexture();
    if (colour) m.setEmissiveTexture(doc.createTexture(colour.getName() + '_glow').setImage(glow(colour)).setMimeType('image/png'));
  }
  for (const texture of root.listTextures()) basis(texture, faces.has(texture), id);
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(prune(), dedup(), reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const out = join(OUT, `${id}.glb`);
  await io.write(out, doc);
  let after = 0;
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) after += p.getIndices().getCount() / 3;
  if (after !== triangles) throw new Error(`${id}: ${triangles} triangles became ${after}`);
  console.log(profile, id, triangles, 'triangles,', root.listAnimations().length, 'clips,', faces.size, 'face maps,', (statSync(out).size / 1e6).toFixed(2), 'MB');
}
rmSync(work, { recursive: true, force: true });
