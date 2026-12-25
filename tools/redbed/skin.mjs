// M-117: the skin of the four players' TV models (meshopt inside) as plain arrays for hands.py: node skin.mjs OUT. OUT/skin-<who>.json and .bin.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const OUT = process.argv[2], KIND = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array, 5122: Int16Array, 5120: Int8Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const FULL = { 5122: 32767, 5120: 127, 5123: 65535, 5121: 255 };
await MeshoptDecoder.ready;
for (const who of ['klax', 'alex', 'rada', 'marica']) {
  const file = readFileSync(new URL(`../../shared/players/tv/${who}.glb`, import.meta.url)), size = file.readUInt32LE(12), j = JSON.parse(file.subarray(20, 20 + size)), bin = file.subarray(28 + size), done = new Map();
  const view = (i) => { if (!done.has(i)) { const v = j.bufferViews[i], m = v.extensions?.EXT_meshopt_compression; let data;
    if (m) { data = new Uint8Array(m.count * m.byteStride); MeshoptDecoder.decodeGltfBuffer(data, m.count, m.byteStride, bin.subarray(m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength), m.mode, m.filter); } else data = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    done.set(i, { data, stride: m?.byteStride ?? v.byteStride }); } return done.get(i); };
  const read = (i) => { const a = j.accessors[i], K = KIND[a.componentType], w = WIDE[a.type], { data, stride } = view(a.bufferView), step = stride ?? w * K.BYTES_PER_ELEMENT, out = new Float32Array(a.count * w), d = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const get = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8', 5122: 'getInt16', 5120: 'getInt8' }[a.componentType];
    for (let n = 0; n < a.count; n++) for (let k = 0; k < w; k++) out[n * w + k] = d[get]((a.byteOffset ?? 0) + n * step + k * K.BYTES_PER_ELEMENT, true) / (a.normalized ? FULL[a.componentType] : 1);
    return out; };
  const parts = [], blobs = []; let at = 0; const put = (x) => { blobs.push(Buffer.from(x.buffer, x.byteOffset, x.byteLength)); const o = [at, x.length]; at += x.length; return o; };
  for (const n of j.nodes) if (n.mesh !== undefined && n.skin !== undefined) { const s = j.skins[n.skin], bind = put(read(s.inverseBindMatrices));
    for (const p of j.meshes[n.mesh].primitives) { const A = p.attributes; parts.push({ name: n.name, bones: s.joints.map((b) => j.nodes[b].name), bind, at: put(read(A.POSITION)), joint: put(read(A.JOINTS_0)), weight: put(read(A.WEIGHTS_0)), index: put(read(p.indices)) }); } }
  writeFileSync(`${OUT}/skin-${who}.bin`, Buffer.concat(blobs)); writeFileSync(`${OUT}/skin-${who}.json`, JSON.stringify(parts)); console.log(who, parts.map((p) => p.name).join(), at);
}
