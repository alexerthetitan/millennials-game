// M-037, M-038: the players' models (and Adiță, passed out, for the TV). Reads Xer's exports (read-only) and writes
//   shared/players/tv/<id>.glb      body map 2048, face 1024 (the win scene's close-ups are drawn from these too), and a
//                                   192 px glow map per material: their own colours with black lifted and white held
//                                   down, for the night cameras (its strength is 0 in the file, the round sets it)
//   shared/players/phone/<id>.glb   every map 512
// KTX2 (Basis), meshopt-compressed, quantized; every clip kept; no scale changed.
// Never simplify these meshes (gltf-transform / meshopt `simplify`): it opens holes in the shirts. They were reduced in
// Blender already. The round and the win scene use the same files (shared/players/models.ts).
// Run: node tools/players/pack.mjs [tv|phone] [id ...]   (needs `basisu`, `ffmpeg` and `npm install` in tools/gltf, like tools/gltf/pack.mjs)
// SRC=<folder with Characters/ and Cutscene-M037/> to read another copy.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const require = createRequire(join(repo, 'tools', 'gltf', 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } = require('@gltf-transform/extensions');
const { dedup, prune, quantize, reorder } = require('@gltf-transform/functions');
const { MeshoptEncoder } = require('meshoptimizer');

const SRC = process.env.SRC ?? '/Volumes/Xer/Millenials/Ress/Art';
const wanted = process.argv.slice(2);
const profile = wanted[0] === 'phone' ? 'phone' : 'tv';
if (['tv', 'phone'].includes(wanted[0])) wanted.shift();
const phone = profile === 'phone';
const OUT = process.env.OUT ?? join(repo, 'shared', 'players', profile);
const player = (id) => join(SRC, 'Characters', 'Players-M038', `${id}_${profile}.glb`);
const FILES = { klax: player('klax'), alex: player('alex'), rada: player('rada'), marica: player('marica'),
  ...phone ? {} : { adita: join(SRC, 'Cutscene-M037', 'models', 'Adita_PassedOut.glb') } };
/** Colour maps: longest side. A face is UASTC (ETC1S leaves blue-grey blotches on skin, M-031), on the TV at half the size. */
const COLOUR = Number(process.env.COLOUR ?? (phone ? 512 : 2048)), FACE = Number(process.env.FACE ?? (phone ? 512 : 1024));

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
function basis(texture, face) {
  const ext = texture.getMimeType() === 'image/png' ? 'png' : 'jpg';
  const input = join(work, `in${n}.${ext}`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, Buffer.from(texture.getImage()));
  const [w, h] = texture.getSize(), scale = Math.min(1, (face ? FACE : COLOUR) / Math.max(w, h));
  const four = (v) => String(Math.max(4, Math.round(v * scale / 4) * 4));
  execFileSync('basisu', ['-ktx2', '-mipmap', '-resample', four(w), four(h), '-output_file', output,
    ...face ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1'] : ['-comp_level', '2', '-q', '230'], input], { stdio: 'pipe' });
  texture.setImage(readFileSync(output)).setMimeType('image/ktx2').setURI('');
}

/** Cubic keys (Adiță's breathing) as linear ones, 30 a second: the compressor's filter takes every rotation value for a
 *  unit quaternion, and a cubic key's tangents are not (they came back as whole turns). */
function linear(doc, sampler, rotation) {
  const times = sampler.getInput().getArray(), keys = sampler.getOutput().getArray(), size = rotation ? 4 : 3;
  const key = (i, part) => Array.from({ length: size }, (_, c) => keys[(i * 3 + part) * size + c]);
  const still = times.length === 2 && key(0, 1).every((v, c) => Math.abs(v - key(1, 1)[c]) < 1e-6) && !key(0, 2).some(Boolean) && !key(1, 0).some(Boolean);
  const length = times.at(-1) - times[0], steps = still ? 1 : Math.ceil(length * 30);
  const input = [], output = [];
  for (let s = 0, i = 0; s <= steps; s++) {
    const t = times[0] + length * s / steps;
    while (i < times.length - 2 && t > times[i + 1]) i++;
    const dt = times[i + 1] - times[i], u = (t - times[i]) / dt, u2 = u * u, u3 = u2 * u;
    const [a, out, into, b] = [key(i, 1), key(i, 2), key(i + 1, 0), key(i + 1, 1)];
    const v = a.map((x, c) => (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * dt * out[c] + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * dt * into[c]);
    const norm = rotation ? Math.hypot(...v) : 1;
    input.push(t);
    output.push(...v.map((x) => x / norm));
  }
  const buffer = doc.getRoot().listBuffers()[0];
  sampler.setInterpolation('LINEAR').setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array(input)).setBuffer(buffer))
    .setOutput(doc.createAccessor().setType(rotation ? 'VEC4' : 'VEC3').setArray(new Float32Array(output)).setBuffer(buffer));
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
mkdirSync(OUT, { recursive: true });
for (const [id, file] of Object.entries(FILES)) {
  if (wanted.length && !wanted.includes(id)) continue;
  const doc = await io.read(file);
  const root = doc.getRoot();
  // One name per clip for everybody ("Adita_PassedOut" → "PassedOut").
  for (const clip of root.listAnimations()) clip.setName(clip.getName().replace(/^Adita_/, ''));
  for (const clip of root.listAnimations()) for (const channel of clip.listChannels()) {
    if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
  }
  // A head mesh of its own starts at the neck; Marică's single mesh and Adiță's (seen from above, a bill on it) do not.
  // On the phones Marică's one small map is UASTC too: his face has few enough pixels in it.
  const faces = new Set();
  let triangles = 0;
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    triangles += p.getIndices().getCount() / 3;
    if (id !== 'adita' && (p.getAttribute('POSITION').getMin([])[1] > 1.2 && mesh.getName() !== 'hat' || phone && id === 'marica')) faces.add(p.getMaterial()?.getBaseColorTexture());
  }
  // Adiță's hair: a weaker highlight as roughness, not as the one physical material of the scene (a shader of its own).
  for (const m of root.listMaterials()) if (m.getExtension('KHR_materials_specular')) m.setExtension('KHR_materials_specular', null).setRoughnessFactor(.88);
  if (!phone && id !== 'adita') for (const m of root.listMaterials()) {
    const colour = m.getBaseColorTexture();
    if (colour) m.setEmissiveTexture(doc.createTexture(colour.getName() + '_glow').setImage(glow(colour)).setMimeType('image/png'));
  }
  for (const texture of root.listTextures()) basis(texture, faces.has(texture));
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
