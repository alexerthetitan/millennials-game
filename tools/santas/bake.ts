// M-192: the three Santas as they stay in the stairwell, out of the film's own models (project library: design/santa-cutscene/film/src-v2).
// FILM=<that folder> OUT=<folder> node tools/santas/bake.ts   (then tools/santas/atlas.mjs paints the picture they share)
// → shared/santas/left.glb: lying as the film leaves them, few triangles, the stairwell's lamp and their own shadows in the corners' colours;
// → shared/santas/waiting.json: their outlines as they play, flat, for the panes of the building's door.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { createDriver } from '../../shared/sebi/driver.ts';
import { withMoves } from '../../shared/characters/moves.ts';
type Any = any;
const FILM = process.env.FILM!, OUT = process.env.OUT ?? 'logs/m192/bake', repo = join(import.meta.dirname, '..', '..');
mkdirSync(OUT, { recursive: true });
(globalThis as Any).self ??= globalThis;
await Promise.all([(MeshoptDecoder as Any).ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const { Char, V, turn, play } = await import(join(FILM, 'rig.ts')) as Any;

/** A model without its pictures; the names of its materials stay. */
async function read(file: string) {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString());
  for (const k of ['textures', 'images', 'samplers']) delete j[k];
  j.materials = (j.materials ?? []).map((m: Any) => ({ name: m.name }));
  for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = (j[k] ?? []).filter((x: string) => /meshopt|quantization/.test(x));
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]);
  const h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + t.length + b.length - 20 - n, 8); h.writeUInt32LE(t.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  const o = Buffer.concat([h, t, b.subarray(20 + n)]);
  return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as Any).parseAsync(o.buffer.slice(o.byteOffset, o.byteOffset + o.length) as ArrayBuffer, '');
}
const his = await read(join(repo, 'shared/sebi/phone/sebi.glb')), sebi = new Char(his.scene, withMoves(his.animations, (await read(join(repo, 'shared/sebi/moves.glb'))).animations));
const WHO = ['mos', 'slab', 'rotund'] as const, SCALE = { mos: 1, slab: 1.06, rotund: .95 };
const santas: Any = {};
for (const who of WHO) {
  const g = await read(join(FILM, who + '.glb'));
  // (Their forearms have one twist bone fewer than ours: the driver turns a spare one.)
  const spare = ['Left', 'Right'].map((side) => { const bone = new THREE.Bone(); bone.name = side + 'LowerArmTwist2'; g.scene.getObjectByName(side + 'LowerArm')!.add(bone); return bone; });
  const drive = createDriver(g.scene); for (const bone of spare) bone.removeFromParent();
  const c = new Char(g.scene);
  c.drive = drive; c.soften(); c.root.scale.setScalar(SCALE[who]); santas[who] = c;
}

// ── The picture's tiles (2048 wide): bodies in three quarters; faces, hands and the small things in the fourth ──
type Tile = [x: number, y: number, size: number];
export const TILE = (who: number, material: string): Tile => /tripo/.test(material) ? [who % 2 * 1024, who >> 1 << 10, 1024] : /Face/.test(material) ? [1024 + who % 2 * 512, 1024 + (who >> 1) * 512, 512]
  : /Hands/.test(material) ? [1536, 1536, 256] : /Eye/.test(material) ? [1792, 1536, 128] : /Iris/.test(material) ? [1920, 1536, 128] : /Mouth/.test(material) ? [1536, 1792, 256] : [1800, 1800, 16];

interface Soup { pos: number[]; uv: number[]; index: number[] }
const v = new THREE.Vector3();
/** The posed skin, one part after another, each simplified by itself. */
function skin(c: Any, who: number, much: (material: string, name: string) => number): Soup {
  const out: Soup = { pos: [], uv: [], index: [] };
  c.root.updateMatrixWorld(true);
  for (const m of c.meshes) {
    const name = m.material.name, share = much(name, m.name + m.parent.name); if (!share) continue;
    const g = m.geometry, n = g.attributes.position.count, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), T = TILE(who, name);
    m.skeleton.update();
    for (let i = 0; i < n; i++) {
      m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); v.toArray(pos, i * 3);
      const a = g.attributes.uv, x = a ? a.getX(i) : .5, y = a ? a.getY(i) : .5, w = (k: number) => Math.min(.999, Math.max(.001, k - Math.floor(k === 1 ? 0 : k)));
      uv[i * 2] = (T[0] + w(x) * T[2]) / 2048; uv[i * 2 + 1] = (T[1] + w(y) * T[2]) / 2048;
    }
    const all = Uint32Array.from(g.index.array), goal = Math.max(24, Math.floor(all.length * share / 3)) * 3;
    let [index, error] = MeshoptSimplifier.simplifyWithAttributes(all, pos, 3, uv, 2, [1.2, 1.2], null, goal, .06, []);
    if (index.length > goal * 1.5) [index, error] = MeshoptSimplifier.simplifySloppy(all, pos, 3, null, goal, .05) as Any;
    const base = out.pos.length / 3, map = new Map<number, number>();
    for (const i of index) { if (!map.has(i)) { map.set(i, base + map.size); out.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); out.uv.push(uv[i * 2], uv[i * 2 + 1]); } out.index.push(map.get(i)!); }
    console.log(WHO[who], m.name, name.slice(0, 12), all.length / 3, '→', index.length / 3, 'error', (error * 100).toFixed(1) + '%');
  }
  return out;
}

// ── Lying ─────────────────────────────────────────────────────────────────────────────────────
/** Metres from the landing's north-west corner; free of the front door's leaf, of the way between the flights and of Adiță's hands. */
export const LIE: Record<string, { x: number; z: number; yaw: number }> = JSON.parse(process.env.LIE ?? 'null') ?? { mos: { x: 1.72, z: 1.27, yaw: 278 }, slab: { x: .56, z: 2.02, yaw: 0 }, rotund: { x: 1.36, z: .69, yaw: 88 } };
const dead: Any = {
  mos(c: Any, p: Any) { turn(c, p, 'Head', 0, 40); turn(c, p, 'LeftUpperArm', 0, 30, 0); turn(c, p, 'RightUpperLeg', 0, 16, 0); turn(c, p, 'LeftUpperLeg', 0, -8, 0); },
  slab(c: Any, p: Any) { turn(c, p, 'Head', 0, -35); turn(c, p, 'LeftUpperArm', 0, 95, 0); turn(c, p, 'LeftUpperLeg', 0, -10, 0); },
  rotund(c: Any, p: Any) { turn(c, p, 'Head', 0, 50); turn(c, p, 'LeftUpperLeg', 0, -22, 0); turn(c, p, 'RightUpperArm', 0, -60, 0); },
};
const lying = WHO.map((who, k) => {
  const c = santas[who], p = sebi.clip('SlipFallBack', sebi.acts.SlipFallBack.duration, false), at = LIE[who];
  p.p.y *= c.P.Hips.y / sebi.P.Hips.y; dead[who](c, p);
  c.place(at.x, 0, at.z, at.yaw); c.apply(p); c.face({ eyes_wide: .7, scared_mouth: .7, brows_scared: .6 });
  const s = skin(c, k, (m, n) => /Face/.test(m) ? .12 : /tripo/.test(m) ? /Coat/.test(n) ? .02 : /Trousers/.test(n) ? .028 : /Boots/.test(n) ? .035 : /Hat/.test(n) ? .06 : /Head/.test(n) ? .07 : .05 : /Hands/.test(m) ? .1 : /Eye|Iris/.test(m) ? .1 : /Mouth/.test(m) ? .03 : .15);
  let low = 9, x0 = 9, x1 = -9, z0 = 9, z1 = -9, top = 0; for (let i = 0; i < s.pos.length; i += 3) { low = Math.min(low, s.pos[i + 1]); top = Math.max(top, s.pos[i + 1]); x0 = Math.min(x0, s.pos[i]); x1 = Math.max(x1, s.pos[i]); z0 = Math.min(z0, s.pos[i + 2]); z1 = Math.max(z1, s.pos[i + 2]); }
  // Flat on the floor: what the pose has under it is pressed up, what is above stays.
  for (let i = 1; i < s.pos.length; i += 3) if (s.pos[i] < .012) s.pos[i] = .012;
  console.log(who, `lowest ${low.toFixed(3)} top ${top.toFixed(2)} x ${x0.toFixed(2)}–${x1.toFixed(2)} z ${z0.toFixed(2)}–${z1.toFixed(2)}`, s.index.length / 3, 'triangles', s.pos.length / 3, 'corners');
  return s;
});
const all: Soup = { pos: [], uv: [], index: [] };
for (const s of lying) { const base = all.pos.length / 3; for (const k of s.pos) all.pos.push(k); for (const k of s.uv) all.uv.push(k); for (const i of s.index) all.index.push(i + base); }

// ── Light: the lamp over the middle of the landing, and what of the room each corner sees ──
const N = all.pos.length / 3, normal = new Float32Array(N * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3();
{ // Smooth across the seams: by place.
  const at = new Map<string, THREE.Vector3>(), key = (i: number) => [0, 1, 2].map((k) => Math.round(all.pos[i * 3 + k] * 2000)).join();
  for (let t = 0; t < all.index.length; t += 3) {
    const [i, j, k] = all.index.slice(t, t + 3);
    a.fromArray(all.pos, i * 3); b.fromArray(all.pos, j * 3).sub(a); c3.fromArray(all.pos, k * 3).sub(a); b.cross(c3);
    for (const q of [i, j, k]) { const s = key(q); if (!at.has(s)) at.set(s, new THREE.Vector3()); at.get(s)!.add(b); }
  }
  for (let i = 0; i < N; i++) at.get(key(i))!.clone().normalize().toArray(normal, i * 3);
}
const SIZE = 420, HALF = 2.4, CENTRE = new THREE.Vector3(1.5, .2, 1.5);
/** What is seen from far away along `way`: how far each point lies behind the first thing there. */
function seen(way: THREE.Vector3) {
  const right = new THREE.Vector3(0, 1, 0).cross(way); if (right.lengthSq() < .01) right.set(1, 0, 0); right.normalize();
  const up = way.clone().cross(right), depth = new Float32Array(SIZE * SIZE).fill(-1e9), P = new Float32Array(N * 3);
  const put = (x: number, y: number, z: number): [number, number, number] => { v.set(x, y, z).sub(CENTRE); return [(v.dot(right) / HALF + 1) * SIZE / 2, (v.dot(up) / HALF + 1) * SIZE / 2, v.dot(way)]; };
  for (let i = 0; i < N; i++) P.set(put(all.pos[i * 3], all.pos[i * 3 + 1], all.pos[i * 3 + 2]), i * 3);
  for (let t = 0; t < all.index.length; t += 3) {
    const [i, j, k] = [all.index[t] * 3, all.index[t + 1] * 3, all.index[t + 2] * 3], [ax, ay, az, bx, by, bz, cx, cy, cz] = [P[i], P[i + 1], P[i + 2], P[j], P[j + 1], P[j + 2], P[k], P[k + 1], P[k + 2]];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(SIZE - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(SIZE - 1, Math.max(ax, bx, cx)); x++) {
      const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area, w = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area, q = 1 - u - w;
      if (u < 0 || w < 0 || q < 0) continue;
      const d = u * az + w * bz + q * cz; if (d > depth[y * SIZE + x]) depth[y * SIZE + x] = d;
    }
  }
  return (x: number, y: number, z: number, off = .022) => { const [px, py, d] = put(x, y, z), X = Math.round(px), Y = Math.round(py); return X < 0 || Y < 0 || X >= SIZE || Y >= SIZE || depth[Y * SIZE + X] < d + off ? 1 : 0; };
}
const WAYS = 90, sky = new Float32Array(N), weight = new Float32Array(N), GRID = 62, floor = new Float32Array(GRID * GRID), floorAt = (i: number): [number, number] => [3 * (i % GRID) / (GRID - 1), 2.98 * Math.floor(i / GRID) / (GRID - 1)];
let sum = 0;
for (let k = 0; k < WAYS; k++) {
  const y = (k + .5) / WAYS, r = Math.sqrt(1 - y * y), way = new THREE.Vector3(r * Math.cos(k * 2.39996), y, r * Math.sin(k * 2.39996)), look = seen(way);
  for (let i = 0; i < N; i++) { const d = Math.max(0, way.x * normal[i * 3] + way.y * normal[i * 3 + 1] + way.z * normal[i * 3 + 2]); weight[i] += d; if (d) sky[i] += d * look(all.pos[i * 3], all.pos[i * 3 + 1], all.pos[i * 3 + 2]); }
  sum += y; for (let i = 0; i < floor.length; i++) { const [x, z] = floorAt(i); floor[i] += y * look(x, 0, z, .004); }
}
const lamp = new THREE.Vector3(1.5, 2.5, 1.49), down = seen(new THREE.Vector3(0, 1, 0)), color = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  a.fromArray(all.pos, i * 3); b.copy(lamp).sub(a); const far = b.length(), lit = Math.max(0, b.divideScalar(far).dot(c3.fromArray(normal, i * 3))) * (2.4 / far) ** 2 * (.35 + .65 * down(a.x, a.y, a.z, .05)), open = weight[i] ? sky[i] / weight[i] : 0;
  // Turned away from the lamp and pressed to the floor: nearly black.
  const l = Math.min(1, .16 + .34 * open + .62 * lit * (.4 + .6 * open)); color.set([l, l * .985, l * .95], i * 3);
}

if (process.env.PREVIEW) { // From above, by who it is.
  const S = 900, k = S / 3.2, px = new Uint8Array(S * S * 3).fill(120), z = new Float32Array(S * S).fill(-9), starts = lying.map((_, i) => lying.slice(0, i).reduce((n, s) => n + s.pos.length / 3, 0));
  for (let t = 0; t < all.index.length; t += 3) {
    const q = [0, 1, 2].map((o) => { const i = all.index[t + o]; return [(all.pos[i * 3] + .1) * k, (all.pos[i * 3 + 2] + .1) * k, all.pos[i * 3 + 1], color[i * 3]]; }), who = starts.filter((s) => s <= all.index[t]).length - 1, tone = [[255, 120, 120], [120, 255, 120], [130, 160, 255]][who];
    const [[ax, ay, az, al], [bx, by, bz, bl], [cx, cy, cz, cl]] = q, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!area) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(S - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(S - 1, Math.max(ax, bx, cx)); x++) {
      const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area, w = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area, r = 1 - u - w; if (u < 0 || w < 0 || r < 0) continue;
      const h = u * az + w * bz + r * cz, o = y * S + x; if (h > z[o]) { z[o] = h; const l = u * al + w * bl + r * cl; px.set(tone.map((c) => c * l), o * 3); }
    }
  }
  writeFileSync(join(OUT, 'above.ppm'), Buffer.concat([Buffer.from(`P6 ${S} ${S} 255\n`), px]));
}

// ── At the door, before the film: the three playing ───────────────────────────────────────────
/** Frames kept, how many of the film's from one to the next. */
const FRAMES = 14, EVERY = 6, FROM = { mos: 0, slab: 40, rotund: 90 } as const;
const waiting = { fps: 24 / EVERY, frames: FRAMES, who: [] as Any[] }, sheet = JSON.parse(readFileSync(join(FILM, 'play.json'), 'utf8')), sax = new THREE.Group();
(await read(join(FILM, 'sax.glb'))).scene.traverse((o: Any) => { if (o.isMesh) { o.updateWorldMatrix(true, false); sax.add(new THREE.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld))); } });
for (const who of WHO) {
  const c = santas[who], k = sheet[who], frames: Float32Array[] = [], tint: number[] = [];
  c.face({}); c.place(0, 0, 0, 0);
  // One list of points and triangles for all the frames: chosen on the first.
  const parts: { m: Any; keep: number[]; tone: number }[] = [], index: number[] = []; let base = 0;
  const horn = new THREE.Group(), hornKeep: { m: THREE.Mesh; keep: number[] }[] = [];
  for (let f = 0; f < FRAMES; f++) {
    const i = Math.round(FROM[who] + f * EVERY) % k.n, out: number[] = [];
    c.apply(play(k, i / k.fps));
    for (const m of c.meshes) {
      const name = m.name + m.parent.name; if (!/Coat|Trousers|Hat|Head|Hands|Boots/.test(name)) continue;
      m.skeleton.update();
      if (!f) {
        const n = m.geometry.attributes.position.count, pos = new Float32Array(n * 3), whole = Uint32Array.from(m.geometry.index.array);
        for (let j = 0; j < n; j++) { m.getVertexPosition(j, v); v.applyMatrix4(m.matrixWorld).toArray(pos, j * 3); }
        const goal = 3 * (/Coat/.test(name) ? 240 : /Head|Hat/.test(name) ? 110 : /Trousers/.test(name) ? 90 : 60), [some] = MeshoptSimplifier.simplifySloppy(whole, pos, 3, null, goal, .2) as Any, map = new Map<number, number>(), keep: number[] = [];
        for (const j of some) { if (!map.has(j)) { map.set(j, base + keep.length); keep.push(j); } index.push(map.get(j)!); }
        base += keep.length; parts.push({ m, keep, tone: /Head/.test(name) ? 1 : /Hands/.test(name) ? 2 : /Boots|Trousers/.test(name) ? 3 : 0 });
        for (const _ of keep) tint.push(parts.at(-1)!.tone);
      }
      for (const j of parts.find((p) => p.m === m)!.keep) { m.getVertexPosition(j, v); v.applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z); }
    }
    horn.position.fromArray(k.hornP, i * 3); horn.quaternion.fromArray(k.hornQ, i * 4); horn.updateMatrix();
    for (const m of sax.children as THREE.Mesh[]) {
      const P = m.geometry.attributes.position;
      if (!f) {
        const pos = Float32Array.from({ length: P.count * 3 }, (_, j) => P.array.length === P.count * 3 && !(P as Any).normalized ? P.array[j] : [P.getX(Math.floor(j / 3)), P.getY(Math.floor(j / 3)), P.getZ(Math.floor(j / 3))][j % 3]), whole = m.geometry.index ? Uint32Array.from(m.geometry.index.array) : Uint32Array.from({ length: P.count }, (_, j) => j);
        const [some] = MeshoptSimplifier.simplifySloppy(whole, pos, 3, null, 3 * Math.ceil(150 / sax.children.length), .2) as Any, map = new Map<number, number>(), keep: number[] = [];
        for (const j of some) { if (!map.has(j)) { map.set(j, base + keep.length); keep.push(j); } index.push(map.get(j)!); }
        base += keep.length; hornKeep.push({ m, keep }); for (const _ of keep) tint.push(4);
      }
      for (const j of hornKeep.find((h) => h.m === m)!.keep) { v.fromBufferAttribute(P, j).applyMatrix4(horn.matrix).applyMatrix4(c.root.matrixWorld); out.push(v.x, v.y, v.z); }
    }
    frames.push(Float32Array.from(out));
  }
  const points = Int16Array.from(frames.flatMap((f) => [...f].map((x) => Math.round(x * 8000))));
  waiting.who.push({ name: who, corners: base, index: Buffer.from(Uint16Array.from(index).buffer).toString('base64'), tint: tint.join(''), points: Buffer.from(points.buffer).toString('base64') });
  const xs = frames.flatMap((f) => [...f].filter((_, j) => j % 3 === 0)), ys = frames.flatMap((f) => [...f].filter((_, j) => j % 3 === 1));
  console.log('waiting', who, base, 'corners', index.length / 3, 'triangles, x', xs.reduce((a, b) => Math.min(a, b)).toFixed(2), xs.reduce((a, b) => Math.max(a, b)).toFixed(2), 'top', ys.reduce((a, b) => Math.max(a, b)).toFixed(2));
}
writeFileSync(join(OUT, 'waiting.json'), JSON.stringify(waiting)); console.log('waiting.json', Math.round(JSON.stringify(waiting).length / 1024) + ' KB');

// ── Written ───────────────────────────────────────────────────────────────────────────────────
const require = (await import('node:module')).createRequire(join(process.env.GLTF ?? join(repo, 'tools/gltf'), 'package.json'));
const { Document, NodeIO } = require('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } = require('@gltf-transform/extensions'), { reorder, quantize } = require('@gltf-transform/functions');
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
const mesh = (name: string, attributes: Record<string, [string, Float32Array]>, index: Uint32Array) => {
  const p = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(index.length && Math.max(...new Set(index)) < 65536 ? Uint16Array.from(index) : index).setBuffer(buffer));
  for (const [k, [type, array]] of Object.entries(attributes)) p.setAttribute(k, doc.createAccessor().setType(type).setArray(array).setBuffer(buffer));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
};
mesh('bodies', { POSITION: ['VEC3', Float32Array.from(all.pos)], TEXCOORD_0: ['VEC2', Float32Array.from(all.uv)], COLOR_0: ['VEC3', color] }, Uint32Array.from(all.index));
{ // Their shadow: black, as much of it as they take of the light.
  const pos = new Float32Array(GRID * GRID * 3), tint = new Float32Array(GRID * GRID * 4), index: number[] = [];
  for (let i = 0; i < GRID * GRID; i++) { const [x, z] = floorAt(i); pos.set([x, 0, z], i * 3); tint.set([0, 0, 0, Math.min(.86, 1.05 * (1 - floor[i] / sum))], i * 4); }
  for (let y = 0; y < GRID - 1; y++) for (let x = 0; x < GRID - 1; x++) { const i = y * GRID + x; if (Math.max(tint[i * 4 + 3], tint[i * 4 + 7], tint[(i + GRID) * 4 + 3], tint[(i + GRID) * 4 + 7]) > .03) index.push(i, i + GRID, i + 1, i + 1, i + GRID, i + GRID + 1); }
  const map = new Map<number, number>(), P: number[] = [], C: number[] = [], I = index.map((i) => { if (!map.has(i)) { map.set(i, map.size); P.push(...pos.slice(i * 3, i * 3 + 3)); C.push(...tint.slice(i * 4, i * 4 + 4)); } return map.get(i)!; });
  mesh('shade', { POSITION: ['VEC3', Float32Array.from(P)], COLOR_0: ['VEC4', Float32Array.from(C)] }, Uint32Array.from(I));
}
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 13, quantizeTexcoord: 12, quantizeColor: 8 }));
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const bin = await io.writeBinary(doc); writeFileSync(join(OUT, 'left.glb'), bin); console.log('left.glb', Math.round(bin.length / 1024) + ' KB', all.index.length / 3, 'triangles');
