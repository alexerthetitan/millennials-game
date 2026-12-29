// M-159: the win's films out of the live scene's own pictures, so that they can be made again whenever the people in it change.
//   host/win/win-cutscene.mp4 (the TV's fallback), client/film/win.mp4 and win.m4a (the players' pages)
// Run: node tools/sound/win-film.mjs FRAMES_DIR   (needs ffmpeg with aac_at)
//   FRAMES_DIR: f00000.jpg and on, 1280x720, 30 a second, the whole new ending, held at each time on the TV's page (four players, nobody dead).
// Sound: up to the credits from score.ts's own tables, at the loudness of the approved film; the credits and Adiță's waking are that film's own.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEFORE } from '../../shared/film.ts';
import { AFTER, CREDITS_AT } from '../../host/win/timeline.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), dir = resolve(process.argv[2]), R = 48000;
/** The last film with the old beginning (M-141). */
const APPROVED = 'acabc962:host/win/win-cutscene.mp4';
const seconds = BEFORE + CREDITS_AT + AFTER.end, frames = Math.round(seconds * 30), JOIN = BEFORE + CREDITS_AT;
const there = readdirSync(dir).filter((f) => /^f\d{5}\.jpg$/.test(f)).length;
if (there !== frames) throw new Error(`${there} pictures, not ${frames}`);
const run = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args.map(String)], { maxBuffer: 2 ** 30, stdio: ['ignore', 'pipe', 'inherit'] });
const temp = mkdtempSync(join(tmpdir(), 'win-film-'));
const samples = (file) => { const b = run('-i', file, '-vn', '-ac', 2, '-ar', R, '-f', 'f32le', '-'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const loud = (x, from, to) => { let s = 0; const a = Math.round(from * R) * 2, b = Math.round(to * R) * 2; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };

/** The sounds up to the credits. */
function beginning() {
  const text = readFileSync(ROOT + 'host/win/score.ts', 'utf8');
  const BEATS = eval('(' + /BEATS = (\{[\s\S]*?\}) as const/.exec(readFileSync(ROOT + 'host/win/timeline.ts', 'utf8'))[1] + ')');
  const table = (name) => { void BEATS; const a = text.indexOf('const ' + name), b = text.indexOf('= [', a) + 2; return eval(text.slice(b, text.indexOf('\n];', b) + 2)); };
  const own = { creak: 'redDoorCreak', creak2: 'omenCreak', burnt1: 'burnt-1', burnt2: 'burnt-2', burnt3: 'burnt-3' };
  const find = (name) => { const file = execFileSync('sh', ['-c', `find ${ROOT}shared/audio ${ROOT}host/win/audio -name '${own[name] ?? name}.m4a' | head -1`]).toString().trim(); if (!file) throw new Error('no sound ' + name); return file; };
  const args = [], chain = []; let k = 0;
  const add = (input, filter, at) => { args.push(...input); chain.push(`[${k}:a]${filter},aresample=${R},aformat=channel_layouts=stereo,adelay=${Math.round(at * 1000)}:all=1[a${k++}]`); };
  for (const [name, at, level] of table('BEFORE_EFFECTS')) add(['-i', find(name)], `volume=${level}`, at);
  for (const { at, from, seconds: long, level } of table('PARTY_SONG')) {
    let e = String(level.at(-1)[1]);
    for (let i = level.length - 2; i >= 0; i--) { const [a, x] = level[i], [b, y] = level[i + 1]; e = `if(lt(t+${at},${b}),${x}+(${y - x})*(t+${at}-${a})/${b - a},${e})`; }
    add(['-ss', from, '-t', long, '-i', ROOT + 'host/win/audio/party-song.m4a'], `volume='${e}':eval=frame`, at);
  }
  // From where he reads: score.ts's EFFECTS, its four sad notes, and his two steps.
  for (const [file, at, level] of [['shared/audio/sebi/m4a/D1.m4a', 8.6, 1], ['shared/audio/sebi/m4a/L24.m4a', 16.2, 1]]) add(['-i', ROOT + file], `volume=${level}`, at + BEFORE);
  for (const [name, at, level] of [['dropThud', 14.72, .9], ['clothesDrop', 26.1, .6]]) add(['-i', find(name)], `volume=${level}`, at + BEFORE);
  [55, 54, 53, 52].forEach((n, i) => { const hz = 440 * 2 ** ((n - 69) / 12); add(['-f', 'lavfi', '-t', i === 3 ? 1.2 : .5, '-i', `aevalsrc=.3*exp(-${i === 3 ? 5.3 : 12.8}*t)*(sin(2*PI*${hz}*t)+.5*sin(4*PI*${hz}*t)+.25*sin(6*PI*${hz}*t)):s=${R}`], 'volume=1', 15 + i * .28 + BEFORE); });
  for (const at of [BEATS.comes + .3, BEATS.comes + 1.43]) add(['-ss', 34.7034, '-t', .529, '-i', ROOT + 'shared/audio/horror/steps.m4a'], 'volume=-16dB', at);
  const out = join(temp, 'beginning.wav');
  run(...args, '-filter_complex', `${chain.join(';')};${chain.map((_, i) => `[a${i}]`).join('')}amix=inputs=${k}:normalize=0,apad[o]`, '-map', '[o]', '-t', JOIN + 1, '-ar', R, '-c:a', 'pcm_f32le', out);
  return samples(out);
}

const master = join(temp, 'approved.mp4');
writeFileSync(master, execFileSync('git', ['show', APPROVED], { cwd: ROOT, maxBuffer: 2 ** 30 }));
const old = samples(master), mix = beginning(), y = new Float32Array(Math.round(seconds * R) * 2);
// His second line is alone in both: so loud must it be here too.
const gain = loud(old, 16.3, 20.5) / loud(mix, BEFORE + 16.3, BEFORE + 20.5);
const join_ = Math.round(JOIN * R) * 2, back = Math.round(BEFORE * R) * 2, fade = .01 * R * 2;
for (let i = 0; i < y.length; i++) {
  const w = Math.min(1, Math.max(0, (i - join_ + fade) / fade));
  const v = (w < 1 ? (mix[i] ?? 0) * gain * (1 - w) : 0) + (w > 0 ? (old[i - back] ?? 0) * w : 0), top = Math.abs(v);
  y[i] = top > .8 ? Math.sign(v) * (.8 + .12 * Math.tanh((top - .8) / .12)) : v;
}
let peak = 0; for (const v of y) peak = Math.max(peak, Math.abs(v));
console.log(`gain ${(20 * Math.log10(gain)).toFixed(1)} dB, peak ${(20 * Math.log10(peak)).toFixed(1)} dB; dB: ${[[0, 6], [10, 21], [21, 28], [29.2, 43], [47.5, 49.4], [55.3, 59.4], [65.5, 75.5]].map(([a, b]) => `${a}-${b} ${(20 * Math.log10(loud(y, a, b))).toFixed(1)}`).join(' · ')}`);
const raw = join(temp, 'all.f32'), sound = join(temp, 'all.m4a');
writeFileSync(raw, Buffer.from(y.buffer));
const aac = (rate, out) => run('-f', 'f32le', '-ar', R, '-ac', 2, '-i', raw, '-c:a', 'aac_at', '-b:a', rate + 'k', '-movflags', '+faststart', out);
aac(192, sound); aac(72, ROOT + 'client/film/win.m4a');
const pictures = ['-framerate', 30, '-i', dir + '/f%05d.jpg'], colour = 'scale=out_color_matrix=bt709:out_range=tv';
const x264 = ['-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-r', 30, '-g', 60];
run(...pictures, '-i', sound, '-map', '0:v', '-map', '1:a', '-vf', colour, ...x264, '-crf', 22, '-c:a', 'copy', ROOT + 'host/win/win-cutscene.mp4');
run(...pictures, '-vf', 'scale=960:540:out_color_matrix=bt709:out_range=tv', ...x264, '-an', '-crf', 28, ROOT + 'client/film/win.mp4');
rmSync(temp, { recursive: true });
