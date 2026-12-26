// M-129: the grey patch behind Klax's left shoulder. The shirt's normals are right with the arms held out, as it was modelled; with the arm
// down (every pose of the game) the cloth at the armpit folds over and about a thousand of them face the wrong way and catch the lamp.
// klax-shirt.json holds, for the points round that armpit, normals fitted over 35 poses of the game: { at: place, was, normal }.
// Only the shirt's normals in shared/players/{tv,phone}/klax.glb change: every other byte of the data stays.
// Run after pack.mjs: node tools/players/shirt.mjs [tv|phone]   (needs `npm install` in tools/gltf). A second run changes nothing more.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), repo = join(here, '..', '..');
const { MeshoptDecoder, MeshoptEncoder } = createRequire(join(repo, 'tools', 'gltf', 'package.json'))('meshoptimizer');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const fix = JSON.parse(readFileSync(join(here, 'klax-shirt.json'), 'utf8')), EXT = 'EXT_meshopt_compression';
const REACH = .012; // metres: the phone's shirt has fewer points, each takes from those of the TV's round it

for (const size of process.argv[2] ? [process.argv[2]] : ['tv', 'phone']) {
  const file = join(repo, 'shared', 'players', size, 'klax.glb'), glb = readFileSync(file), long = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + long).toString()), bin = glb.subarray(28 + long, 28 + long + glb.readUInt32LE(20 + long));
  const prim = json.meshes.flatMap((m) => m.primitives).find((p) => json.materials[p.material].name === 'Klax_Tee');
  const read = (index) => {
    const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView], packed = view.extensions[EXT], out = new Uint8Array(packed.count * packed.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, packed.count, packed.byteStride, bin.subarray(packed.byteOffset ?? 0, (packed.byteOffset ?? 0) + packed.byteLength), packed.mode, packed.filter);
    const Type = { 5120: Int8Array, 5122: Int16Array, 5123: Uint16Array, 5126: Float32Array }[accessor.componentType], max = { 5120: 127, 5122: 32767, 5123: 65535, 5126: 1 }[accessor.componentType], all = new Type(out.buffer), step = packed.byteStride / Type.BYTES_PER_ELEMENT, from = (accessor.byteOffset ?? 0) / Type.BYTES_PER_ELEMENT;
    return { accessor, view, packed, at: (i) => [0, 1, 2].map((k) => all[i * step + from + k] / (accessor.normalized ? max : 1)) };
  };
  const place = read(prim.attributes.POSITION), normal = read(prim.attributes.NORMAL), n = place.accessor.count, node = json.nodes.find((x) => x.mesh !== undefined && json.meshes[x.mesh].primitives.includes(prim));
  if (normal.accessor.byteOffset || normal.packed.filter !== 'OCTAHEDRAL') throw new Error(`${size}: normals packed another way: ${JSON.stringify(normal.packed)}`);
  // The shirt's points in the file are quantized: back to the units the poses were read in (-.52 to .52 across the sleeves).
  const across = Math.max(...Array.from({ length: n }, (_, i) => Math.abs(place.at(i)[0]))), unit = .51875 / across;
  const all = new Float32Array(n * 4); let changed = 0;
  for (let i = 0; i < n; i++) {
    const p = place.at(i).map((v) => v * unit), own = normal.at(i), sum = [0, 0, 0]; let weight = 0, nearest = Infinity;
    for (let j = 0; j < fix.at.length; j++) {
      const d = Math.hypot(p[0] - fix.at[j][0], p[1] - fix.at[j][1], p[2] - fix.at[j][2]); if (d > REACH || size === 'tv' && d > 1e-3) continue;
      nearest = Math.min(nearest, d); const w = 1 / (d + 1e-3) ** 2; weight += w; for (let k = 0; k < 3; k++) sum[k] += fix.normal[j][k] * w;
    }
    const to = weight && nearest < REACH / 2 ? sum : own, size3 = Math.hypot(...to); for (let k = 0; k < 3; k++) all[i * 4 + k] = to[k] / size3;
    if (to !== own) changed++;
  }
  const stride = normal.packed.byteStride, filtered = MeshoptEncoder.encodeFilterOct(all, n, stride, stride === 4 ? 8 : 12), old = new Uint8Array(n * stride);
  // Points that stay keep the very bytes they had.
  MeshoptDecoder.decodeGltfBuffer(old, n, stride, bin.subarray(normal.packed.byteOffset ?? 0, (normal.packed.byteOffset ?? 0) + normal.packed.byteLength), normal.packed.mode, 'NONE');
  let kept = 0; for (let i = 0; i < n; i++) { const own = normal.at(i), long3 = Math.hypot(...own); if ([0, 1, 2].every((k) => Math.abs(all[i * 4 + k] - own[k] / long3) < 1e-6)) { filtered.set(old.subarray(i * stride, (i + 1) * stride), i * stride); kept++; } }
  const packed = MeshoptEncoder.encodeGltfBuffer(filtered, n, stride, normal.packed.mode), end = Math.ceil(bin.length / 4) * 4, room = (normal.packed.byteLength >= packed.length);
  const data = Buffer.alloc(room ? bin.length : Math.ceil((end + packed.length) / 4) * 4); bin.copy(data); const start = room ? normal.packed.byteOffset ?? 0 : end; data.set(packed, start);
  normal.packed.byteOffset = start; normal.packed.byteLength = packed.length; json.buffers[normal.packed.buffer].byteLength = Math.max(json.buffers[normal.packed.buffer].byteLength, room ? 0 : start + packed.length);
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, ' ')]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + data.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16); mid.writeUInt32LE(data.length, 0); mid.write('BIN\0', 4);
  writeFileSync(file, Buffer.concat([head, text, mid, data]));
  console.log(`${size}: ${changed} of ${n} normals set, ${kept} kept as they were, node ${node?.name}, unit ${unit.toFixed(4)}, ${room ? 'in place' : 'at the end'}`);
}
