// M-130: the picture of a player's mouth has its teeth, gums and tongue as islands on pure black. Seen small, the graphics card evens out
// neighbouring pixels, and that black came into the teeth as a torn patch. Here each island's edge runs on into the empty space round it.
// Nothing that lies on the model changes, only the space nothing uses; and of the .glb only this picture, every other byte stays.
// pack.mjs does it for a new pack; for the files as they are:
// Run: GLTF=<folder with node_modules, tools/gltf> SRC=<…/Players-M071> node tools/players/mouth.mjs <tv|phone> <id ...>   (needs `basisu`)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sharp = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'))('sharp');
/** Darker than this in all three is the empty space. */
const EMPTY = 6;

/** The same picture (png) with its empty space filled from the nearest island. */
export async function padded(image) {
  const { data, info: { width: w, height: h, channels: c } } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const empty = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) empty[i] = data[i * c] < EMPTY && data[i * c + 1] < EMPTY && data[i * c + 2] < EMPTY ? 1 : 0;
  // Only what hangs together with the space outside: a dark cleft in the tongue is painted so.
  const outside = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let first = 0; first < w * h; first++) {
    if (!empty[first] || seen[first]) continue;
    const patch = [first]; seen[first] = 1;
    for (let k = 0; k < patch.length; k++) {
      const i = patch[k], x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && empty[j] && !seen[j]) { seen[j] = 1; patch.push(j); }
    }
    if (patch.length > w * h / 200) for (const i of patch) outside[i] = 1;
  }
  // One pixel off every island too: its edge is half black already.
  const edge = outside.slice();
  for (let i = 0; i < w * h; i++) if (!outside[i]) { const x = i % w; if (x && outside[i - 1] || x < w - 1 && outside[i + 1] || i >= w && outside[i - w] || i < w * h - w && outside[i + w]) edge[i] = 1; }
  let front = [];
  for (let i = 0; i < w * h; i++) if (!edge[i]) front.push(i);
  const done = Uint8Array.from(edge, (v) => v ? 0 : 1);
  while (front.length) {
    const next = [];
    for (const i of front) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !done[j]) { done[j] = 1; for (let k = 0; k < 3; k++) data[j * c + k] = data[i * c + k]; next.push(j); } }
    front = next;
  }
  return sharp(data, { raw: { width: w, height: h, channels: c } }).png().toBuffer();
}

/** A .glb as its two chunks. */
const open = (file) => { const b = readFileSync(file), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString()); return { json, bin: b.subarray(28 + n, 28 + n + b.readUInt32LE(20 + n)) }; };
const colourOf = (json) => { const m = json.materials.find((it) => /_Mouth/.test(it.name)), t = json.textures[m.pbrMetallicRoughness.baseColorTexture.index]; return json.images[t.extensions?.KHR_texture_basisu?.source ?? t.source]; };

if (import.meta.main) {
  const [profile, ...ids] = process.argv.slice(2), work = mkdtempSync(join(tmpdir(), 'mouth-'));
  for (const id of ids) {
    const from = open(join(process.env.SRC, profile, `${id}.glb`)), own = colourOf(from.json), at = from.json.bufferViews[own.bufferView];
    const picture = await padded(from.bin.subarray(at.byteOffset ?? 0, (at.byteOffset ?? 0) + at.byteLength));
    writeFileSync(join(work, `${id}.png`), picture);
    const file = join(repo, 'shared', 'players', profile, `${id}.glb`), { json, bin } = open(file), image = colourOf(json), old = json.bufferViews[image.bufferView], start = old.byteOffset ?? 0;
    const size = bin.subarray(start, start + old.byteLength).readUInt32LE(20), is = (await sharp(picture).metadata()).width;
    // As pack.mjs has it.
    execFileSync('basisu', ['-ktx2', '-mipmap', '-comp_level', '2', '-q', '200', ...size === is ? [] : ['-resample', String(size), String(size)], '-output_file', join(work, `${id}.ktx2`), join(work, `${id}.png`)], { stdio: 'pipe' });
    const made = readFileSync(join(work, `${id}.ktx2`)), room = (n) => Math.ceil(n / 16) * 16, end = Math.min(bin.length, ...json.bufferViews.flatMap((v) => [v, v.extensions?.EXT_meshopt_compression]).filter((v) => v && (v.buffer ?? 0) === 0 && (v.byteOffset ?? 0) > start).map((v) => v.byteOffset));
    const shift = room(made.length) - (end - start);
    if (shift % 4) throw new Error(`${file}: not on a whole word`);
    for (const v of json.bufferViews.flatMap((it) => [it, it.extensions?.EXT_meshopt_compression])) if (v && (v.buffer ?? 0) === 0 && (v.byteOffset ?? 0) > start) v.byteOffset += shift;
    old.byteLength = made.length;
    const body = Buffer.concat([bin.subarray(0, start), made, Buffer.alloc(room(made.length) - made.length), bin.subarray(end)]);
    json.buffers[0].byteLength += shift;
    let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
    const head = Buffer.alloc(20), tail = Buffer.alloc(8);
    head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + body.length, 8); head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
    tail.writeUInt32LE(body.length, 0); tail.writeUInt32LE(0x004e4942, 4);
    writeFileSync(file, Buffer.concat([head, text, tail, body]));
    console.log(`${profile}/${id}: ${old.byteLength} bytes for the mouth, the file ${shift >= 0 ? '+' : ''}${shift}`);
  }
  if (process.env.KEEP) execFileSync('cp', ['-R', work, process.env.KEEP]);
  rmSync(work, { recursive: true });
}
