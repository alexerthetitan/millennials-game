// M-126: the saxophone light enough for a phone: the design's 36,000 triangles down to ITEM's few thousand, its ten
// materials to one with the colours on the vertices. Writes shared/items/saxophone.glb (y up, resting on y = 0, as drawn).
// Run: node tools/sax/light.mjs SAXOPHONE.glb [OUT.glb]   (needs `npm install` in tools/gltf; GLTF=<that folder> if it is elsewhere)
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const from = createRequire(join(process.env.GLTF ?? join(root, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = from('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = from('@gltf-transform/extensions');
const { dedup, flatten, join: merge, prune, quantize, reorder, simplifyPrimitive, weld } = from('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptSimplifier } = from('meshoptimizer');

const [src, out = join(root, 'shared', 'items', 'saxophone.glb')] = process.argv.slice(2);
/** Share of the triangles each part keeps, how far (of its size) it may move, metal or not. Felt and cork are never seen. */
const PART = {
  Sax_Body: [.2, .006], Sax_Inside: [.15, .01], Sax_Engrave: [.05, .02], Sax_Key: [.17, .012], Sax_Cork: [1, .01], Sax_Ebonite: [.4, .01],
  Sax_Reed: [1, .01], Sax_Pad: [.2, .02], Sax_Pearl: [.4, .02],
};
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src), it = doc.getRoot();
await doc.transform(flatten(), dedup());
const buffer = it.listBuffers()[0];
const metal = doc.createMaterial('Sax').setMetallicFactor(.4).setRoughnessFactor(.32), dull = doc.createMaterial('SaxDull').setMetallicFactor(0).setRoughnessFactor(.45);
for (const mesh of it.listMeshes()) for (const p of mesh.listPrimitives()) {
  const m = p.getMaterial(), part = PART[m.getName()];
  if (!part) { p.dispose(); continue; }
  for (const name of p.listSemantics()) if (name !== 'POSITION' && name !== 'NORMAL') p.setAttribute(name, null);
  const normal = p.getAttribute('NORMAL');
  // Welded by place alone, or every hard edge is a border that stays.
  p.setAttribute('NORMAL', null);
  await weldOne(p);
  simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: part[0], error: part[1] });
  normal?.dispose();
  const count = p.getAttribute('POSITION').getCount(), brass = m.getMetallicFactor() > .5, [r, g, b] = m.getBaseColorFactor().map((x, i) => brass ? x * [.8, .62, .35][i] : x), colour = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colour.set([r, g, b], i * 3);
  p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(colour).setBuffer(buffer));
  smooth(p);
  p.setMaterial(m.getMetallicFactor() > .5 ? metal : dull);
}
async function weldOne(p) { const { weldPrimitive } = from('@gltf-transform/functions'); weldPrimitive(p, { overwrite: true }); }
/** Normals from the triangles, corners sharper than 50 degrees split. */
function smooth(p) {
  const pos = p.getAttribute('POSITION').getArray(), col = p.getAttribute('COLOR_0').getArray(), ix = p.getIndices().getArray(), n = ix.length / 3;
  const face = [], round = new Map();
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [0, 1, 2].map((k) => [...pos.slice(ix[t * 3 + k] * 3, ix[t * 3 + k] * 3 + 3)]);
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    face.push([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
    for (let k = 0; k < 3; k++) (round.get(ix[t * 3 + k]) ?? round.set(ix[t * 3 + k], []).get(ix[t * 3 + k])).push(t);
  }
  const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const P = [], N = [], C = [], I = [], have = new Map();
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const v = ix[t * 3 + k], mine = unit(face[t]);
    const sum = [0, 0, 0];
    for (const o of round.get(v)) { const f = unit(face[o]); if (f[0] * mine[0] + f[1] * mine[1] + f[2] * mine[2] > Math.cos(50 * Math.PI / 180)) for (let i = 0; i < 3; i++) sum[i] += face[o][i]; }
    const nn = unit(sum), key = v + '|' + nn.map((x) => Math.round(x * 50)).join();
    if (!have.has(key)) { have.set(key, P.length / 3); P.push(...pos.slice(v * 3, v * 3 + 3)); N.push(...nn); C.push(...col.slice(v * 3, v * 3 + 3)); }
    I.push(have.get(key));
  }
  const make = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  p.setAttribute('POSITION', make('VEC3', new Float32Array(P))).setAttribute('NORMAL', make('VEC3', new Float32Array(N))).setAttribute('COLOR_0', make('VEC3', new Float32Array(C)))
    .setIndices(make('SCALAR', new Uint16Array(I)));
}
await doc.transform(prune(), merge(), prune());
const node = it.listNodes().filter((n) => n.getMesh());
node.forEach((n) => n.setName('saxofon'));
let tris = 0, verts = 0;
for (const m of it.listMeshes()) for (const p of m.listPrimitives()) { tris += p.getIndices().getCount() / 3; verts += p.getAttribute('POSITION').getCount(); console.log(p.getMaterial().getName(), p.getIndices().getCount() / 3); }
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizeColor: 8 }));
if (process.env.MESHOPT) doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(out, doc);
console.log(tris, 'triangles', verts, 'vertices', it.listMeshes().length, 'meshes', it.listMaterials().length, 'materials', node.length, 'nodes', (await import('node:fs')).statSync(out).size, 'bytes');
