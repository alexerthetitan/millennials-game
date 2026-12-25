// M-119: Proprietara's laughs at her show and her grumbles at a poor picture, cut from the takes Xer approved (2026-12-25; ElevenLabs v4,
// the voice of her lines at the door). A laugh is over inside KEY.laughTicks: what is heard is when the string may be pulled.
// Run: node scripts/granny-laugh.ts FOLDER   (the eight takes: vault, Codex/Reports/M-119)
// Writes shared/granny/audio/giggle-1..6.m4a and grumble-1..4.m4a (needs ffmpeg).
import { spawnSync } from 'node:child_process';

const from = process.argv[2], OUT = 'shared/granny/audio/';
if (!from) throw new Error('node scripts/granny-laugh.ts FOLDER');
/** File, take, from and to in seconds (in the quiet between two breaths), loudness. */
const CUTS = [
  ['giggle-1', '1-chicotit-a', .17, 2.43, -20.5], ['giggle-2', '2-hohot-a', .15, 2.72, -18.5], ['giggle-3', '3-izbucnit-a', .08, 2.24, -18.5],
  ['giggle-4', '1-chicotit-b', .17, 2.52, -20.5], ['giggle-5', '2-hohot-b', .2, 2.78, -18.5], ['giggle-6', '3-izbucnit-b', .08, 2.18, -18.5],
  ['grumble-1', '4-mormait-a', .05, 1.95, -22], ['grumble-2', '4-mormait-b', .05, 2.05, -22],
  ['grumble-3', '4-mormait-a', 2.05, 3.45, -22], ['grumble-4', '4-mormait-b', 2.03, 3.7, -22],
] as const;
const run = (...args: string[]) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return r.stderr; };
for (const [name, take, start, end, loud] of CUTS) {
  const long = end - start, cut = `atrim=${start}:${end},asetpts=PTS-STARTPTS,highpass=f=80,afade=t=in:d=0.01,afade=t=out:st=${(long - .06).toFixed(3)}:d=0.06`;
  const input = ['-i', `${from}/${take}.mp3`], is = Number([...run(...input, '-af', cut + ',ebur128', '-f', 'null', '-').matchAll(/I:\s+(-[\d.]+) LUFS/g)].at(-1)![1]);
  run(...input, '-af', `${cut},volume=${(loud - is).toFixed(2)}dB,alimiter=limit=0.8:level=0`, '-ac', '1', '-ar', '44100', '-c:a', 'aac', '-b:a', '96k', `${OUT}${name}.m4a`);
  console.log(name, long.toFixed(2) + ' s', (loud - is).toFixed(1) + ' dB');
}
