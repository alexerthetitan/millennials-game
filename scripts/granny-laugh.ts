// M-119: Proprietara's laughs at her show and her grumble at a poor picture (placeholders until they are recorded): vowels cut from her
// own approved lines (shared/granny/audio/door), laid out as "ha ha ha". Free, nothing is downloaded.
// Run: node scripts/granny-laugh.ts     Writes shared/granny/audio/giggle-1..3.m4a and grumble-1..2.m4a (needs ffmpeg).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RATE = 44100, AUDIO = 'shared/granny/audio/', dir = mkdtempSync(join(tmpdir(), 'laugh-'));
const read = (id: string) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', `${AUDIO}door/${id}.m4a`, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const lines = { PR1: read('PR1'), PR3: read('PR3'), PR4: read('PR4') };
/** Voiced pieces of hers: the line, from, how long (seconds). */
const VOWELS = [['PR3', 1.02, .18], ['PR1', 2.9, .22], ['PR4', 1.36, .14], ['PR3', .72, .12]] as const;
let seed = 11;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const at = (x: Float32Array, i: number) => { const n = Math.floor(i), k = i - n; return (x[n] ?? 0) * (1 - k) + (x[n + 1] ?? 0) * k; };

function vowel(out: Float32Array, t: number, [id, from, long]: typeof VOWELS[number], pitch: number, level: number, seconds: number) {
  const x = lines[id], n = Math.floor(seconds * RATE), first = Math.floor(t * RATE);
  let peak = 0;
  for (let i = 0; i < long * RATE; i++) peak = Math.max(peak, Math.abs(x[Math.floor(from * RATE) + i]));
  let read = 0, breath = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    // It falls a little within each "ha"; to and fro over the piece when it is too short.
    read += pitch * (1.06 - .16 * k);
    const span = long * RATE, back = read % (2 * span), where = from * RATE + (back < span ? back : 2 * span - back);
    const body = Math.min(1, k / .12) * (1 - k) ** 1.1;
    breath += (random() * 2 - 1 - breath) * .45;
    if (first + i < out.length) out[first + i] += level * (at(x, where) / peak * body + breath * .28 * Math.max(0, 1 - k / .3) * Math.min(1, k / .04));
  }
}
function write(name: string, x: Float32Array) {
  const peak = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0), raw = join(dir, name + '.f32');
  writeFileSync(raw, Buffer.from(x.map((v) => v / peak * .85).buffer));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', raw, '-af', 'highpass=f=130,aecho=0.9:0.5:23|41:0.16|0.1', '-c:a', 'aac', '-b:a', '96k', `${AUDIO}${name}.m4a`]);
}
// Seconds of every "ha", its pitch and its strength: a loud one, one that starts again, one that runs out of breath.
const LAUGHS = [
  { n: 9, first: 1.22, last: .86, gap: [.17, .25] }, { n: 10, first: 1.1, last: .92, gap: [.16, .23], again: 5 }, { n: 8, first: 1.3, last: .8, gap: [.18, .31] },
];
LAUGHS.forEach((l, k) => {
  const out = new Float32Array(2.75 * RATE);
  let t = .02;
  for (let i = 0; i < l.n && t < 2.45; i++) {
    const j = l.again ? i % l.again : i, share = j / (l.again ?? l.n);
    vowel(out, t, VOWELS[(i + k) % 2 ? 0 : 1], (l.first + (l.last - l.first) * share) * (.98 + .04 * random()), (1 - .55 * share) * (.9 + .1 * random()), .15 + .03 * random());
    t += l.gap[0] + (l.gap[1] - l.gap[0]) * share + (l.again && j === l.again - 1 ? .12 : 0);
  }
  write(`giggle-${k + 1}`, out);
});
for (const [k, notes] of [[1, [[0, .5, .34], [.42, .44, .5]]], [2, [[0, .46, .5], [.55, .52, .22], [.8, .42, .42]]]] as const) {
  const out = new Float32Array(1.5 * RATE);
  for (const [t, pitch, long] of notes) vowel(out, t + .02, VOWELS[2], pitch, 1, long);
  // Through closed lips.
  let low = 0;
  for (let i = 0; i < out.length; i++) { low += (out[i] - low) * .07; out[i] = low; }
  write(`grumble-${k}`, out);
}
rmSync(dir, { recursive: true });
