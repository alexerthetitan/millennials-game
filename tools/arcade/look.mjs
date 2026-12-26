// M-125: pictures of the trial. node tools/arcade/look.mjs OUT
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/Users/xer/.npm/_npx/9833c18b2d85bc59/node_modules/playwright');
const { build } = await import('vite');
const out = process.argv[2]; mkdirSync(out, { recursive: true });
await build({ root: new URL('.', import.meta.url).pathname, base: './', logLevel: 'error', configFile: false, build: { outDir: out + '/page', emptyOutDir: true, assetsInlineLimit: 1e7, modulePreload: false } });
const { preview } = await import('vite');
const server = await preview({ root: new URL('.', import.meta.url).pathname, configFile: false, logLevel: 'error', build: { outDir: out + '/page' }, preview: { port: 31250, strictPort: true, host: '127.0.0.1' } });
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => console.log(m.text()));
await page.goto('http://127.0.0.1:31250/?film');
const shot = (name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 90 });
for (let i = 0; i < 12; i++) { const s = await page.evaluate(() => { const r = window.play(5); return { ...r, heard: r.heard.map(([t, k]) => t.toFixed(1) + k).join(' ') }; }); console.log(JSON.stringify(s)); if (i % 2 === 0 && i < 8) await shot('game' + i); }
for (const t of [2.5, 4.2, 6, 7.2, 8.3, 9]) { await page.evaluate((x) => window.scare(x), t); await shot('scare' + t); }
await browser.close(); await server.close?.(); process.exit(0);
