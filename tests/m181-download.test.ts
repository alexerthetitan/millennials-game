import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { createDownload, type Progress, type Store } from '../client/download.ts';
import { forPhone, turn } from '../scripts/download-list.ts';

const items = [{ url: '/assets/a-1.glb', size: 3 }, { url: '/assets/b-1.m4a', size: 5 }, { url: '/assets/c-1.json', size: 4 }];
const bytes = (size: number) => new Uint8Array(size).fill(size);
function setup(files = new Map<string, ArrayBuffer>(), { full = false, broken = 0 } = {}) {
  const asked: string[] = [], said: Progress[] = [];
  const store: Store = { keys: async () => [...files.keys()], get: async (url) => files.get(url),
    put: async (url, data) => { if (full) throw new Error('full'); files.set(url, data); }, drop: async (urls) => { for (const url of urls) files.delete(url); } };
  const net = (async (input: string) => {
    asked.push(input);
    if (broken-- > 0) throw new Error('no line');
    const item = items.find(({ url }) => url === input);
    return item ? new Response(bytes(item.size)) : new Response('?', { status: 404 });
  }) as unknown as typeof fetch;
  return { files, asked, said, game: createDownload(items, store, net, (now) => said.push(now), [5, 5]) };
}

test('everything comes once, is counted in bytes, and is handed out without the network', async () => {
  const { files, asked, said, game } = setup(new Map([['/assets/old-0.glb', new ArrayBuffer(2)]]));
  await game.start();
  await sleep(20);
  assert.deepEqual([...files.keys()].sort(), items.map((it) => it.url));
  assert.deepEqual(said.at(-1), { done: 12, total: 12, stuck: false, over: true, missing: 0, loose: false });
  assert.ok(said.every((now, i) => !i || now.done >= said[i - 1]!.done), 'the bar never goes back');
  const answer = await game.answer('/assets/b-1.m4a');
  assert.equal(answer.headers.get('content-type'), 'audio/mp4');
  assert.deepEqual(new Uint8Array(await answer.arrayBuffer()), bytes(5));
  assert.equal((await (await game.answer(new Request('http://phone/assets/a-1.glb'))).arrayBuffer()).byteLength, 3, 'as three.js asks');
  assert.equal(asked.length, 3);
  const later = setup(files);
  await later.game.start();
  assert.equal(later.asked.length, 0, 'the next evening');
  assert.equal(later.said[0]!.over, true);
});

test('a file needed at once is not fetched twice; what is not in the list goes past', async () => {
  const { asked, game } = setup();
  const [one, two] = await Promise.all([game.answer('/assets/c-1.json'), game.answer('/assets/c-1.json'), game.start()]);
  assert.equal((await one.arrayBuffer()).byteLength + (await two.arrayBuffer()).byteLength, 8);
  await sleep(20);
  assert.equal(asked.filter((url) => url.includes('c-1')).length, 1);
  assert.equal((await game.answer('/other')).status, 404);
});

test('a lost line is tried again; a phone that keeps nothing still plays', async () => {
  const lost = setup(undefined, { broken: 2 });
  await lost.game.start();
  await sleep(60);
  assert.ok(lost.said.some((now) => now.stuck));
  assert.equal(lost.said.at(-1)!.over, true);
  const full = setup(undefined, { full: true });
  await full.game.start();
  await sleep(20);
  assert.equal((await (await full.game.answer('/assets/a-1.glb')).arrayBuffer()).byteLength, 3);
});

test('the list: the light files only, the flat first and the films last', () => {
  const all = new Set(['/shared/santas/film/rest.mp4', '/shared/santas/film/phone/rest.mp4', '/shared/fx/textures/water.webp', '/shared/fx/textures/water-phone.webp']);
  for (const no of ['/shared/santas/film/rest.mp4', '/shared/fx/textures/water.webp', '/shared/apartment/tv/apartment.glb', '/shared/apartment/lightmaps/hall-on.ktx2', '/shared/video/sebi-tv-1.webm', '/shared/audio/tv/sebi-tv-1.m4a'])
    assert.equal(forPhone(no, all), false, no);
  for (const yes of ['/shared/santas/film/phone/rest.mp4', '/shared/fx/textures/water-phone.webp', '/shared/apartment/lightmaps/hall-on-lite.ktx2', '/shared/audio/sebi/ogg/A1.ogg', '/client/film/win.mp4'])
    assert.equal(forPhone(yes, all), true, yes);
  assert.ok(turn('/shared/apartment/phone/apartment.glb') < turn('/shared/players/phone/alex.glb'));
  assert.ok(turn('/shared/audio/sebi/ogg/A1.ogg') < turn('/client/film/win.mp4'));
});

test('the file server knows every kind of file on the list', async () => {
  const { readdirSync, writeFileSync, mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const { pageFiles } = await import('../server/gateway.ts');
  const folder = mkdtempSync(join(tmpdir(), 'm181-'));
  for (const kind of ['glb', 'ktx2', 'webp', 'jpg', 'json', 'bin', 'm4a', 'ogg', 'mp4']) writeFileSync(join(folder, 'a.' + kind), '1');
  assert.equal(pageFiles(folder).size, readdirSync(folder).length);
});
