// M-163: solved faces (act-*.json) as sheets of pictures in the plain studio, to be looked at. From MAIN: python3 logs/slot.py M-163 node <this file> who:act-name[:every] ...
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';

if (process.env.SLOT_HELD !== '1') throw Error('Use logs/slot.py M-163');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url)), out = resolve('logs/m163');
const server = await createServer({ root, configFile: false, publicDir: false, cacheDir: resolve(out, 'vite'),
  server: { host: '127.0.0.1', port: 51763, hmr: false, fs: { allow: [root, realpathSync(resolve(root, 'node_modules'))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  for (const one of process.argv.slice(2)) {
    const [who, name, every = '4'] = one.split(':'), { frames } = JSON.parse(readFileSync(resolve(out, name + '.json'), 'utf8'));
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(who, e.message));
    await page.goto(server.resolvedUrls.local[0] + 'tools/faces/index.html?calibrate');
    const jpeg = await page.evaluate(async ([who, faces]) => {
      const rig = await (await import('./studio.js')).studio(who), W = 256, across = 8, c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = W * across; c.height = W * Math.ceil(faces.length / across);
      faces.forEach((s, i) => g.drawImage(rig.draw(s), 90, 60, 460, 520, i % across * W, Math.floor(i / across) * W, W, W));
      return c.toDataURL('image/jpeg', .88).split(',')[1];
    }, [who, frames.filter((_, i) => i % +every === 0).map((it) => it.s)]);
    writeFileSync(resolve(out, `sheet-${name}.jpg`), Buffer.from(jpeg, 'base64'));
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }
