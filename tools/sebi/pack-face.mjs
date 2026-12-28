// M-159: an acted face (M-163: turns of head and eyes in degrees, weights of Sebi's shapes, 30 a second) packed small: one byte a channel.
// Run: node tools/sebi/pack-face.mjs <track.json> host/win/acted.json
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to] = process.argv, { fps, frames } = JSON.parse(readFileSync(from, 'utf8'));
const shapes = [...new Set(frames.flatMap((it) => Object.keys(it.s)))], rows = frames.map((it) => [...it.head, ...it.eye, ...shapes.map((name) => it.s[name] ?? 0)]);
const range = rows[0].map((_, i) => { const all = rows.map((row) => row[i]), low = Math.min(...all); return [low, Math.max(...all) - low].map((v) => +v.toFixed(3)); });
const bytes = Uint8Array.from(rows.flatMap((row) => row.map((v, i) => range[i][1] ? Math.max(0, Math.min(255, Math.round((v - range[i][0]) / range[i][1] * 255))) : 0)));
writeFileSync(to, JSON.stringify({ fps, shapes, range, data: Buffer.from(bytes).toString('base64') }) + '\n');
