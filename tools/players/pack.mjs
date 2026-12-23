// M-037, M-038, M-071: the players' models (and Adiță, passed out, for the TV). Reads Xer's exports (read-only) and writes
//   shared/players/{tv,phone}/<id>.glb   M-071: every triangle and shape of Players-M071 and its pictures (the TV's clothes at 1024); of the clips the
//                                   ones the game plays (PLAYED) and the hands' (Hand*, the fingers of their own side only). On the TV a 192 px
//                                   glow map per material too: their own colours with black lifted and white held down, for the
//                                   night cameras (its strength is 0 in the file, the round sets it)
//   shared/players/tv/adita.glb     body map 2048
//   shared/players/slap/<id>.glb    M-058: the slaps, clips only (skeleton, no mesh), the same file for the TV and the phones;
//                                   and table.ts, the clock of slaps.json and M-071's distances
//   shared/players/catch/<id>.glb, shared/sebi/catch.glb   M-061: Sebi's slap when he catches somebody, packed the same way (his own from
//                                   Sebi-M070-final, for his longer arms); table.ts: catch.json, with M-071's distances
//   The slaps were made for the old hands, whose fingers rest otherwise: their finger tracks are left out, and the hand that
//   slaps takes the open palm of its own HandOpen_R.
// KTX2 (Basis), meshopt-compressed, quantized; no scale changed.
// Never simplify, decimate or weld these meshes (gltf-transform / meshopt `simplify`): it opens holes in the shirts.
// The round and the win scene use the same files (shared/players/models.ts).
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
const { dedup, meshopt, prune, quantize, reorder, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');

const SRC = process.env.SRC ?? '/Volumes/Xer/Millenials/Ress/Art';
const wanted = process.argv.slice(2);
const profile = ['phone', 'slap', 'catch'].includes(wanted[0]) ? wanted[0] : 'tv';
if (['tv', 'phone', 'slap', 'catch'].includes(wanted[0])) wanted.shift();
const phone = profile === 'phone';
const OUT = process.env.OUT ?? join(repo, 'shared', 'players', profile);
const player = (id, size = profile) => join(SRC, 'Characters', 'Players-M071', size, `${id}.glb`);
const PLAYERS = ['klax', 'alex', 'rada', 'marica'];
const ADITA = join(SRC, 'Cutscene-M037', 'models', 'Adita_PassedOut.glb');
/** What rig.ts and the win scene play. */
const PLAYED = ['Idle01', 'Idle02', 'IdleF01', 'Walk', 'Run', 'TurnLeft', 'TurnRight', 'MxPoint1', 'MxArgue1', 'MxNo', 'MxShrug', 'MxDisappointed'];
const HANDS = ['Open', 'Grip', 'Fist', 'Pinch', 'Press'].flatMap((name) => [`Hand${name}_L`, `Hand${name}_R`]);
const FINGER = /^(Left|Right)(Index|Middle|Ring|Little|Thumb)(Proximal|Intermediate|Distal)$/;
/** Longest side of a picture of the clothes and arms: on the TV the faces take the room (9 MB a file). */
const CLOTHES = phone ? 4096 : 1024;
/** Marică's jacket has the most shapes: his plain white shirt and, on the TV, his hair give way. */
const SMALLER = { Marica_Tee: 512, ...!phone && { Marica_Hair: 1024 } };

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
/** One picture → KTX2 (ETC1S, mipmapped). `kind`: colour (sRGB), data (roughness: linear), normal, or face (sRGB as UASTC: ETC1S
 *  leaves blue-grey blotches on skin, M-031). */
function basis(texture, kind = 'colour', most = 4096) {
  const input = join(work, `in${n}.${texture.getMimeType() === 'image/png' ? 'png' : 'jpg'}`), output = join(work, `out${n++}.ktx2`);
  writeFileSync(input, Buffer.from(texture.getImage()));
  const [w, h] = texture.getSize(), scale = Math.min(1, most / Math.max(w, h)), four = (v) => String(Math.max(4, Math.round(v * scale / 4) * 4));
  execFileSync('basisu', ['-ktx2', '-mipmap', ...kind === 'face' ? ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1.5'] : ['-comp_level', '2', '-q', '200'], ...scale < 1 ? ['-resample', four(w), four(h)] : [], '-output_file', output,
    ...kind === 'colour' || kind === 'face' ? [] : ['-linear'], ...kind === 'normal' ? ['-normal_map'] : [], input], { stdio: 'pipe' });
  texture.setImage(readFileSync(output)).setMimeType('image/ktx2').setURI('');
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
mkdirSync(OUT, { recursive: true });
/** The open right hand of a model: finger → its turn, where HandOpen_R has come to rest. */
async function openHand(file) {
  const clip = (await io.read(file)).getRoot().listAnimations().find((it) => it.getName() === 'HandOpen_R'), hand = new Map();
  for (const channel of clip.listChannels()) {
    const bone = channel.getTargetNode().getName(), turns = channel.getSampler().getOutput();
    if (bone.startsWith('Right') && FINGER.test(bone) && channel.getTargetPath() === 'rotation') hand.set(bone, turns.getElement(turns.getCount() - 1, []));
  }
  if (hand.size !== 15) throw new Error(`${file}: ${hand.size} fingers`);
  return hand;
}
/** M-058. Every bone but the fingers keeps its track, the still ones too: without one it would do what the clip below does.
 *  `hand`: the palm of the clips that slap. */
async function clipsOnly(id, file, out, want, hand) {
  const doc = await io.read(file), root = doc.getRoot();
  const clips = root.listAnimations(), names = clips.map((clip) => clip.getName()).sort().join();
  if (names !== [...want].sort().join()) throw new Error(`${id}: ${names}`);
  for (const clip of clips) for (const channel of clip.listChannels()) {
    if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
  }
  for (const clip of clips) {
    const slaps = !clip.getName().endsWith('Hit'), last = Math.max(...clip.listChannels().map((c) => c.getSampler().getInput().getMax([])[0]));
    for (const channel of clip.listChannels()) {
      const bone = channel.getTargetNode().getName();
      if (!FINGER.test(bone)) continue;
      const turn = slaps && channel.getTargetPath() === 'rotation' && hand.get(bone);
      if (!turn) { channel.dispose(); continue; }
      const buffer = root.listBuffers()[0], sampler = doc.createAnimationSampler().setInterpolation('LINEAR')
        .setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, last])).setBuffer(buffer))
        .setOutput(doc.createAccessor().setType('VEC4').setArray(new Float32Array([...turn, ...turn])).setBuffer(buffer));
      clip.addSampler(sampler);
      channel.setSampler(sampler);
    }
  }
  for (const clip of clips) { const used = new Set(clip.listChannels().map((channel) => channel.getSampler())); for (const sampler of clip.listSamplers()) if (!used.has(sampler)) sampler.dispose(); }
  const tracks = clips.map((clip) => clip.listChannels().length);
  await doc.transform(resample({ tolerance: 1e-6 }), dedup(), prune({ keepLeaves: true }));
  if (clips.some((clip, i) => clip.listChannels().length !== tracks[i])) throw new Error(`${id}: a track is gone`);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(out, doc);
  console.log(profile, id, clips.length, 'clips,', tracks[0], 'tracks,', (statSync(out).size / 1e6).toFixed(3), 'MB');
}
async function slaps() {
  const from = join(SRC, 'Characters', 'Slaps-M058'), ids = ['alex', 'rada', 'marica', 'klax'];
  const { start, hit, end } = JSON.parse(readFileSync(join(from, 'slaps.json'), 'utf8'));
  // M-071: measured on the new heads and open palms: at its deepest, just after the hit, the hand is some 5 mm in (Rada's hat gives more).
  const distance = {
    face: { alex: { klax: .63, marica: .54, rada: .59 }, klax: { alex: .59, marica: .53, rada: .51 }, marica: { alex: .72, klax: .72, rada: .7 }, rada: { alex: .69, klax: .69, marica: .65 } },
    back: { alex: { klax: .71, marica: .61, rada: .63 }, klax: { alex: .62, marica: .5, rada: .52 }, marica: { alex: .79, klax: .79, rada: .79 }, rada: { alex: .74, klax: .75, marica: .7 } },
  };
  for (const id of ids) {
    if (wanted.length && !wanted.includes(id)) continue;
    await clipsOnly(id, join(from, `${id}_slap.glb`), join(OUT, `${id}.glb`),
      ['SlapFaceHit', 'SlapBackHit', ...ids.filter((o) => o !== id).flatMap((o) => [`SlapFace_${o}`, `SlapBack_${o}`])], await openHand(player(id, 'phone')));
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
  const { start, hit, end } = JSON.parse(readFileSync(join(from, 'catch.json'), 'utf8'));
  // M-071: measured on the new heads with his open palm (card M-071).
  const distance = { klax: .72, alex: .7, marica: .65, rada: .65 }, his = join(SRC, 'Characters', 'Sebi-M070-final');
  const hand = await openHand(join(his, 'phone', 'sebi.glb'));
  for (const id of ['sebi', ...ids]) {
    if (wanted.length && !wanted.includes(id)) continue;
    await clipsOnly(id, id === 'sebi' ? join(his, 'contact-clips', 'sebi_catch.glb') : join(from, `${id}_catch.glb`), id === 'sebi' ? join(repo, 'shared', 'sebi', 'catch.glb') : join(OUT, `${id}.glb`),
      id === 'sebi' ? ids.map((who) => `CatchSlap_${who}`) : ['CatchSlapHit'], hand);
  }
  writeFileSync(join(OUT, 'table.ts'), `// M-061, M-071, written by tools/players/pack.mjs catch: the clock of Sebi's slap in clip seconds, and how far in front of
// him each of them stands, in metres, their back to him.
import type { Character } from '../../constants.ts';

export const CATCH_CLIP: { readonly start: number; readonly hit: number; readonly end: number; readonly distance: { readonly [who in Character]: number } } = {
  start: ${start}, hit: ${hit}, end: ${end},
  distance: { ${ids.map((who) => `${who}: ${distance[who]}`).join(', ')} },
};
`);
}
/** What must come out as it went in. */
const count = (root) => JSON.stringify([root.listMeshes().map((mesh) => mesh.listPrimitives().map((p) =>
  `${p.getMaterial().getName()}:${p.getIndices().getCount() / 3}:${p.listTargets().length}`).join('+')).sort(), root.listSkins()[0].listJoints().length]);
/** M-071. */
async function model(id) {
  const doc = await io.read(player(id)), root = doc.getRoot(), before = count(root);
  // The specular strength would make a physical material, a second and dearer shader (as for Sebi, M-070).
  for (const extension of root.listExtensionsUsed()) if (extension.extensionName === 'KHR_materials_specular') extension.dispose();
  for (const clip of root.listAnimations()) {
    clip.setName(clip.getName().replace(/^(Klax|Alex|Marica|Rada)_/, ''));
    const name = clip.getName(), hand = HANDS.includes(name) && (name.endsWith('_L') ? 'Left' : 'Right');
    if (!hand && !PLAYED.includes(name)) { for (const sampler of clip.listSamplers()) sampler.dispose(); clip.dispose(); continue; }
    for (const channel of clip.listChannels()) {
      const node = channel.getTargetNode(), path = channel.getTargetPath(), bone = node.getName(), out = channel.getSampler().getOutput();
      const rest = path === 'scale' ? node.getScale() : node.getTranslation(), at = [];
      let still = path !== 'rotation';
      for (let i = 0; still && i < out.getCount(); i++) still = out.getElement(i, at).every((v, k) => Math.abs(v - rest[k]) < 1e-4);
      // A bone that stays where it is anyway; the twist bones, which are driver.ts's; in a hand's clip, all but its fingers.
      if (still || /Twist2?$/.test(bone) || hand && !(FINGER.test(bone) && bone.startsWith(hand))) channel.dispose();
    }
    // A sampler without its channel would stay in the file, keys and all.
    const used = new Set(clip.listChannels().map((channel) => channel.getSampler()));
    for (const sampler of clip.listSamplers()) if (!used.has(sampler)) sampler.dispose();
  }
  const names = root.listAnimations().map((clip) => clip.getName()), missing = [...PLAYED, ...HANDS].filter((name) => !names.includes(name));
  if (missing.length) throw new Error(`${id}: no ${missing}`);
  const kinds = new Map(), worn = new Set(), smaller = new Map();
  for (const m of root.listMaterials()) {
    if (m.getNormalTexture()) kinds.set(m.getNormalTexture(), 'normal');
    if (m.getMetallicRoughnessTexture()) kinds.set(m.getMetallicRoughnessTexture(), 'data');
    if (!/Face|Eye|Mouth|Hair|Hands/.test(m.getName())) for (const t of [m.getBaseColorTexture(), m.getNormalTexture(), m.getMetallicRoughnessTexture()]) worn.add(t);
    const colour = m.getBaseColorTexture();
    if (SMALLER[m.getName()]) smaller.set(colour, SMALLER[m.getName()]);
    if (/_Face/.test(m.getName())) kinds.set(colour, 'face');
    // Its highlight was meant weaker (the specular strength left out above): at the hairline it made a light line.
    if (/_Hair/.test(m.getName())) m.setRoughnessFactor(.9);
    if (!phone && colour && !/Mouth/.test(m.getName())) m.setEmissiveTexture(doc.createTexture(colour.getName() + '_glow').setImage(glow(colour)).setMimeType('image/png'));
  }
  for (const texture of root.listTextures()) basis(texture, kinds.get(texture), smaller.get(texture) ?? (worn.has(texture) ? CLOTHES : 4096));
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-4 }), prune({ keepLeaves: true, keepAttributes: true }), dedup({ propertyTypes: ['Accessor', 'Texture'] }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  if (count(root) !== before) throw new Error(`${id}: the model changed\n${before}\n${count(root)}`);
  const out = join(OUT, `${id}.glb`);
  await io.write(out, doc);
  const pictures = root.listTextures().reduce((sum, t) => sum + t.getImage().length, 0);
  console.log(profile, id, names.length, 'clips,', (statSync(out).size / 1e6).toFixed(2), 'MB, pictures', (pictures / 1e6).toFixed(2));
}
async function adita() {
  const doc = await io.read(ADITA), root = doc.getRoot();
  for (const clip of root.listAnimations()) {
    clip.setName(clip.getName().replace(/^Adita_/, ''));
    for (const channel of clip.listChannels()) if (channel.getSampler().getInterpolation() === 'CUBICSPLINE') linear(doc, channel.getSampler(), channel.getTargetPath() === 'rotation');
  }
  // His hair: a weaker highlight as roughness, not as the one physical material of the scene (a shader of its own).
  for (const m of root.listMaterials()) if (m.getExtension('KHR_materials_specular')) m.setExtension('KHR_materials_specular', null).setRoughnessFactor(.88);
  const before = count(root);
  for (const texture of root.listTextures()) basis(texture, 'colour', 2048);
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(prune(), dedup(), reorder({ encoder: MeshoptEncoder }), quantize());
  if (count(root) !== before) throw new Error('adita: the model changed');
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const out = join(OUT, 'adita.glb');
  await io.write(out, doc);
  console.log(profile, 'adita', (statSync(out).size / 1e6).toFixed(2), 'MB');
}
if (profile === 'slap') await slaps();
else if (profile === 'catch') await catches();
else for (const id of phone ? PLAYERS : [...PLAYERS, 'adita']) if (!wanted.length || wanted.includes(id)) await (id === 'adita' ? adita() : model(id));
rmSync(work, { recursive: true, force: true });
