// M-070: Sebi's final model for the game. Reads Xer's exports (read-only) and writes
//   shared/sebi/{tv,phone}/sebi.glb   every triangle, morph target and clip of the export; KTX2 (Basis), meshopt, quantized
//   shared/sebi/{tv,phone}/possessed-<body|head|face|forearm|hands|eyes|mouth|glow>.ktx2   the possessed look's own maps
//   shared/sebi/lipsync-{normal,horror}.json   every line's Rhubarb mouth cues and loudness envelope, one file each (M-031)
// The exports are made per profile already: never simplify, decimate or weld them, never resize their pictures.
// His catch slap (shared/sebi/catch.glb) is packed by tools/players/pack.mjs.
// Run: node tools/sebi/pack.mjs [model|lipsync]   (needs `basisu` and `npm install` in tools/gltf, like tools/gltf/pack.mjs)
// SRC=<the export's folder> LINES=<folder with preview/> to read another copy.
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
const { ALL_EXTENSIONS, KHRTextureBasisu } = require('@gltf-transform/extensions');
const { meshopt, resample } = require('@gltf-transform/functions');
const { MeshoptEncoder } = require('meshoptimizer');

const ART = '/Volumes/Xer/Millenials/Ress/Art/Characters';
const SRC = process.env.SRC ?? join(ART, 'Sebi-M070-final');
const LINES = process.env.LINES ?? join(ART, 'Sebi');
const OUT = join(repo, 'shared', 'sebi');
const POSSESSED = ['body', 'head', 'face', 'forearm', 'hands', 'eyes', 'mouth', 'glow'];
const only = process.argv[2];

const work = mkdtempSync(join(tmpdir(), 'sebi-pack-'));
let n = 0;
/** One picture → KTX2 (ETC1S, mipmapped, its own size). `kind`: colour (sRGB), data (roughness: linear) or normal. */
function basis(bytes, mime, kind) {
  const input = join(work, `in${n}.${mime === 'image/png' ? 'png' : 'jpg'}`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, bytes);
  execFileSync('basisu', ['-ktx2', '-mipmap', '-comp_level', '2', '-q', '200', '-output_file', output,
    ...kind === 'colour' ? [] : ['-linear'], ...kind === 'normal' ? ['-normal_map'] : [], input], { stdio: 'pipe' });
  return readFileSync(output);
}
/** What must come out as it went in. */
function count(root) {
  const meshes = root.listMeshes().map((mesh) => mesh.listPrimitives().map((p) =>
    `${p.getMaterial().getName()}:${p.getIndices().getCount() / 3}:${p.listTargets().length}`).join('+')).sort();
  return JSON.stringify({ meshes, clips: root.listAnimations().map((a) => a.getName()).sort(), joints: root.listSkins()[0].listJoints().length });
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

if (only !== 'lipsync') for (const profile of ['tv', 'phone']) {
  const doc = await io.read(join(SRC, profile, 'sebi.glb')), root = doc.getRoot(), before = count(root);
  // The specular strength (.4 to .9) would make a physical material of the skin, the lashes and the mouth: a second,
  // dearer shader, and the TV's WebGPU wall does not read it. person.ts sets everybody's shine.
  for (const extension of root.listExtensionsUsed()) if (extension.extensionName === 'KHR_materials_specular') extension.dispose();
  const kinds = new Map();
  for (const m of root.listMaterials()) {
    if (m.getNormalTexture()) kinds.set(m.getNormalTexture(), 'normal');
    if (m.getMetallicRoughnessTexture()) kinds.set(m.getMetallicRoughnessTexture(), 'data');
  }
  for (const texture of root.listTextures()) {
    texture.setImage(basis(Buffer.from(texture.getImage()), texture.getMimeType(), kinds.get(texture) ?? 'colour')).setMimeType('image/ktx2').setURI('');
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-4 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  if (count(root) !== before) throw new Error(`${profile}: the model changed\n${before}\n${count(root)}`);
  mkdirSync(join(OUT, profile), { recursive: true });
  const file = join(OUT, profile, 'sebi.glb');
  await io.write(file, doc);
  let maps = 0;
  for (const name of POSSESSED) {
    const bytes = basis(readFileSync(join(SRC, profile, `possessed-${name}.jpg`)), 'image/jpeg', 'colour');
    writeFileSync(join(OUT, profile, `possessed-${name}.ktx2`), bytes);
    maps += bytes.length;
  }
  console.log(profile, (statSync(file).size / 1e6).toFixed(2), 'MB, possessed maps', (maps / 1e6).toFixed(2), 'MB');
}

// Lip sync: { id: { d: duration, c: [[start, "A"], ...], e: [envelope 30 fps] } } per variant.
if (only !== 'model') {
const lines = JSON.parse(readFileSync(join(LINES, 'preview', 'lines.json'), 'utf8'));
for (const variant of ['normal', 'horror']) {
  const out = {};
  for (const line of lines) {
    const cues = JSON.parse(readFileSync(join(LINES, 'preview', line[variant].cues), 'utf8'));
    const env = JSON.parse(readFileSync(join(LINES, 'preview', line[variant].env), 'utf8'));
    out[line.id] = { phase: line.phase, pool: line.pool, d: cues.metadata.duration,
      c: cues.mouthCues.map((q) => [Math.round(q.start * 100) / 100, q.value]), f: env.fps, e: env.env };
  }
  writeFileSync(join(OUT, `lipsync-${variant}.json`), JSON.stringify(out));
  console.log(variant, Object.keys(out).length, 'lines');
}
}
rmSync(work, { recursive: true, force: true });
