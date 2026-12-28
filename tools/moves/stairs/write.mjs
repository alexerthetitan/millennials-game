// M-145: baked poses, 30 a second, as the clips of a .glb (pack.mjs here and in ../shoulder; needs `npm install` in tools/gltf).
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
export const repo = new URL('../../../', import.meta.url).pathname, FPS = 30;
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { Document, NodeIO } = require('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions'), { dedup, resample } = require('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** `clips`: [name, { hips, q }]. */
export async function write(file, clips) {
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene(), nodes = new Map(), times = new Map();
  const node = (name) => { if (!nodes.has(name)) { const n = doc.createNode(name); nodes.set(name, n); scene.addChild(n); } return nodes.get(name); };
  for (const [name, { hips, q }] of clips) {
    const made = doc.createAnimation(name), n = hips.length;
    if (!times.has(n)) times.set(n, doc.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: n }, (_, i) => i / FPS)).setBuffer(buffer));
    const add = (bone, what, type, array) => { const s = doc.createAnimationSampler().setInput(times.get(n)).setOutput(doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)); made.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node(bone)).setTargetPath(what).setSampler(s)); };
    add('Hips', 'translation', 'VEC3', Float32Array.from(hips.flat()));
    for (const [bone, list] of Object.entries(q)) {
      let last;
      add(bone, 'rotation', 'VEC4', Float32Array.from(list.flatMap((v) => { const size = Math.hypot(...v), dot = last ? v.reduce((a, x, i) => a + x * last[i], 0) : 1; last = v.map((x) => x / size * (dot < 0 ? -1 : 1)); return last; })));
    }
  }
  await doc.transform(resample({ ready: MeshoptEncoder.ready, tolerance: 4e-4 }), dedup());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(repo, file), doc);
  console.log(file, Math.round(statSync(join(repo, file)).size / 1024) + ' KB', clips.map(([name]) => name).join(' '));
}
