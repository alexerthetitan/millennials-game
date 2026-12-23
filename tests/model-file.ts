// For the tests: a packed model's own description, and the model in Node.
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

interface Json {
  accessors: { count: number }[]; animations: { name: string }[]; skins: { joints: number[] }[]; materials: { name: string }[];
  meshes: { primitives: { indices: number; material?: number; targets?: unknown[] }[]; extras?: { targetNames?: string[] } }[];
  extensionsUsed: string[]; extensionsRequired: string[];
}
export const file = (url: string) => {
  const bytes = readFileSync(new URL(url)), length = bytes.readUInt32LE(12);
  return { bytes, length, json: JSON.parse(bytes.toString('utf8', 20, 20 + length)) as Json };
};
/** The model without its pictures (Node has nothing to draw them with); its materials keep their names. */
export async function load(url: string) {
  const { bytes, length, json } = file(url), bare = json as Json & Record<string, unknown>;
  delete bare.images; delete bare.textures;
  bare.materials = (json.materials ?? []).map(({ name }) => ({ name }));
  for (const key of ['extensionsUsed', 'extensionsRequired'] as const) json[key] = json[key].filter((name) => name !== 'KHR_texture_basisu');
  const body = Buffer.from(JSON.stringify(json)), text = Buffer.concat([body, Buffer.alloc(-body.length & 3, ' ')]);
  const out = Buffer.concat([bytes.subarray(0, 20), text, bytes.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(text.length, 12);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer, '');
}
