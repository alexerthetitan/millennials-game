// M-126: adds the saxophone's clips to the moves the game has: PlaySax (tools/sax/play.ts) for the four players, Sebi's two dances. Run it again
// after tools/moves/pack.mjs, which writes those files from the start.
//   node tools/sax/pack.mjs CLIPS_FOLDER DANCES.glb     (GLTF=<folder with tools/gltf's node_modules>)
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linear } from '../gltf/linear.mjs';
const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions'), { dedup, prune, resample } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [clips, dances] = process.argv.slice(2), TWIST = /Twist2?$/;

/** `add(put)`: put(clip name, bone, path, times, values) for every track. */
async function into(file, names, add) {
  const doc = await io.read(join(repo, file)), root = doc.getRoot(), buffer = root.listBuffers()[0], nodes = new Map(root.listNodes().map((n) => [n.getName(), n]));
  for (const old of root.listAnimations()) if (names.includes(old.getName())) { 
    const samplers = old.listSamplers(), keys = new Set(samplers.flatMap((it) => [it.getInput(), it.getOutput()]));
    for (const it of samplers) it.dispose();
    old.dispose();
    // Clips share their times: only what no other clip still reads.
    for (const it of keys) if (!it.listParents().some((user) => user.propertyType === 'AnimationSampler')) it.dispose();
  }
  const made = new Map();
  add((name, bone, path, times, values) => {
    const node = nodes.get(bone);
    if (!node || TWIST.test(bone)) return;
    if (!made.has(name)) made.set(name, doc.createAnimation(name));
    const sampler = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(times)).setBuffer(buffer))
      .setOutput(doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(Float32Array.from(values)).setBuffer(buffer));
    made.get(name).addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  });
  const tracks = root.listAnimations().map((clip) => clip.listChannels().length);
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 1e-5 }), dedup(), prune({ keepLeaves: true }));
  if (root.listAnimations().some((clip, i) => clip.listChannels().length !== tracks[i])) throw new Error(`${file}: a track is gone`);
  if (!root.listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const was = statSync(join(repo, file)).size;
  await io.write(join(repo, file), doc);
  console.log(file, (was / 1e3).toFixed(0), '→', (statSync(join(repo, file)).size / 1e3).toFixed(0), 'KB', root.listAnimations().map((c) => `${c.getName()}:${c.listChannels().length}`).join(' '));
}
for (const who of ['klax', 'alex', 'rada', 'marica']) {
  const { fps, frames, bones, hips } = JSON.parse(readFileSync(join(clips, who + '.json'), 'utf8')), times = Array.from({ length: frames }, (_, i) => i / fps);
  await into(`shared/players/moves/${who}.glb`, ['PlaySax'], (put) => { for (const bone in bones) put('PlaySax', bone, 'rotation', times, bones[bone]); put('PlaySax', 'Hips', 'translation', times, hips); });
}
const his = await io.read(dances), body = (await io.read(join(repo, 'shared/sebi/phone/sebi.glb'))).getRoot().listNodes();
/** The footage is of thinner dancers: where his forearm went into his belly the arm hangs this many degrees further out: [side, second, degrees]. */
const OUT = { DanceCalus: [['Left', 3.73, 9]], DanceCalusKick: [['Left', 4.45, 14], ['Left', 1.6, 8], ['Right', .8, 4]] };
/** The footage does not show which way an elbow folds, and the pose model guessed: up to 85 degrees off its hinge. The upper arm is rolled about its
 *  own length until the elbow folds as it can, and the forearm turned back by the same: elbow, hand and fingers stay where they were. */
function hinge(clip) {
  const at = {}; for (const c of clip.listChannels()) at[c.getTargetNode().getName() + '.' + c.getTargetPath()] = c.getSampler();
  const mul = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
  const spin = ([x, y, z, w], v) => { const [a, b, c] = mul(mul([x, y, z, w], [...v, 0]), [-x, -y, -z, w]); return [a, b, c]; }, D = Math.PI / 180, unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    const up = at[side + 'UpperArm.rotation'].getOutput(), low = at[side + 'LowerArm.rotation'].getOutput(), of = (n) => body.find((x) => x.getName() === n), n = up.getCount();
    if (low.getCount() !== n) throw new Error(side + ': keys');
    const axis = unit(of(side + 'LowerArm').getTranslation()), hand = unit(of(side + 'Hand').getTranslation()), roll = [];
    for (let i = 0; i < n; i++) {
      const v = unit(spin(low.getElement(i, []), hand)), bend = Math.acos(Math.min(1, v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2])) / D, az = Math.atan2(v[2] * s, v[0] * s) / D;
      const k = Math.min(1, Math.max(0, (bend - 15) / 25)), soft = 28 * Math.tanh(az / 28);
      roll.push((soft - az) * k * k * (3 - 2 * k));
    }
    // Smoothed over 0.1 s, so nothing turns faster than the arm did.
    const calm = roll.map((_, i) => { let a = 0, w = 0; for (let j = -4; j <= 4; j++) { const x = roll[Math.min(n - 1, Math.max(0, i + j))], g = Math.exp(-j * j / 4); a += x * g; w += g; } return a / w; });
    for (let i = 0; i < n; i++) { const h = calm[i] * D / 2, q = [...axis.map((x) => x * Math.sin(h)), Math.cos(h)], back = [-q[0], -q[1], -q[2], q[3]]; up.setElement(i, mul(up.getElement(i, []), q)); low.setElement(i, mul(back, low.getElement(i, []))); }
    // The model's front axis in the shoulder's own space, at rest.
    let q = [0, 0, 0, 1]; for (let b = of(side + 'Shoulder'); b?.getRotation; b = b.getParentNode()) q = mul(b.getRotation(), q);
    const front = spin([-q[0], -q[1], -q[2], q[3]], [0, 0, 1]), time = at[side + 'UpperArm.rotation'].getInput();
    for (let i = 0; i < n; i++) { let a = 0; for (const [who, t, deg] of OUT[clip.getName()] ?? []) if (who === side) a += deg * Math.exp(-(((time.getScalar(i) - t) / .3) ** 2)); a *= s * D / 2; up.setElement(i, mul([...front.map((x) => x * Math.sin(a)), Math.cos(a)], up.getElement(i, []))); }
    console.log(clip.getName(), side, 'rolled by at most', Math.max(...calm.map(Math.abs)).toFixed(0));
  }
}
if (!process.env.RAW) for (const clip of his.getRoot().listAnimations()) hinge(clip);
await into('shared/sebi/moves.glb', ['DanceCalus', 'DanceCalusKick'], (put) => {
  for (const clip of his.getRoot().listAnimations()) for (const channel of clip.listChannels()) {
    const path = channel.getTargetPath(), bone = channel.getTargetNode().getName(), sampler = channel.getSampler();
    if (path === 'scale' || path === 'translation' && bone !== 'Hips') continue;
    if (sampler.getInterpolation() === 'CUBICSPLINE') linear(his, sampler, path === 'rotation');
    const read = (accessor) => Array.from({ length: accessor.getCount() }, (_, i) => accessor.getElement(i, [])).flat();
    put(clip.getName(), bone, path, read(sampler.getInput()), read(sampler.getOutput()));
  }
});
