// M-039, M-066: Adiță, the drunk on the stairs. Reads Xer's folders (read-only) and writes
//   shared/adita/{tv,phone}/adita.glb                     every mesh and shape of "Task 66 files", the clips the game plays
//   shared/adita/{tv,phone}/scare-{face,head,hands}.ktx2  the colour maps of his changed face and hands (same UVs)
//   shared/adita/audio/*.m4a                              copied as they are: S01 is mastered to full level, never level it
//   shared/adita/lines.ts                                 how long each line lasts and how far the mouth opens, 30 a second
// Run: node tools/adita/pack.mjs [tv|phone|audio ...]   (one of them, or all; needs `basisu`, `ffmpeg` and `npm install` in tools/gltf)
// SRC=<another copy of "Task 66 files"> SOUNDS=<of M-039's folder> LIFT=<of M-052's (the lift's sounds)>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { basis, clips, io, repo, TASK, write } from '../gltf/person.mjs';

const SOUNDS = process.env.SOUNDS ?? '/Volumes/Xer/Millenials/Ress/Art/Characters/Adita-M039';
const LIFT = process.env.LIFT ?? '/Volumes/Xer/Millenials/Ress/Art/Characters/Adita-M052';
const OUT = join(repo, 'shared', 'adita');
/** Longest sides. On the TV he fills the screen after the credits; a phone sees him from a few steps away in the dark, and his
 *  face once, from close (the scare). `rdo`: how hard the faces are squeezed. */
const PROFILES = {
  tv: { rdo: 1.5, size: (name, kind) => kind === 'data' ? 512 : kind === 'normal' ? 1024 : 2048 },
  phone: { rdo: 2, size: (name, kind) => kind === 'data' ? 256 : kind === 'normal' ? 512 : 1024 },
};
const CLIPS = ['CrawlStairs', 'MxArgue1', 'MxTalk2', 'LiftScene', 'Scare'];
/** The win scene plays this one from the same file (host/win/cast.ts). */
const TV_CLIPS = [...CLIPS, 'PassedOut'];
const wanted = process.argv.slice(2);

for (const [profile, { size, rdo }] of Object.entries(PROFILES)) {
  if (wanted.length && !wanted.includes(profile)) continue;
  const dir = join(OUT, profile), from = join(TASK, profile);
  mkdirSync(dir, { recursive: true });
  const doc = await io.read(join(from, 'adita.glb'));
  clips(doc, { prefix: /^Adita_/, keep: profile === 'tv' ? TV_CLIPS : CLIPS, twists: false });
  await write(doc, join(dir, 'adita.glb'), size, rdo);
  for (const [name, full] of [['face', [2048, 2048]], ['head', [2048, 2048]], ['hands', [1024, 512]]]) {
    const map = basis(readFileSync(join(from, `scare-${name}.jpg`)), profile === 'tv' ? full : full.map((v) => v / 2), name === 'face' ? 'face' : 'colour', 4096, rdo);
    writeFileSync(join(dir, `scare-${name}.ktx2`), map);
    console.log(profile, 'scare', name, (map.length / 1e6).toFixed(2), 'MB');
  }
}

if (!wanted.length || wanted.includes('audio')) {
  mkdirSync(join(OUT, 'audio'), { recursive: true });
  const table = [];
  // Not in the game: A12, since M-052 the old scare's words (A13, A15) and H02, and since M-116 its breath (S02).
  // S01 is M-116's: run tools/sound/adita.py after this, and put its 3.2 s back in lines.ts.
  const files = [SOUNDS, LIFT].flatMap((dir) => readdirSync(join(dir, 'audio')).filter((f) => f.endsWith('.m4a') && !/^(\.|A12|A13|A15|H02|S02)/.test(f)).map((f) => [f, join(dir, 'audio', f)]));
  for (const [file, from] of files.sort(([a], [b]) => a < b ? -1 : 1)) {
    const rate = 24000;
    writeFileSync(join(OUT, 'audio', file), readFileSync(from));
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', from, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'], { maxBuffer: 1 << 26 });
    const wave = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), step = rate / 30;
    const seconds = Math.round(wave.length / rate * 100) / 100, name = file.slice(0, -4);
    const id = name.slice(0, 3);
    let mouth = '';
    if (name.startsWith('A')) {
      const loud = Array.from({ length: Math.ceil(wave.length / step) }, (_, i) => {
        const part = wave.subarray(i * step, (i + 1) * step);
        return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
      });
      // A loud syllable (the 95th percentile) is a mouth all the way open.
      const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * .95)];
      mouth = loud.map((v) => Math.min(9, Math.round(9 * v / top))).join('');
    }
    table.push(`  ${id}: { file: '${name}', seconds: ${seconds}, mouth: '${mouth}' },`);
  }
  writeFileSync(join(OUT, 'lines.ts'), `// Made by tools/adita/pack.mjs: his sounds, how long they last and how far the mouth opens (0 to 9, 30 a second).
export const ADITA_SOUNDS = {\n${table.join('\n')}\n} as const;\nexport type AditaSound = keyof typeof ADITA_SOUNDS;\n`);
  console.log('audio', table.length, 'files');
}
