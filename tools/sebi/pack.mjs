// M-031: Sebi's final model for the game. Reads Xer's exports (read-only) and writes
//   shared/sebi/tv/sebi.glb        full: base colour 2048, normal maps 1024, KTX2 (Basis), meshopt, quantized
//   shared/sebi/phone/sebi.glb     base colour 1024, no normal maps, KTX2, meshopt, quantized
//   shared/sebi/{tv,phone}/possessed-<body|head|hands|glow>.ktx2   the possessed look's own maps (the rest is shared)
//   shared/sebi/lipsync-{normal,horror}.json   every line's Rhubarb mouth cues and loudness envelope, one file each
// Same mesh, skeleton and clips in both GLBs; morph tracks are dropped from the clips (the game drives the face).
// Run: node tools/sebi/pack.mjs   (needs `basisu` and `npm install` in tools/gltf, like tools/gltf/pack.mjs)
// SRC=<folder with 3D/final and preview> to read another copy.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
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

const SRC = process.env.SRC ?? '/Volumes/Xer/Millenials/Ress/Art/Characters/Sebi';
const OUT = join(repo, 'shared', 'sebi');
const PROFILES = { tv: { colour: 2048, normal: 1024 }, phone: { colour: 1024, normal: 0 } };

const work = mkdtempSync(join(tmpdir(), 'sebi-pack-'));
let n = 0;
/** One image → KTX2 (mipmapped). colour: sRGB; otherwise linear (normal maps). `size`: longest side. `fine`: UASTC
 *  instead of ETC1S (the face: ETC1S left blue-grey blotches on the skin; 4× the GPU memory, so the face only). */
function basis(bytes, mime, size, colour, fine = false) {
  const ext = mime === 'image/png' ? 'png' : 'jpg';
  const input = join(work, `in${n}.${ext}`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, bytes);
  const args = ['-ktx2', '-mipmap', '-resample', String(size), String(size), '-output_file', output,
    ...fine ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '.5'] : ['-comp_level', '2', '-q', colour ? '160' : '200']];
  if (!colour) args.push('-linear', '-normal_map');
  execFileSync('basisu', [...args, input], { stdio: 'pipe' });
  return readFileSync(output);
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

for (const [profile, limits] of Object.entries(PROFILES)) {
  const doc = await io.read(join(SRC, '3D', 'final', 'Sebi_final.glb'));
  const root = doc.getRoot();
  for (const animation of root.listAnimations()) {
    for (const channel of animation.listChannels()) {
      if (channel.getTargetPath() === 'weights') { channel.getSampler()?.dispose(); channel.dispose(); }
    }
  }
  for (const material of root.listMaterials()) {
    const normal = material.getNormalTexture();
    if (normal && !limits.normal) material.setNormalTexture(null);
  }
  await doc.transform(prune());
  for (const texture of root.listTextures()) {
    const isNormal = root.listMaterials().some((m) => m.getNormalTexture() === texture);
    const size = isNormal ? limits.normal : limits.colour;
    const face = !isNormal && /Head/i.test(texture.getName());
    texture.setImage(basis(Buffer.from(texture.getImage()), texture.getMimeType(), size, !isNormal, face)).setMimeType('image/ktx2');
    texture.setURI('');
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(dedup(), reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  mkdirSync(join(OUT, profile), { recursive: true });
  await io.write(join(OUT, profile, 'sebi.glb'), doc);

  // The possessed look: only these maps differ from the normal one (checked: same normal maps, same mouth colours).
  const possessed = await io.read(join(SRC, '3D', 'final', 'Sebi_final_possessed.glb'));
  const maps = { body: ['M12_Linen_Body_possessed', 'base'], head: ['M12_Head_possessed', 'base'],
    hands: ['M13_Hands_Tripo_possessed', 'base'], glow: ['M12_Head_possessed', 'emissive'] };
  for (const [name, [material, slot]] of Object.entries(maps)) {
    const m = possessed.getRoot().listMaterials().find((x) => x.getName() === material);
    const texture = slot === 'base' ? m?.getBaseColorTexture() : m?.getEmissiveTexture();
    if (!texture) throw new Error(`possessed ${material} has no ${slot} map`);
    writeFileSync(join(OUT, profile, `possessed-${name}.ktx2`),
      basis(Buffer.from(texture.getImage()), texture.getMimeType(), limits.colour, true, name === 'head'));
  }
  console.log(profile, (statSync(join(OUT, profile, 'sebi.glb')).size / 1024 / 1024).toFixed(2), 'MB');
}

// Lip sync: { id: { d: duration, c: [[start, "A"], ...], e: [envelope 30 fps] } } per variant.
const lines = JSON.parse(readFileSync(join(SRC, 'preview', 'lines.json'), 'utf8'));
for (const variant of ['normal', 'horror']) {
  const out = {};
  for (const line of lines) {
    const cues = JSON.parse(readFileSync(join(SRC, 'preview', line[variant].cues), 'utf8'));
    const env = JSON.parse(readFileSync(join(SRC, 'preview', line[variant].env), 'utf8'));
    out[line.id] = { phase: line.phase, pool: line.pool, d: cues.metadata.duration,
      c: cues.mouthCues.map((q) => [Math.round(q.start * 100) / 100, q.value]), f: env.fps, e: env.env };
  }
  writeFileSync(join(OUT, `lipsync-${variant}.json`), JSON.stringify(out));
  console.log(variant, Object.keys(out).length, 'lines');
}
rmSync(work, { recursive: true, force: true });
