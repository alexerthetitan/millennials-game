// Packs tools/out (from tools/blender/bake.py) into the game's assets in shared/apartment/:
//   tv/apartment.glb      full PBR (base colour ≤ TV_MAX px, normal/roughness ≤ TV_DATA_MAX px), KTX2 (Basis ETC1S)
//   phone/apartment.glb   base colour only, textures ≤ PHONE_MAX px, KTX2
//   lightmaps/<room>-<on|off>.ktx2        TV, bake size
//   lightmaps/<room>-<on|off>-lite.ktx2   phone, half size; -off-lite is UASTC (M-170: ETC1S left coloured blocks in the dark)
//   manifest.json         per room lightmap scale, byte sizes
// The phone GLB is also simplified (meshopt, 30 % of the triangles within 5 mm) and has no normals or data maps. Copies three's basis transcoder to
// client/public/basis and host/public/basis.
// Geometry: meshopt-compressed (EXT_meshopt_compression) with quantized attributes.
// Run: node tools/gltf/pack.mjs   (PARTS=tv|phone|lightmaps[,..] packs only those, so they can run side by side;
// MANIFEST=1 then only writes manifest.json from what is there; needs `basisu` from Homebrew's basis_universal and `npm install` in tools/gltf)
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const src = process.env.SRC ?? join(root, 'tools', 'out');
const dst = process.env.DST ?? join(root, 'shared', 'apartment');
const TV_MAX = Number(process.env.TV_MAX ?? 1024);
const PHONE_MAX = Number(process.env.PHONE_MAX ?? 512);
// Normal and roughness maps: each TV feed is ~640x360, finer surface detail than this is never seen.
const TV_DATA_MAX = Number(process.env.TV_DATA_MAX ?? 512);
const work = mkdtempSync(join(tmpdir(), 'pack-'));

function size(bytes) {
  // PNG/JPEG header dimensions, enough to pick a resample size.
  if (bytes[0] === 0x89) return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  let i = 2;
  while (i < bytes.length) {
    const marker = bytes[i + 1], len = bytes.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error('unknown image');
}

let n = 0;
/** One image → KTX2 bytes. colour: sRGB metrics; otherwise linear (normal/roughness). */
function basis(bytes, mime, max, kind) {
  const ext = mime === 'image/png' ? 'png' : 'jpg';
  const input = join(work, `in${n}.${ext}`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, bytes);
  const [w, h] = size(bytes);
  const scale = Math.min(1, max / Math.max(w, h));
  // Lightmaps (M-021 bake v2): smooth gradients, so the highest ETC1S quality (UASTC was 5x the size).
  const q = kind === 'lightmap' ? '255' : kind === 'normal' ? '200' : '160';
  // M-170: ETC1S keeps 5 bits a channel for a block's colour, steps of 8 of 256: on a nearly black map that is a green or pink block.
  // The phone's dark maps are UASTC, made small for the download by RDO with a large dictionary (one thread: the same bytes every time).
  const how = kind === 'darkmap' ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1.5', '-uastc_rdo_d', '32768', '-uastc_rdo_m', '-ktx2_zstandard_level', '20'] : ['-comp_level', '2', '-q', q];
  const args = ['-ktx2', '-mipmap', ...how, '-output_file', output];
  if (kind !== 'colour' && kind !== 'lightmap' && kind !== 'darkmap') args.push('-linear');
  if (kind === 'normal') args.push('-normal_map');
  // Block-compressed formats want sizes in multiples of 4.
  const four = (v) => Math.max(4, Math.round(v / 4) * 4);
  if (scale < 1 || w % 4 || h % 4) args.push('-resample', String(four(w * scale)), String(four(h * scale)));
  execFileSync('basisu', [...args, input], { stdio: 'pipe' });
  return readFileSync(output);
}

async function pack(target, max, lite) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  await MeshoptEncoder.ready;
  const doc = await io.read(join(src, 'apartment.glb'));
  const root = doc.getRoot();
  const shiny = new Set();
  if (lite) {
    const ROUGH = { plastic_gloss: .28, ceramic: .1, metal_brushed: .34, glass: .05 };
    for (const m of root.listMaterials()) {
      const kind = m.getExtras()?.pbr_kind;
      if (m.getMetallicFactor() >= .5 || (kind ? ROUGH[kind] ?? 1 : m.getRoughnessFactor()) < .45) shiny.add(m);
      m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
    }
  }
  // Textured BLEND materials (plant leaves, imported models) become alpha-tested MASK: no sorting, no flicker,
  // and cheaper on phones. Untextured transparent ones (frosted glass) stay BLEND, and so do detail-kind materials
  // (M-021: their texture is an opaque surface detail, the transparency is the factor's alpha).
  for (const m of root.listMaterials()) {
    const kind = m.getExtras()?.pbr_kind;
    if (m.getAlphaMode() === 'BLEND' && m.getBaseColorTexture() && !kind) m.setAlphaMode('MASK').setAlphaCutoff(.5);
  }
  // keepAttributes: TEXCOORD_1 (the lightmap UV) is used only at runtime, no glTF material points at it.
  await doc.transform(prune({ keepAttributes: true, keepSolidTextures: true }), dedup(), weld());
  if (lite) {
    // Phone LOD: down to 30 % of the triangles where it stays within 5 mm of the original surface.
    await MeshoptSimplifier.ready;
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: .3, error: .005 }));
    // Phones draw MeshBasic (base colour x lightmap): no normals, normal maps or roughness maps needed.
    // (The USE outline computes its own normals from positions.)
    for (const m of root.listMaterials()) m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null);
    // M-040: only what reflects keeps its normals (model.ts glossy(); told before the maps go), so round metal is round.
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) if (!shiny.has(p.getMaterial())) p.setAttribute('NORMAL', null);
    await doc.transform(prune({ keepAttributes: true, keepSolidTextures: true }), weld());
  }
  const kinds = new Map();
  for (const m of root.listMaterials()) {
    if (m.getBaseColorTexture()) kinds.set(m.getBaseColorTexture(), 'colour');
    if (m.getEmissiveTexture()) kinds.set(m.getEmissiveTexture(), 'colour');
    if (m.getNormalTexture()) kinds.set(m.getNormalTexture(), 'normal');
    if (m.getMetallicRoughnessTexture()) kinds.set(m.getMetallicRoughnessTexture(), 'data');
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  for (const tex of root.listTextures()) {
    const kind = kinds.get(tex) ?? 'colour';
    const limit = kind === 'colour' ? max : Math.min(max, TV_DATA_MAX);
    tex.setImage(basis(Buffer.from(tex.getImage()), tex.getMimeType(), limit, kind)).setMimeType('image/ktx2');
    tex.setURI(tex.getURI().replace(/\.(png|jpe?g)$/i, '.ktx2'));
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  mkdirSync(join(dst, target), { recursive: true });
  const out = join(dst, target, 'apartment.glb');
  await io.write(out, doc);
  return statSync(out).size;
}

const parts = process.env.MANIFEST ? [] : (process.env.PARTS ?? 'tv,phone,lightmaps').split(',');
if (parts.includes('tv')) await pack('tv', TV_MAX, false);
if (parts.includes('phone')) await pack('phone', PHONE_MAX, true);
const maps = JSON.parse(readFileSync(join(src, 'lightmaps.json'), 'utf8'));
mkdirSync(join(dst, 'lightmaps'), { recursive: true });
if (parts.includes('lightmaps')) for (const file of readdirSync(join(src, 'lightmaps')).filter((f) => f.endsWith('.png'))) {
  const bytes = readFileSync(join(src, 'lightmaps', file));
  const [w] = size(bytes);
  const name = file.replace(/\.png$/, '');
  writeFileSync(join(dst, 'lightmaps', `${name}.ktx2`), basis(bytes, 'image/png', w, 'lightmap'));
  writeFileSync(join(dst, 'lightmaps', `${name}-lite.ktx2`), basis(bytes, 'image/png', Math.max(128, w / 2), name.endsWith('-off') ? 'darkmap' : 'lightmap'));
}
if (process.env.PARTS && !process.env.MANIFEST) { rmSync(work, { recursive: true, force: true }); process.exit(0); }
const manifest = { generated: new Date().toISOString(), rooms: {}, bytes: {} };
manifest.bytes.tv = statSync(join(dst, 'tv', 'apartment.glb')).size;
manifest.bytes.phone = statSync(join(dst, 'phone', 'apartment.glb')).size;
let tvMaps = 0, phoneMaps = 0;
for (const file of readdirSync(join(dst, 'lightmaps')).filter((f) => f.endsWith('.ktx2'))) {
  const bytes = statSync(join(dst, 'lightmaps', file)).size;
  if (file.endsWith('-lite.ktx2')) phoneMaps += bytes; else tvMaps += bytes;
}
for (const [room, info] of Object.entries(maps)) manifest.rooms[room] = { scale: info.scale, size: info.size, ...(info.denoise ? { denoise: info.denoise } : {}) };
manifest.bytes.tvLightmaps = tvMaps;
manifest.bytes.phoneLightmaps = phoneMaps;
manifest.bytes.tvTotal = manifest.bytes.tv + tvMaps;
manifest.bytes.phoneTotal = manifest.bytes.phone + phoneMaps;
writeFileSync(join(dst, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
rmSync(work, { recursive: true, force: true });
// three's KTX2 transcoder, served from each app's public/basis/ (shared/level/sources.ts).
const basisLib = join(root, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'basis');
for (const app of ['client', 'host']) {
  mkdirSync(join(root, app, 'public', 'basis'), { recursive: true });
  for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm']) copyFileSync(join(basisLib, file), join(root, app, 'public', 'basis', file));
}
const mb = (b) => (b / 1e6).toFixed(1) + ' MB';
console.log(`TV ${mb(manifest.bytes.tvTotal)} (glb ${mb(manifest.bytes.tv)} + lightmaps ${mb(tvMaps)}) · phone ${mb(manifest.bytes.phoneTotal)} (glb ${mb(manifest.bytes.phone)} + lightmaps ${mb(phoneMaps)})`);
