// M-115a: a film picture's fill is on the front of a face; the scalp, which is the same mesh under the hair, gets none of it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { dress, usePersonKit } from '../shared/characters/person.ts';

/** The file without its pictures: only the shapes and the materials' names count here. */
function bare(file: Buffer) {
  const size = file.readUInt32LE(12), json = JSON.parse(file.toString('utf8', 20, 20 + size)) as Record<string, unknown> & { materials: { name: string }[]; extensionsUsed?: string[]; extensionsRequired?: string[] };
  json.materials = json.materials.map(({ name }) => ({ name }));
  delete json.textures; delete json.images;
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, ' ')]), rest = file.subarray(20 + size);
  const out = Buffer.alloc(20 + head.length + rest.length);
  file.copy(out, 0, 0, 20); out.writeUInt32LE(out.length, 8); out.writeUInt32LE(head.length, 12); head.copy(out, 20); rest.copy(out, 20 + head.length);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer;
}

for (const who of ['alex', 'rada', 'marica', 'klax']) test(`${who}: the fill is for the face, not for the back of the head`, async () => {
  const bytes = readFileSync(new URL(`../shared/players/tv/${who}.glb`, import.meta.url));
  Object.assign(globalThis, { self: globalThis });
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bare(bytes), '');
  const model = gltf.scene;
  usePersonKit((source) => { const m = source.clone(); if (/_Face/.test(m.name)) m.userData = { ...m.userData, fills: true }; return m; });
  try { dress(model); } finally { usePersonKit(undefined); }
  let face: THREE.Mesh | undefined;
  const eyes = new THREE.Box3(), point = new THREE.Vector3();
  model.traverse((it) => {
    const mesh = it as THREE.Mesh, name = mesh.isMesh ? (mesh.material as THREE.Material).name : '';
    if (/_Face/.test(name)) face = mesh;
    if (/_Eye/.test(name)) for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) eyes.expandByPoint(mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld));
  });
  const front = face!.geometry.getAttribute('front'), middle = eyes.getCenter(new THREE.Vector3());
  let near = 0, lit = 0;
  for (let i = 0; i < front.count; i++) {
    face!.getVertexPosition(i, point).applyMatrix4(face!.matrixWorld);
    // Around the eyes all of it; from behind the ears back, and 9 cm above them, nothing.
    if (point.distanceTo(new THREE.Vector3(0, middle.y - .02, eyes.max.z)) < .04) { near++; assert.ok(front.getX(i) > .95, `${front.getX(i)}`); }
    if (point.z < eyes.max.z - .115 || point.y > middle.y + .085) assert.equal(front.getX(i), 0, `lit at ${point.toArray()}`);
    if (front.getX(i) > 0) lit++;
  }
  assert.ok(near > 50, `${near}`);
  assert.ok(lit < front.count, `${lit} of ${front.count}`);
});
