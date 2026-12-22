// M-050: the packed flat without its pictures, in Node: geometry, material names, lightmap coordinates, moved the way
// the game moves it. For tools that measure or lay things on it.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { readLayout } from '../../server/layout.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import { currentLayout, useLayout } from '../../shared/level/layout.ts';
import { arrangeModel, roomOf, widenModel, type Surface } from '../../shared/level/model.ts';

const REPO = new URL('../../', import.meta.url);

/** The GLB with its materials reduced to their names. */
function bare(bytes: Buffer) {
  const length = bytes.readUInt32LE(12), gltf = JSON.parse(bytes.subarray(20, 20 + length).toString());
  gltf.materials = gltf.materials.map((m: { name: string }) => ({ name: m.name }));
  for (const key of ['textures', 'images', 'samplers']) delete gltf[key];
  for (const key of ['extensionsUsed', 'extensionsRequired']) gltf[key] = gltf[key]?.filter((name: string) => !/texture|basisu|material/i.test(name));
  let json = Buffer.from(JSON.stringify(gltf));
  json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const head = Buffer.from(bytes.subarray(0, 20)), rest = bytes.subarray(20 + length);
  head.writeUInt32LE(20 + json.length + rest.length, 8);
  head.writeUInt32LE(json.length, 12);
  return new Uint8Array(Buffer.concat([head, json, rest])).buffer;
}

export async function loadFlat(profile: 'tv' | 'phone') {
  useLayout(readLayout(new URL('public/levels/apartment-layout.json', REPO).pathname));
  const bytes = bare(readFileSync(new URL(`shared/apartment/${profile}/apartment.glb`, REPO)));
  const root = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')).scene;
  root.updateMatrixWorld(true);
  widenModel(root);
  arrangeModel(root, currentLayout(), false);
  root.updateMatrixWorld(true);
  const byRoom = new Map<RoomId, Surface[]>();
  root.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh) || !mesh.geometry.hasAttribute('uv1')) return;
    for (let n: THREE.Object3D | null = mesh; n; n = n.parent) if (/^door__/.test(n.name)) return;
    const room = roomOf(mesh, root);
    if (room) byRoom.set(room, [...byRoom.get(room) ?? [], { name: (mesh.material as THREE.Material).name, mesh }]);
  });
  return { root, surfaces: (room: RoomId) => byRoom.get(room) ?? [] };
}
