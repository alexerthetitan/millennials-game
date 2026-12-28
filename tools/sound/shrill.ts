// M-141: how shrill a sound is. Xer can't stand high, squeaky sounds; nobody who builds here can hear, so this measures.
//   node tools/sound/shrill.ts           measures every new or changed sound file, writes tests/sounds-measured.json (needs ffmpeg)
//   node tools/sound/shrill.ts FILE...   prints what it finds in these files
// tests/m141-shrill.test.ts reads the list and draws the synths itself; the limits and the named exceptions are there.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export const RATE = 48000;
/** To the end of what a file can hold: young ears hear 15 kHz well. */
const SIZE = 4096, HOP = 960, BIN = RATE / SIZE, STEP = HOP / RATE, TOP = 23500;

/** One steady tone above 1.5 kHz that is no overtone of a louder, lower note: a squeal, a whistle, a ring. */
export interface Tone { at: number; seconds: number; hz: number; /** Against the file's loudest moment, dB. */ db: number }
export interface Measure {
  /** Seconds of sound; loudest 100 ms in dBFS. */
  seconds: number; loud: number;
  /** Share of the energy above 2 kHz: of the whole, and of the loudest 300 ms. */
  high: number; highHit: number;
  /** The worst first; ten at most. */
  tones: Tone[];
  /** The longest quick squeak above 1.5 kHz, too short or too fast for `tones`: seconds, Hz. (Speech is full of them.) */
  chirp: number; chirpHz: number;
  /** The worst thin steady tone above 8 kHz, also where something louder plays over it (a whine that an old recording or a screen left in). */
  whine?: Tone;
}

const COS = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos(2 * Math.PI * i / SIZE)), SIN = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.sin(2 * Math.PI * i / SIZE));
function power(x: Float32Array, from: number, SIZE = 4096) {
  const row = COS.length * 2 / SIZE;
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  for (let i = 0; i < SIZE; i++) re[i] = (x[from + i] ?? 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / SIZE));
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (let len = 2; len <= SIZE; len <<= 1) for (let i = 0; i < SIZE; i += len) for (let k = 0; k < len / 2; k++) {
    const w = k * SIZE / len * row, a = i + k, b = a + len / 2, r = re[b] * COS[w] + im[b] * SIN[w], m = im[b] * COS[w] - re[b] * SIN[w];
    re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m;
  }
  return Float64Array.from({ length: SIZE / 2 }, (_, i) => re[i] * re[i] + im[i] * im[i]);
}
const sum = (p: ArrayLike<number>, from: number, to: number) => { let s = 0; for (let i = Math.max(0, Math.round(from)); i < Math.min(p.length, Math.round(to)); i++) s += p[i]; return s; };

const db = (p: number) => 10 * Math.log10(p + 1e-20);
/** An overtone of a louder lower note (a voice, a saxophone) is no squeal: is there a louder peak at a half, a third... of it? (M-135) */
function overtone(p: Float64Array, i: number) {
  for (let k = 2; k <= 10; k++) {
    const c = Math.round(i / k);
    if (c < 6) break;
    for (let j = c - 1; j <= c + 1; j++) if (p[j] > p[i] && p[j] >= p[j - 1] && p[j] >= p[j + 1] && p[j] > 10 * Math.min(p[j - 4], p[j + 4])) return true;
  }
  return false;
}
/** How long and how loud a tone is, in one number: 0 is a tenth of a second as loud as the loudest moment, -10 a tenth of that. */
export const weight = (tone: Tone) => tone.db + 10 * Math.log10(tone.seconds / .1);

/** A window half as long: one tone that stands alone in its third of an octave and carries a fifth of the moment. */
function squeak(x: Float32Array) {
  const size = SIZE / 2, bin = RATE / size, hop = size / 2, found: { total: number; hz: number }[] = [];
  let best = 0, chirp = 0, chirpHz = 0, run = 0;
  for (let from = 0; from < Math.max(1, x.length - hop); from += hop) {
    const p = power(x, from, size), total = sum(p, 2, size / 2);
    let top = Math.ceil(1520 / bin);
    for (let i = top; i < TOP / bin; i++) if (p[i] > p[top]) top = i;
    const tone = sum(p, top - 2, top + 3);
    found.push({ total, hz: tone > .6 * sum(p, top / 1.26, top * 1.26) && tone > .2 * total && p[top] > p[top - 1] ? top * bin : 0 });
    best = Math.max(best, total);
  }
  found.forEach((f, i) => {
    const on = f.hz > 0 && f.total > best * 10 ** -2.5, before = found[i - 1]?.hz;
    run = on ? run && before && Math.abs(Math.log2(f.hz / before)) < .2 ? run + 1 : 1 : 0;
    if (run * hop / RATE > chirp) { chirp = run * hop / RATE; chirpHz = f.hz; }
  });
  return { chirp: Number(chirp.toFixed(2)), chirpHz: Math.round(chirpHz) };
}

/** Bin and strength of all that stands 12 dB over both sides, above 8 kHz. */
function peaks(p: Float64Array) {
  const found = new Map<number, number>();
  for (let i = Math.round(8000 / BIN); i < TOP / BIN; i++) {
    if (p[i] <= p[i - 1] || p[i] < p[i + 1]) continue;
    const near = [...p.subarray(i - 20, i - 4), ...p.subarray(i + 5, i + 21)].sort((a, b) => a - b);
    if (p[i] > near[16] * 16) found.set(i, sum(p, i - 2, i + 3));
  }
  return found;
}
/** The one that stays on its spot longest and loudest: a fifth of a second at least, no more than 70 dB under the loudest moment. */
function whine(frames: Map<number, number>[], best: number): Tone | undefined {
  let worst: Tone | undefined;
  for (let bin = Math.round(8000 / BIN); bin < TOP / BIN; bin++) {
    let from = -1, last = -9, heard = 0, count = 0;
    const end = () => {
      const seconds = (last - from + 1) * STEP;
      if (from >= 0 && seconds >= .2 && count > .7 * (last - from + 1)) {
        const tone = { at: Number((from * STEP).toFixed(2)), seconds: Number(seconds.toFixed(2)), hz: Math.round(bin * BIN), db: Number(db(heard / count / best).toFixed(1)) };
        if (!worst || weight(tone) > weight(worst)) worst = tone;
      }
      from = -1; heard = count = 0;
    };
    frames.forEach((f, i) => {
      const e = Math.max(f.get(bin) ?? 0, f.get(bin - 1) ?? 0, f.get(bin + 1) ?? 0);
      if (e < best * 1e-7) return;
      if (i - last > 3) end();
      if (from < 0) from = i;
      last = i; heard += e; count++;
    });
    end();
  }
  return worst;
}

export function measure(x: Float32Array): Measure {
  const frames: { total: number; high: number; hz: number; tone: number; over: boolean }[] = [], thins: Map<number, number>[] = [];
  let best = 0, loud = 0;
  for (let from = 0; from < Math.max(1, x.length - SIZE / 2); from += HOP) {
    const p = power(x, from), total = sum(p, 3, SIZE / 2), high = sum(p, 2000 / BIN, SIZE / 2);
    best = Math.max(best, total);
    let top = 0;
    for (let i = Math.round(1500 / BIN); i < TOP / BIN; i++) {
      if (p[i] <= p[i - 1] || p[i] < p[i + 1] || p[i] <= (top && p[top]) || p[i] < best * 1e-5) continue;
      // 18 dB over what is beside it.
      const near = [...p.subarray(i - 28, i - 4), ...p.subarray(i + 5, i + 29)].sort((a, b) => a - b);
      if (p[i] > near[24] * 63) top = i;
    }
    thins.push(peaks(p));
    frames.push({ total, high, hz: top * BIN, tone: top ? sum(p, top - 2, top + 3) : 0, over: top > 0 && overtone(p, top) });
  }
  const thin = whine(thins, best), tenth = RATE / 10;
  for (let from = 0; from < x.length; from += tenth / 4) { let e = 0; for (let i = from; i < Math.min(x.length, from + tenth); i++) e += x[i] * x[i]; loud = Math.max(loud, e / tenth); }
  let total = 0, high = 0, hit = 0, highHit = 0;
  const wide = Math.round(.3 / STEP), tones: Tone[] = [], r = (v: number, n = 3) => Number(v.toFixed(n));
  frames.forEach((f, i) => {
    total += f.total; high += f.high;
    const near = frames.slice(i, i + wide), e = near.reduce((s, g) => s + g.total, 0);
    if (e > hit) { hit = e; highHit = near.reduce((s, g) => s + g.high, 0) / e; }
  });
  // What is 40 dB under the loudest moment is not what one hears.
  const on = (i: number) => frames[i]?.hz > 0 && frames[i].tone > best * 1e-4;
  for (let i = 0; i < frames.length; i++) {
    if (!on(i)) continue;
    let j = i;
    while (on(j + 1) && Math.abs(Math.log2(frames[j + 1].hz / frames[j].hz)) < .15) j++;
    const run = frames.slice(i, j + 1), top = run.reduce((a, b) => b.tone > a.tone ? b : a);
    if (run.length * STEP >= .1 && run.filter((f) => !f.over).length > run.length / 2) tones.push({ at: r(i * STEP, 2), seconds: r(run.length * STEP, 2), hz: Math.round(top.hz), db: r(db(top.tone / best), 1) });
    i = j;
  }
  tones.sort((a, b) => weight(b) - weight(a));
  return { seconds: r(x.length / RATE, 2), loud: r(db(loud), 1), high: r(high / (total || 1)), highHit: r(highHit), tones: tones.slice(0, 10), ...squeak(x), ...(thin ? { whine: thin } : {}) };
}

export const ROOT = join(import.meta.dirname, '../..'), LIST = join(ROOT, 'tests/sounds-measured.json');
/** Every file the game can play sound from. */
export const soundFiles = () => ['client', 'host', 'server', 'shared', 'public']
  .flatMap((dir) => readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && /\.(m4a|mp3|ogg|opus|wav|aac|flac|mp4|webm|mov)$/i.test(f.name) && !/[\\/](node_modules|dist)([\\/]|$)/.test(f.parentPath))
  .map((f) => relative(ROOT, join(f.parentPath, f.name)).replaceAll('\\', '/')).sort();
export const hashOf = (file: string) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex').slice(0, 16);
/** Mono samples, or nothing where the file has no sound. */
export function decode(file: string) {
  const heard = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();
  if (!heard) return undefined;
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 30 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
}
export type Entry = { hash: string } & (Measure | { silent: true });

if (import.meta.main) {
  const names = process.argv.slice(2);
  if (names.length) for (const name of names) { const x = decode(name); console.log(name, x ? JSON.stringify(measure(x)) : 'no sound in it'); }
  else {
    let old: Record<string, Entry> = {};
    try { old = JSON.parse(readFileSync(LIST, 'utf8')); } catch { /* The first time. */ }
    const list: Record<string, Entry> = {};
    for (const file of soundFiles()) {
      const hash = hashOf(file);
      if (old[file]?.hash === hash) { list[file] = old[file]; continue; }
      const x = decode(join(ROOT, file));
      list[file] = x ? { hash, ...measure(x) } : { hash, silent: true };
    }
    writeFileSync(LIST, '{\n' + Object.entries(list).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
    console.log(Object.keys(list).length + ' files measured');
  }
}
