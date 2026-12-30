import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { connect, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gateway, pack, pageFiles, passedOn, REMOTE } from '../server/gateway.ts';
import { bind, WRONG_CODES, type Hub } from '../server/bind.ts';
import { Room } from '../server/room.ts';

const open = async (server: Server) => { server.listen(0, '127.0.0.1'); await once(server, 'listening'); return (server.address() as AddressInfo).port; };

test('M-082: the link serves the built page and the game connection, nothing else', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'm082-')), root = join(dir, 'dist');
  mkdirSync(join(root, 'assets'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<p>joc</p>'.repeat(50));
  writeFileSync(join(root, 'assets/a.m4a'), '0123456789');
  writeFileSync(join(root, 'assets/a.js.map'), 'source');
  writeFileSync(join(dir, 'secret.json'), '{}');
  const heard: { url?: string; origin?: string; remote?: unknown }[] = [];
  const game = createServer((req, res) => { heard.push({ url: req.url, origin: req.headers.origin, remote: req.headers[REMOTE] }); res.end('game'); });
  game.on('upgrade', (req, socket) => { heard.push({ url: req.url, origin: req.headers.origin, remote: req.headers[REMOTE] }); socket.end('HTTP/1.1 101 Switching Protocols\r\n\r\nhello'); });
  const files = pageFiles(root);
  await pack(files, join(dir, 'cache'));
  const door = gateway(files, await open(game)), port = await open(door), at = `http://127.0.0.1:${port}`;
  const raw = (text: string) => new Promise<string>((done) => {
    let said = '';
    const socket = connect(port, '127.0.0.1', () => socket.write(text));
    socket.on('data', (chunk) => { said += chunk; }).on('error', () => done(said)).on('close', () => done(said));
  });
  try {
    const page = await fetch(at + '/?code=ABCD', { headers: { 'accept-encoding': 'br' } });
    assert.equal(page.headers.get('content-encoding'), 'br');
    assert.equal(await page.text(), '<p>joc</p>'.repeat(50));
    const part = await fetch(at + '/assets/a.m4a', { headers: { range: 'bytes=2-4' } });
    assert.deepEqual([part.status, part.headers.get('content-range'), await part.text()], [206, 'bytes 2-4/10', '234']);
    assert.equal(await (await fetch(at + '/assets/a.m4a', { headers: { range: 'bytes=-3' } })).text(), '789');
    assert.equal((await fetch(at + '/assets/a.m4a', { headers: { range: 'bytes=20-' } })).status, 416);
    for (const path of ['/secret.json', '/../secret.json', '/%2e%2e/secret.json', '/assets/a.js.map', '/assets', '/__dev/layout', '/socket.io/../secret.json', '//secret.json'])
      assert.match(await raw(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`), /^HTTP\/1.1 404 /, path);
    assert.equal(heard.length, 0);
    // This one ended the whole program (the review).
    await raw('GET /socket.io/?EIO=4 HTTP/1.1\r\nHost: x\r\nTrailer: X\r\nConnection: close\r\n\r\n');
    assert.equal(heard.splice(0).length, 1);
    // Posing as the TV: the game hears a phone all the same.
    await fetch(at + '/socket.io/?EIO=4', { headers: { origin: 'http://x:5173', [REMOTE]: '' } });
    await raw('GET /socket.io/?EIO=4&transport=websocket HTTP/1.1\r\nHost: x\r\nOrigin: http://x:5173\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n');
    assert.deepEqual(heard.map((one) => [one.origin, one.remote]), [['http://online:5174', '127.0.0.1'], ['http://online:5174', '127.0.0.1']]);
    assert.equal(await raw('GET /other HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n'), '');
  } finally {
    door.close(); door.closeAllConnections(); game.close(); game.closeAllConnections();
    rmSync(dir, { recursive: true });
  }
});

test('M-082: a player who comes through the link is never the TV, and may use the same browser as the TV', () => {
  let enter!: Parameters<Hub['on']>[1];
  const hub: Hub = { on: (_event, handle) => { enter = handle; }, to: () => ({ emit() {} }) };
  bind(hub, new Room('ABCD'), 'https://x/', '', { tvPort: 19173 });
  const page = (id: string, headers: Record<string, unknown>) => {
    const heard = new Map<string, (...args: never[]) => void>(), sent: string[] = [];
    enter({ id, handshake: { address: '127.0.0.1', headers: { 'user-agent': 'Chrome', ...headers } }, on: (name, handler) => { heard.set(name, handler as never); }, emit: ((name: string) => { sent.push(name); }) as never, join() {} });
    return { heard, sent };
  };
  assert.ok(page('tv', { origin: 'http://localhost:19173' }).sent.includes('welcome'));
  assert.ok(!page('dev', { origin: 'http://localhost:5173' }).sent.includes('welcome'));
  const friend = page('friend', { ...passedOn({ 'cf-connecting-ip': '1.2.3.4', origin: 'http://localhost:19173' }, '127.0.0.1') });
  assert.ok(!friend.sent.includes('welcome'));
  assert.ok(!page('liar', { origin: 'http://localhost:19173', [REMOTE]: '1.2.3.4' }).sent.includes('welcome'));
  let result: unknown;
  friend.heard.get('join')!(...(['ABCD', null, (reply: unknown) => { result = reply; }] as never[]));
  assert.equal((result as { ok: boolean }).ok, true);
  // Guessing the code: after so many wrong ones the right one does not help either; somebody else still gets in.
  // (M-205: from a few pages, not one each: how many an address may have open is limited too.)
  const guessing = new Map<string, ReturnType<typeof page>>();
  const guess = (id: string, address: string, code: string) => { if (!guessing.has(id)) guessing.set(id, page(id, passedOn({ 'cf-connecting-ip': address }, ''))); guessing.get(id)!.heard.get('join')!(...([code, null, (reply: unknown) => { result = reply; }] as never[])); return (result as { ok: boolean }).ok; };
  for (let i = 0; i < WRONG_CODES; i++) assert.equal(guess('g' + i % 4, '6.6.6.6', 'WXYZ'), false);
  assert.equal(guess('last', '6.6.6.6', 'ABCD'), false);
  assert.equal(guess('other', '7.7.7.7', 'ABCD'), true);
});
