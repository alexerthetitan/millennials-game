// M-117: the four bodies of a film.bin as the game draws them, clothes' shapes and twist bones included (shared/sebi/driver.ts): what
// hands.py keeps the hands out of. node worn.mjs FILM OUT FROM: OUT/worn-<who>.bin, for each picture from FROM seconds on every point
// of skin-<who>.json that hands.py keeps, metres.
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createDriver } from '../../shared/sebi/driver.ts';
import { readFilm } from '../../shared/redbed.ts';
const [, , FILM, OUT, FROM] = process.argv, KIND = { 5126: ['getFloat32', 4, 1], 5125: ['getUint32', 4, 1], 5123: ['getUint16', 2, 65535], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5120: ['getInt8', 1, 127] };
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, SKIP = /Eyes|Mouth|Hair|Hat|Face|Bracelet/;
await MeshoptDecoder.ready;
const bytes = readFileSync(FILM), film = readFilm(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)), f0 = Math.floor(Number(FROM) * film.fps);
for (const [k, who] of film.who.entries()) {
  const file = readFileSync(new URL(`../../shared/players/tv/${who}.glb`, import.meta.url)), size = file.readUInt32LE(12), j = JSON.parse(file.subarray(20, 20 + size)), bin = file.subarray(28 + size), done = new Map();
  const view = (i) => { if (!done.has(i)) { const v = j.bufferViews[i], m = v.extensions?.EXT_meshopt_compression; let data;
    if (m) { data = new Uint8Array(m.count * m.byteStride); MeshoptDecoder.decodeGltfBuffer(data, m.count, m.byteStride, bin.subarray(m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength), m.mode, m.filter); } else data = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    done.set(i, { data, stride: m?.byteStride ?? v.byteStride }); } return done.get(i); };
  const run = (bufferView, offset, type, w, count, full) => { const [get, b] = KIND[type], { data, stride } = view(bufferView), step = stride ?? w * b, d = new DataView(data.buffer, data.byteOffset, data.byteLength), out = new Float32Array(count * w);
    for (let n = 0; n < count; n++) for (let c = 0; c < w; c++) out[n * w + c] = d[get](offset + n * step + c * b, true) / full; return out; };
  const read = (i) => { const a = j.accessors[i], w = WIDE[a.type], full = a.normalized ? KIND[a.componentType][2] : 1, out = a.bufferView === undefined ? new Float32Array(a.count * w) : run(a.bufferView, a.byteOffset ?? 0, a.componentType, w, a.count, full);
    if (a.sparse) { const at = run(a.sparse.indices.bufferView, a.sparse.indices.byteOffset ?? 0, a.sparse.indices.componentType, 1, a.sparse.count, 1), v = run(a.sparse.values.bufferView, a.sparse.values.byteOffset ?? 0, a.componentType, w, a.sparse.count, full); at.forEach((n, x) => { for (let c = 0; c < w; c++) out[n * w + c] = v[x * w + c]; }); }
    return out; };
  const joints = new Set(j.skins.flatMap((s) => s.joints)), nodes = j.nodes.map((n, i) => { const o = joints.has(i) ? new THREE.Bone() : new THREE.Object3D(); o.name = n.name ?? ''; if (n.matrix) { o.matrix.fromArray(n.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); } if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
  j.nodes.forEach((n, i) => { for (const c of n.children ?? []) nodes[i].add(nodes[c]); });
  const root = new THREE.Group(); for (const i of j.scenes[j.scene ?? 0].nodes) root.add(nodes[i]);
  const parts = [];
  j.nodes.forEach((n, i) => { if (n.mesh === undefined || n.skin === undefined) return; const m = j.meshes[n.mesh], names = m.extras?.targetNames ?? [], s = j.skins[n.skin];
    const much = names.map(() => 0); nodes[i].morphTargetDictionary = Object.fromEntries(names.map((x, y) => [x, y])); nodes[i].morphTargetInfluences = much;
    const bind = read(s.inverseBindMatrices), inverse = s.joints.map((_, x) => new THREE.Matrix4().fromArray(bind, x * 16));
    for (const p of m.primitives) if (!SKIP.test(n.name)) parts.push({ much, inverse, bones: s.joints.map((b) => nodes[b]), at: read(p.attributes.POSITION), joint: read(p.attributes.JOINTS_0), weight: read(p.attributes.WEIGHTS_0), shapes: (p.targets ?? []).map((x) => x.POSITION === undefined ? undefined : read(x.POSITION)) }); });
  root.updateMatrixWorld(true);
  const settle = createDriver(root), by = Object.fromEntries(nodes.filter((o) => o.isBone).map((o) => [o.name, o])), count = parts.reduce((n, p) => n + p.at.length / 3, 0), out = new Float32Array((film.frames - f0) * count * 3); let o = 0; const seen = new Map();
  for (let f = f0; f < film.frames; f++) {
    film.bones.forEach((name, i) => by[name]?.quaternion.fromArray(film.turns[k], (f * film.bones.length + i) * 4).normalize()); by.Hips.position.fromArray(film.hips[k], f * 3);
    root.updateMatrixWorld(true); settle(); root.updateMatrixWorld(true);
    for (const p of parts) { const M = p.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, p.inverse[i]).elements), on = p.much.map((x, i) => [x, p.shapes[i]]).filter(([x, s]) => x && s);
      for (let i = 0; i < p.at.length / 3; i++) { let x = p.at[i * 3], y = p.at[i * 3 + 1], z = p.at[i * 3 + 2]; for (const [w, s] of on) { x += w * s[i * 3]; y += w * s[i * 3 + 1]; z += w * s[i * 3 + 2]; }
        let X = 0, Y = 0, Z = 0, all = 0; for (let c = 0; c < 4; c++) { const w = p.weight[i * 4 + c]; if (!w) continue; const e = M[p.joint[i * 4 + c]]; all += w; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); }
        out[o++] = X / all; out[o++] = Y / all; out[o++] = Z / all; } }
    for (const n of nodes) for (const [name, i] of Object.entries(n.morphTargetDictionary ?? {})) if (n.morphTargetInfluences[i]) seen.set(name, Math.max(seen.get(name) ?? 0, n.morphTargetInfluences[i]));
  }
  writeFileSync(`${OUT}/worn-${who}.bin`, Buffer.from(out.buffer)); console.log(who, count, 'points', film.frames - f0, 'pictures', [...seen].filter(([n]) => /hip|sp_/.test(n)).map(([n, x]) => `${n} ${x.toFixed(2)}`).join(' '));
}
