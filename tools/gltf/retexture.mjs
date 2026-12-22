// Puts the pictures of tools/textures/own/ into tools/out/apartment.glb by name, and touches nothing else (M-040).
// A new export (bake.py --no-bake) may pack a room's lightmap atlas differently when its furniture changed since the
// bake: its baked light then lands on the wrong objects. uvcmp.mjs <old.glb> <new.glb> shows whether it did.
// Run: node --max-old-space-size=8000 tools/gltf/retexture.mjs [in.glb] [out.glb]
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const own = join(root, 'tools', 'textures', 'own');
const input = process.argv[2] ?? join(root, 'tools', 'out', 'apartment.glb'), output = process.argv[3] ?? input;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const files = new Set(readdirSync(own).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)));
let n = 0;
for (const texture of doc.getRoot().listTextures()) {
  const name = texture.getName().replace(/\.png$/, '');
  if (!files.has(name)) continue;
  texture.setImage(readFileSync(join(own, name + '.png'))).setMimeType('image/png');
  console.log(name, ++n);
}
if (!n) throw new Error('no texture of tools/textures/own in ' + input);
await io.write(output, doc);
