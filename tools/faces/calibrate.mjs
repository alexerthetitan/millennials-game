// M-163: every face shape of Sebi and the four players alone at 1, as pictures for measure.py. Run from MAIN: python3 logs/slot.py M-163 node <this file>
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { realpathSync, writeFileSync } from 'node:fs';

if (process.env.SLOT_HELD !== '1') throw Error('Use logs/slot.py M-163');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url)), out = resolve('logs/m163');
const server = await createServer({ root, configFile: false, publicDir: false, cacheDir: resolve(out, 'vite'),
  server: { host: '127.0.0.1', port: 51763, hmr: false, fs: { allow: [root, realpathSync(resolve(root, 'node_modules'))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  for (const who of process.argv.length > 2 ? process.argv.slice(2) : ['sebi', 'marica', 'rada', 'klax', 'alex']) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(who, e.message));
    await page.goto(server.resolvedUrls.local[0] + 'tools/faces/index.html?calibrate');
    const names = await page.evaluate(async (who) => { window.rig = await (await import('./studio.js')).studio(who); return ['neutral', ...rig.names]; }, who);
    const data = {};
    for (const name of names) data[name] = await page.evaluate((n) => rig.draw({ [n]: 1 }).toDataURL('image/jpeg', .95).split(',')[1], name);
    writeFileSync(resolve(out, `calibration-${who}.json`), JSON.stringify(data));
    console.log(who, names.length);
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }
