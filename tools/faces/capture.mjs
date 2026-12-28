// Run from MAIN via logs/slot.py. All caches and output live outside the worktree.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { existsSync, realpathSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

if (process.env.SLOT_HELD !== '1') throw Error('Use logs/slot.py M-174');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = resolve('logs/m174');
const server = await createServer({ root, configFile: false, publicDir: false,
  cacheDir: resolve(out, 'vite'), server: { host: '127.0.0.1', port: 51774, hmr: false,
    fs: { allow: [root, realpathSync(resolve(root, 'node_modules'))] } },
  optimizeDeps: { noDiscovery: true, include: ['three', 'three/addons/loaders/GLTFLoader.js',
    'three/addons/loaders/KTX2Loader.js', 'three/addons/libs/meshopt_decoder.module.js',
    'three/addons/environments/RoomEnvironment.js'] } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => console.error(e.message));
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
  const base = server.resolvedUrls.local[0] + 'tools/faces/';
  if (process.argv[2] === 'calibrate') {
    await calibrate(page, base);
    // Reuse the same queue visit for a complete pass if the source is ready.
    const options = { cwd: out, stdio: 'inherit' };
    const python = name => execFileSync(resolve(out, 'py/bin/python'),
      ['-B', resolve(root, 'tools/faces', name)], options);
    python('measure.py');
    if (!existsSync(resolve(out, 'lift.json'))) throw Error('Run extract.py first');
    python('solve.py');
    execFileSync(process.execPath, [resolve(root, 'tools/faces/pack.mjs'), 'frames.json'], options);
  } else if (process.argv[2] !== 'film') throw Error('Choose calibrate or film');
  await film(page, base);
} finally {
  await browser?.close();
  await server.close();
}

async function calibrate(page, base) {
  await page.goto(base + 'index.html?calibrate');
  const names = await page.evaluate(async () => {
    const { studio } = await import('./studio.js');
    window.rig = await studio();
    return ['neutral', ...rig.names];
  });
  const data = {};
  for (const name of names) {
    data[name] = await page.evaluate(n => rig.draw({ [n]: 1 }).toDataURL('image/jpeg', .98).split(',')[1], name);
  }
  writeFileSync(resolve(out, 'calibration.json'), JSON.stringify(data));
  console.log(names);
}

async function film(page, base) {
  await page.goto(base + 'index.html?capture');
  await page.waitForFunction(() => window.capture, null, { timeout: 60000 });
  const { count, fps } = await page.evaluate(() => ({ count: capture.count, fps: capture.fps }));
  const button = page.locator('button'), slider = page.locator('input');
  await button.click();
  await page.waitForFunction(() => Number(document.querySelector('input').value) > 0);
  await button.click();
  await slider.fill('22');
  await page.screenshot({ type: 'jpeg', quality: 94, path: resolve(out, 'trial.jpg') });
  const sought = await page.evaluate(() => {
    const canvas = document.querySelector('canvas'), a = canvas.toDataURL();
    capture.jpeg(0);
    capture.jpeg(22);
    return a === canvas.toDataURL();
  });
  if (!sought) throw Error('Seeking changed the result');
  const frames = [];
  for (let i = 0; i < count; i++) {
    frames.push(Buffer.from(await page.evaluate(i => capture.jpeg(i), i), 'base64'));
  }
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-framerate', String(fps), '-f', 'image2pipe',
    '-vcodec', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-threads', '3', '-crf', '14',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', resolve(out, 'alex-rat-A-B.mp4')],
  { input: Buffer.concat(frames) });
  console.log(count, 'frames at', fps);
}
