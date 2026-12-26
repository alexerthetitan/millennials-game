// M-125: the clip for Xer: the game played for a while, then the scare. After look.mjs. node tools/arcade/film.mjs OUT
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('/Users/xer/.npm/_npx/9833c18b2d85bc59/node_modules/playwright');
const out = process.argv[2], FPS = 30, FROM = 17, PLAY = 12, GAP = .8, root = new URL('.', import.meta.url).pathname, repo = root + '../../';
mkdirSync(out + '/f', { recursive: true });
await preview({ root, configFile: false, logLevel: 'error', build: { outDir: out + '/page' }, preview: { port: 31251, strictPort: true, host: '127.0.0.1' } });
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto('http://127.0.0.1:31251/?film');
const SCARE = await page.evaluate(() => window.SCARE), heard = [];
await page.evaluate((s) => window.play(s), FROM);
let n = 0;
const save = (data) => writeFileSync(`${out}/f/${String(n++).padStart(5, '0')}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
const grab = (what, at) => page.evaluate(([w, t]) => { const r = window[w](t); return { url: document.querySelector('canvas').toDataURL('image/jpeg', .95), heard: r?.heard ?? [] }; }, [what, at]);
for (let i = 0; i < PLAY * FPS; i++) { const it = await grab('play', 1 / FPS); heard.push(...it.heard); save(it.url); }
for (let i = 0; i < Math.round((GAP + SCARE.end + .3) * FPS); i++) save((await grab('scare', i / FPS - GAP)).url);
await browser.close();
const long = n / FPS, start = PLAY + GAP, crack = start + SCARE.crack;
const P = '/Users/xer/Downloads/unity packs/Soundspack/', A = P + 'arcade-previews-organized/ARCADE/FX/game-fx-', G = P + 'survival-previews-organized/FARMLIFE & HOUSING/DEBRIS/object-glass-';
const FX = { open: 'retro-ui-button-single-01', shut: 'retro-ui-button-single-05', seen: '8-bit-chiptune-glitch-fast-vibrato-short-03', caught: '8-bit-chiptune-impact-03', hide: 'retro-ui-button-single-03', won: 'points-count-01' };
const tracks = [
  { f: A + 'level-music-09.mp3', at: 0, db: -11, cut: `atrim=0.1:${PLAY + .1},highpass=f=170,afade=t=out:st=${PLAY - .1}:d=0.1,` },
  // The same tune: nothing in it says what is coming.
  { f: A + 'level-music-09.mp3', at: start + .15, db: -11, cut: `atrim=0.1:${SCARE.crack - .05},highpass=f=170,` },
  ...heard.map(([t, s]) => ({ f: A + FX[s] + '.mp3', at: Math.max(0, t - FROM - .08), db: -15, cut: '' })),
  { f: repo + 'shared/audio/horror/hit.m4a', at: crack, db: 4, cut: '' }, { f: G + 'smash-debris-01.mp3', at: crack - .08, db: 5, cut: '' }, { f: G + 'debris-fall-sequence-short-06.mp3', at: crack + .35, db: 6, cut: '' },
];
const filter = tracks.map((it, i) => `[${i + 1}:a]${it.cut}asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${it.db}dB,adelay=${Math.round(it.at * 1000)}:all=1[a${i}]`).join(';') + ';' + tracks.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${tracks.length}:normalize=0:duration=longest,alimiter=limit=.89:level=0,atrim=0:${long}[a]`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', out + '/f/%05d.jpg', ...tracks.flatMap((it) => ['-i', it.f]), '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out + '/M-125-PC-Marica-proba.mp4'], { stdio: 'inherit' });
// The game to play, as one file.
const html = readFileSync(out + '/page/index.html', 'utf8'), src = html.match(/<script[^>]*src="\.\/([^"]+)"[^>]*><\/script>/);
writeFileSync(out + '/M-125-joc-de-incercat.html', html.replace(src[0], '').replace('</html>', () => '<script type="module">' + readFileSync(out + '/page/' + src[1], 'utf8').replaceAll('</script', '<\\/script') + '</script></html>'));
console.log(JSON.stringify({ long, start, crack, heard: heard.map(([t, s]) => [(t - FROM).toFixed(2), s]) }));
process.exit(0);
