// M-159: the hiss and crackle of Sebi in the light, computed (nothing recorded): low noise that breathes, and small dull cracks.
// Nothing above 2 kHz. Run: node tools/ending/hiss.mjs (needs ffmpeg) -> host/win/audio/burn.m4a
import { spawnSync } from 'node:child_process';
const RATE = 48000, SECONDS = 6.2, N = Math.round(RATE * SECONDS), out = new Float32Array(N);
let seed = 159; const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const low = (hz) => { let y = 0; const k = 1 - Math.exp(-2 * Math.PI * hz / RATE); return (x) => y += k * (x - y); };
const a = low(1700), b = low(1700), c = low(260), slow = low(3);
for (let i = 0; i < N; i++) { const x = next() * 2 - 1, y = b(a(x)), breath = Math.max(.25, 1 + 60 * slow(next() * 2 - 1)); out[i] = (y - c(y)) * .55 * breath; }
// Cracks: a short damped knock each, more of them at the start of every flare.
for (let k = 0; k < 95; k++) {
  const from = Math.floor(next() * (N - 4000)), hz = 240 + 900 * next() ** 2, loud = .1 + .5 * next() ** 3, long = .003 + .012 * next();
  const f = low(2000), g = low(2000);
  for (let i = 0; i < 4000; i++) out[from + i] += g(f((next() * 2 - 1) * .8 + Math.sin(2 * Math.PI * hz * i / RATE))) * loud * Math.exp(-i / RATE / long);
}
const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
for (let i = 0; i < N; i++) out[i] *= .8 / peak * Math.min(1, i / (RATE * .15)) * Math.min(1, (N - i) / (RATE * .5));
const { status, stderr } = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '80k', '-map_metadata', '-1', 'host/win/audio/burn.m4a'], { input: Buffer.from(out.buffer) });
if (status) throw new Error(String(stderr));
