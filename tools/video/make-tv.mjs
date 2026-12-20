// M-027 step 6: placeholder loops for the in-game TVs until Xer's clip arrives (free tools only).
// Renders the "Sebi TV" captions with headless Chrome (this ffmpeg has no drawtext), then ffmpeg builds two 8 s
// 720p H.264 loops, muted: a test pattern (normal) and a black-and-white, red, noisy one with static cuts (act 3).
// Usage: node tools/video/make-tv.mjs   (writes shared/video/sebi-tv.mp4 and sebi-tv-horror.mp4)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? '/Users/xer/.npm/_npx/9833c18b2d85bc59/node_modules/playwright');
const work = mkdtempSync(join(tmpdir(), 'tv-'));
const out = new URL('../../shared/video/', import.meta.url).pathname;

// Playwright's own Chromium when it is installed (open source); else the local Chrome.
const browser = await chromium.launch({ headless: true }).catch(() => chromium.launch({ channel: 'chrome', headless: true }));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
async function caption(file, html) {
  await page.setContent(`<body style="margin:0;background:transparent">${html}</body>`);
  await page.screenshot({ path: join(work, file), omitBackground: true });
}
await caption('normal.png', `<div style="position:absolute;left:0;right:0;bottom:70px;text-align:center;font:900 96px system-ui,sans-serif;
  color:#fff8df;text-shadow:0 6px 0 #162435,0 0 24px #000">Sebi TV</div>
  <div style="position:absolute;left:60px;top:50px;padding:8px 22px;border-radius:14px;background:#ff5a4e;color:#fff;font:800 44px system-ui">LIVE</div>`);
await caption('horror.png', `<div style="position:absolute;left:0;right:0;top:300px;text-align:center;font:900 120px Georgia,serif;
  letter-spacing:18px;color:#fff;text-shadow:0 0 30px #000">SEBI TV</div>`);
await browser.close();

const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const enc = ['-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-g', '48',
  '-movflags', '+faststart', '-an'];
// Normal: the moving test pattern with the caption.
ff(['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=24:duration=8', '-i', join(work, 'normal.png'),
  '-filter_complex', '[0][1]overlay=0:0', ...enc, join(out, 'sebi-tv.mp4')]);
// Horror: grey, pushed to red, grain, and a burst of static for the last half second of every 4 s.
ff(['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=24:duration=8', '-i', join(work, 'horror.png'),
  '-f', 'lavfi', '-i', 'color=c=gray:size=1280x720:rate=24:duration=8',
  '-filter_complex', [
    '[2]noise=alls=100:allf=t+u[n]',
    "[0][n]overlay=0:0:enable='gt(mod(t,4),3.5)'[s]",
    '[s][1]overlay=0:0,hue=s=0,eq=contrast=1.4:brightness=-0.25,noise=alls=16:allf=t,colorchannelmixer=rr=1:gg=.35:bb=.3',
  ].join(';'), ...enc.map((v) => v === '30' ? '33' : v), '-r', '20', join(out, 'sebi-tv-horror.mp4')]);
rmSync(work, { recursive: true, force: true });
console.log('wrote', out);
