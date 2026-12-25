// M-125: the clip of the taste before 16 °C: the last of a round of the little game, the win, the glass, and the room (logs/m125/turn.ts
// with HINT=1). After look.mjs OUT. node tools/arcade/hint.mjs OUT FRAMES
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('/Users/xer/.npm/_npx/9833c18b2d85bc59/node_modules/playwright');
const [out, frames] = process.argv.slice(2), FPS = 30, FROM = 38, root = new URL('.', import.meta.url).pathname, repo = root + '../../';
mkdirSync(out + '/h', { recursive: true });
await preview({ root, configFile: false, logLevel: 'error', build: { outDir: out + '/page' }, preview: { port: 31251, strictPort: true, host: '127.0.0.1' } });
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage(), heard = [];
page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto('http://127.0.0.1:31251/?film');
const HINT = await page.evaluate(() => window.HINT);
await page.evaluate((s) => window.play(s), FROM);
let n = 0, won;
const next = () => `${out}/h/${String(n++).padStart(5, '0')}.jpg`;
for (; n < 40 * FPS && (won === undefined || n / FPS < won + HINT.end);) {
  const t = won === undefined ? -1 : n / FPS - won;
  // The confetti falls until the glass goes; the picture stands still from then on.
  const got = await page.evaluate(([dt, t]) => { const r = t < window.HINT.crack ? window.play(dt) : undefined; if (t >= 0) window.hint(t); return { url: document.querySelector('canvas').toDataURL('image/jpeg', .95), heard: r?.heard ?? [] }; }, [1 / FPS, t]);
  for (const it of got.heard) { heard.push(it); if (it[1] === 'won') won = n / FPS; }
  writeFileSync(next(), Buffer.from(got.url.split(',')[1], 'base64'));
}
await browser.close();
const crack = won + HINT.crack, room = n / FPS, hands = room + HINT.hands;
for (const f of readdirSync(frames).sort()) copyFileSync(frames + '/' + f, next());
const A = repo + 'shared/audio/arcade/', long = n / FPS;
const tracks = [
  { f: A + 'tune.m4a', at: 0, db: -5, cut: `atrim=0:${crack},` },
  ...heard.map(([t, s]) => ({ f: A + s + '.m4a', at: Math.max(0, t - FROM), db: -10, cut: s === 'won' ? `atrim=0:${HINT.crack},` : '' })),
  { f: A + 'glass.m4a', at: crack, db: 0, cut: '' }, { f: repo + 'shared/audio/horror/hit.m4a', at: hands - .02, db: -3, cut: '' },
];
const filter = tracks.map((it, i) => `[${i + 1}:a]${it.cut}asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${it.db}dB,adelay=${Math.round(it.at * 1000)}:all=1[a${i}]`).join(';') + ';' + tracks.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${tracks.length}:normalize=0:duration=longest,alimiter=limit=.89:level=0,atrim=0:${long}[a]`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', out + '/h/%05d.jpg', ...tracks.flatMap((it) => ['-i', it.f]), '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out + '/M-125-inainte-de-16.mp4'], { stdio: 'inherit' });
console.log(JSON.stringify({ won, crack, room, hands, long }));
process.exit(0);
