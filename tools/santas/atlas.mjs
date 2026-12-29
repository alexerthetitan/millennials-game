// M-192: the picture the three Santas on the landing share (bake.ts has the tiles): their own, with the game's blood over the clothes and faces.
// FILM=<the film's src-v2> OUT=shared/santas PLAYWRIGHT=<its folder> node tools/santas/atlas.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const FILM = process.env.FILM, OUT = process.env.OUT ?? 'shared/santas', { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const glb = (who) => {
  const b = readFileSync(join(FILM, who + '.glb')), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  return Object.fromEntries(j.materials.flatMap((m) => {
    const t = m.pbrMetallicRoughness?.baseColorTexture; if (!t) return [];
    const im = j.images[j.textures[t.index].source], v = j.bufferViews[im.bufferView], at = v.byteOffset ?? 0;
    return [[/tripo/.test(m.name) ? 'body' : /Face/.test(m.name) ? 'face' : /Hands/.test(m.name) ? 'hands' : /Eye/.test(m.name) ? 'eye' : /Iris/.test(m.name) ? 'iris' : 'mouth', `data:${im.mimeType};base64,` + bin.subarray(at, at + v.byteLength).toString('base64')]];
  }));
};
const browser = await chromium.launch({ channel: process.env.CHANNEL }), page = await browser.newPage();
const made = await page.evaluate(async ({ who, blood }) => {
  const img = (src) => new Promise((done, bad) => { const i = new Image(); i.onload = () => done(i); i.onerror = bad; i.src = src; });
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048;
  const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.fillStyle = '#b9975a'; c.fillRect(0, 0, 2048, 2048);
  const red = await img(blood), B = red.width;
  // Parts of the blood atlas (shared/decor/pictures.ts), the picture's top-left corner first.
  const cells = [[.63086, .75, .89697, .99219], [.2959, .22363, .53906, .3877], [.00781, .39551, .24658, .6333], [.72412, .41943, .95947, .6333], [.25439, .40234, .47119, .6333], [.479, .40674, .71631, .6333], [.00781, .02881, .50586, .17773], [.16211, .67334, .44531, .99219]];
  let r = 11; const R = () => (r = r * 16807 % 2147483647) / 2147483647;
  const stain = (x, y, size, n, small, big) => {
    c.save(); c.beginPath(); c.rect(x, y, size, size); c.clip();
    for (let i = 0; i < n; i++) {
      const [l, b, rt, t] = cells[Math.floor(R() * cells.length)], w = (rt - l) * B, h = (t - b) * B, k = size * (small + (big - small) * R()) / Math.max(w, h);
      c.save(); c.translate(x + R() * size, y + R() * size); c.rotate(R() * 6.3); c.drawImage(red, l * B, (1 - t) * B, w, h, -w * k / 2, -h * k / 2, w * k, h * k); c.restore();
    }
    c.restore();
  };
  for (const [k, one] of who.entries()) {
    const x = k % 2 * 1024, y = (k >> 1) * 1024, fx = 1024 + k % 2 * 512, fy = 1024 + (k >> 1) * 512;
    c.drawImage(await img(one.body), x, y, 1024, 1024); stain(x, y, 1024, 46, .1, .3);
    c.drawImage(await img(one.face), fx, fy, 512, 512); stain(fx, fy, 512, 9, .12, .3);
  }
  c.drawImage(await img(who[0].hands), 1536, 1536, 256, 256); stain(1536, 1536, 256, 10, .2, .4);
  c.drawImage(await img(who[0].eye), 1792, 1536, 128, 128); c.drawImage(await img(who[0].iris), 1920, 1536, 128, 128); c.drawImage(await img(who[0].mouth), 1536, 1792, 256, 256);
  const half = document.createElement('canvas'); half.width = half.height = 1024; const h = half.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(cv, 0, 0, 1024, 1024);
  return [cv.toDataURL('image/webp', .8), half.toDataURL('image/webp', .78)];
}, { who: ['mos', 'slab', 'rotund'].map(glb), blood: 'data:image/webp;base64,' + readFileSync(new URL('../../shared/stairwell/blood_atlas.webp', import.meta.url)).toString('base64') });
await browser.close();
for (const [i, name] of ['left.webp', 'left_phone.webp'].entries()) { const b = Buffer.from(made[i].split(',')[1], 'base64'); writeFileSync(join(OUT, name), b); console.log(name, Math.round(b.length / 1024) + ' KB'); }
