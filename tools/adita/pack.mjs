// M-039: Adiță, the drunk on the stairs. Reads Xer's folder (read-only) and writes
//   shared/adita/{tv,phone}/adita.glb               every mesh, the morph targets, the clips the game plays
//   shared/adita/{tv,phone}/scare-{head,body}.ktx2  the colour maps of his changed face (same UVs)
//   shared/adita/audio/*.m4a                        copied as they are: S01 is mastered to full level, never level it
//   shared/adita/lines.ts                           how long each line lasts and how far the mouth opens, 30 a second
// KTX2 (Basis), meshopt-compressed, quantized. Never simplify these meshes: it opens holes in the clothes.
// Run: node tools/adita/pack.mjs [tv|phone|audio ...]   (one of them, or all; needs `basisu`, `ffmpeg` and `npm install` in tools/gltf)
// M-052: the model and the lift's sounds come from its own folder (one more clip, Adita_LiftScene), the rest from M-039's.
// SRC=<another copy of M-039's folder> LIFT=<another copy of M-052's>
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from '../gltf/linear.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(repo, 'tools', 'gltf', 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } = require('@gltf-transform/extensions');
const { dedup, prune, quantize, reorder } = require('@gltf-transform/functions');
const { MeshoptEncoder } = require('meshoptimizer');

const SRC = process.env.SRC ?? '/Volumes/Xer/Millenials/Ress/Art/Characters/Adita-M039';
const LIFT = process.env.LIFT ?? '/Volumes/Xer/Millenials/Ress/Art/Characters/Adita-M052';
const OUT = join(repo, 'shared', 'adita');
/** `fine`: UASTC (the faces: ETC1S leaves blotches on skin, M-031). `rdo`: how hard it is squeezed. Budgets: 5 MB on the
 *  TV, 2.5 MB on a phone, everything but the sounds. So the faces are 1024 on the TV (as the players'), and the phone's
 *  everyday face, only ever seen from a few steps away in the dark, is ETC1S. */
const PROFILES = {
  tv: { head: { size: 1024, fine: true, rdo: 1 }, scare: { size: 1024, fine: true, rdo: 1 }, body: { size: 2048 }, small: { size: 512 } },
  phone: { head: { size: 1024 }, scare: { size: 1024, fine: true, rdo: 1.5 }, body: { size: 512 }, small: { size: 256 } },
};
const CLIPS = ['CrawlStairs', 'MxArgue1', 'MxTalk2', 'LiftScene', 'Scare'];
/** The scene after the credits plays this one from the same file (host/win/after.ts). */
const TV_CLIPS = [...CLIPS, 'PassedOut'];
const wanted = process.argv.slice(2);
const work = mkdtempSync(join(tmpdir(), 'adita-pack-'));
let n = 0;
function basis(bytes, { size, fine, rdo = 1 }, [w, h]) {
  const input = join(work, `in${n}.jpg`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, bytes);
  const scale = Math.min(1, size / Math.max(w, h)), four = (v) => String(Math.max(4, Math.round(v * scale / 4) * 4));
  execFileSync('basisu', ['-ktx2', '-mipmap', '-resample', four(w), four(h), '-output_file', output,
    ...fine ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', String(rdo)] : ['-comp_level', '2', '-q', '200'], input], { stdio: 'pipe' });
  return readFileSync(output);
}
const mb = (file) => (statSync(file).size / 1e6).toFixed(2) + ' MB';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const [profile, maps] of Object.entries(PROFILES)) {
  if (wanted.length && !wanted.includes(profile)) continue;
  const dir = join(OUT, profile);
  mkdirSync(dir, { recursive: true });
  const doc = await io.read(join(LIFT, 'Adita_game.glb')), root = doc.getRoot();
  const count = () => root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
  const triangles = count();
  for (const clip of root.listAnimations()) {
    clip.setName(clip.getName().replace(/^Adita_/, ''));
    if (!(profile === 'tv' ? TV_CLIPS : CLIPS).includes(clip.getName())) { clip.dispose(); continue; }
    for (const channel of clip.listChannels()) {
      if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
    }
  }
  // His hair: a weaker highlight as roughness, not as the one physical material on the page (a shader of its own).
  for (const m of root.listMaterials()) if (m.getExtension('KHR_materials_specular')) m.setExtension('KHR_materials_specular', null).setRoughnessFactor(.88);
  const colour = (mesh) => root.listMeshes().find((m) => root.listNodes().some((node) => node.getName() === mesh && node.getMesh() === m))
    .listPrimitives()[0].getMaterial().getBaseColorTexture();
  const head = colour('Adita_Head'), body = colour('Adita_Body');
  for (const texture of root.listTextures()) {
    const how = texture === head ? maps.head : texture === body ? maps.body : maps.small;
    texture.setImage(basis(Buffer.from(texture.getImage()), how, texture.getSize())).setMimeType('image/ktx2').setURI('');
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(prune({ keepExtras: true }), dedup(), reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(dir, 'adita.glb'), doc);
  if (count() !== triangles) throw new Error(`${triangles} triangles became ${count()}`);
  for (const [name, how] of [['head', maps.scare], ['body', maps.body]]) {
    writeFileSync(join(dir, `scare-${name}.ktx2`), basis(readFileSync(join(SRC, `${name}_scare.jpg`)), how, [2048, 2048]));
  }
  const files = ['adita.glb', 'scare-head.ktx2', 'scare-body.ktx2'].map((f) => join(dir, f));
  console.log(profile, triangles, 'triangles,', files.map((f) => mb(f)).join(' + '), '=', (files.reduce((s, f) => s + statSync(f).size, 0) / 1e6).toFixed(2), 'MB');
}

if (!wanted.length || wanted.includes('audio')) {
  mkdirSync(join(OUT, 'audio'), { recursive: true });
  const table = [];
  // Not in the game: A12, and since M-052 the old scare's words (A13, A15) and H02.
  const files = [SRC, LIFT].flatMap((dir) => readdirSync(join(dir, 'audio')).filter((f) => f.endsWith('.m4a') && !/^(\.|A12|A13|A15|H02)/.test(f)).map((f) => [f, join(dir, 'audio', f)]));
  for (const [file, from] of files.sort(([a], [b]) => a < b ? -1 : 1)) {
    const rate = 24000;
    writeFileSync(join(OUT, 'audio', file), readFileSync(from));
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', from, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'], { maxBuffer: 1 << 26 });
    const wave = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), step = rate / 30;
    const seconds = Math.round(wave.length / rate * 100) / 100, name = file.slice(0, -4);
    const id = name.slice(0, 3);
    let mouth = '';
    if (name.startsWith('A')) {
      const loud = Array.from({ length: Math.ceil(wave.length / step) }, (_, i) => {
        const part = wave.subarray(i * step, (i + 1) * step);
        return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
      });
      // A loud syllable (the 95th percentile) is a mouth all the way open.
      const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * .95)];
      mouth = loud.map((v) => Math.min(9, Math.round(9 * v / top))).join('');
    }
    table.push(`  ${id}: { file: '${name}', seconds: ${seconds}, mouth: '${mouth}' },`);
  }
  writeFileSync(join(OUT, 'lines.ts'), `// Made by tools/adita/pack.mjs: his sounds, how long they last and how far the mouth opens (0 to 9, 30 a second).
export const ADITA_SOUNDS = {\n${table.join('\n')}\n} as const;\nexport type AditaSound = keyof typeof ADITA_SOUNDS;\n`);
  console.log('audio', table.length, 'files');
}
rmSync(work, { recursive: true, force: true });
