// M-195: makes the drawn hints (shared/papers/*.webp, and all of them small in one picture for the flat). Free: page.js draws
// them on a canvas. `node tools/papers/draw.mjs <playwright's folder> [preview.jpg]`; needs Google Chrome and cwebp.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const [, , playwright, preview] = process.argv, here = (p) => fileURLToPath(new URL(p, import.meta.url)), out = here('../../shared/papers/');
const { chromium } = createRequire(import.meta.url)(playwright);
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage();
await page.addScriptTag({ path: here('page.js') });
const save = (data, file, type, quality) => {
  const bytes = Buffer.from(data.split(',')[1], 'base64');
  if (type === 'jpg') return writeFileSync(file, bytes);
  const png = tmpdir() + '/paper.png';
  writeFileSync(png, bytes);
  execFileSync('cwebp', ['-quiet', '-q', String(quality), png, '-o', file]);
  rmSync(png);
};
if (preview) {
  save(await page.evaluate(() => {
    const cols = 3, w = 420, h = 315, pad = 14, rows = [['yellow', 'blue', 'red'], ['aerial', 'alone', 'laugh'], ['torch', 'dots'], ['wrong', 'holds']], names = ['Etaj 1', 'Etaj 2', 'Etaj 3', 'Etaj 23'];
    const el = document.createElement('canvas'); el.width = cols * (w + pad) + pad; el.height = rows.length * (h + 44) + pad;
    const g = el.getContext('2d'); g.fillStyle = '#17141a'; g.fillRect(0, 0, el.width, el.height); g.imageSmoothingQuality = 'high'; g.font = '700 24px system-ui'; 
    rows.forEach((row, r) => { g.fillStyle = '#fff6df'; g.fillText(names[r], pad, r * (h + 44) + 32); row.forEach((n, i) => g.drawImage(window.paint(n), pad + i * (w + pad), r * (h + 44) + 44, w, h)); });
    return el.toDataURL('image/jpeg', .88);
  }), preview, 'jpg');
} else {
  mkdirSync(out, { recursive: true });
  for (const name of await page.evaluate(() => window.names)) save(await page.evaluate((n) => window.paint(n).toDataURL('image/png'), name), out + name + '.webp', 'webp', 72);
  save(await page.evaluate(() => window.sheet(4, 256).toDataURL('image/png')), out + 'all.webp', 'webp', 80);
}
await browser.close();
