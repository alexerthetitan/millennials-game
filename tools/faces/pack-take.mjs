// M-163: a solved face (act.py, solve.py) as the game's packed track (shared/characters/acted.ts). Run: node tools/faces/pack-take.mjs <frames.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to] = process.argv, { fps, frames } = JSON.parse(readFileSync(from, 'utf8')), shapes = Object.keys(frames[0].s);
const rows = frames.map((it) => [...it.head, ...it.eye, ...shapes.map((name) => it.s[name])]);
const range = rows[0].map((_, i) => { const all = rows.map((row) => row[i]), low = Math.min(...all); return [low, Math.max(...all) - low].map((v) => +v.toFixed(4)); });
const bytes = Uint8Array.from(rows.flatMap((row) => row.map((v, i) => range[i][1] ? Math.max(0, Math.min(255, Math.round((v - range[i][0]) / range[i][1] * 255))) : 0)));
writeFileSync(to, JSON.stringify({ fps, shapes, range, data: Buffer.from(bytes).toString('base64') }) + '\n');
console.log(to, frames.length, 'pictures', bytes.length, 'bytes');
