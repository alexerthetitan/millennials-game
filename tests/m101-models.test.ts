import assert from 'node:assert/strict';
import test from 'node:test';
import { globSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { bind, type Hub } from '../server/bind.ts';
import { Room } from '../server/room.ts';
import { fetchGlb, keepTrying, onTrouble } from '../shared/fetch-model.ts';
import { createPlayerActor } from '../shared/players/actor.ts';
import type { PlayerRig } from '../shared/players/rig.ts';

const klax = readFileSync(new URL('../shared/players/tv/klax.glb', import.meta.url));
const answers = (...list: (() => Response)[]) => async () => list.shift()!();

test('M-101: a page instead of the model (200 OK), an error, half a file: refused, and said', async () => {
  const page = () => new Response('<!doctype html><html lang="ro"></html>', { headers: { 'content-type': 'text/html' } });
  await assert.rejects(fetchGlb('/assets/klax-1.glb', { get: answers(page) }), /klax-1\.glb: not a model but text\/html/);
  await assert.rejects(fetchGlb('/klax.glb', { get: answers(() => new Response('', { status: 404 })) }), /klax\.glb: 404/);
  await assert.rejects(fetchGlb('/klax.glb', { get: answers(() => new Response(klax.subarray(0, 5000))) }), /5000 of \d+ bytes/);
  assert.equal((await fetchGlb('/klax.glb', { get: answers(() => new Response(klax)) })).byteLength, klax.length);
});

test('M-101: a download that stands still ends', async () => {
  const get = async (_url: string, { signal }: RequestInit) => new Response(new ReadableStream({
    start(line) { line.enqueue(new Uint8Array(100)); signal!.addEventListener('abort', () => line.error(signal!.reason)); },
  }));
  await assert.rejects(fetchGlb('/klax.glb', { get, stalled: 30 }), /nothing came/);
});

test('M-101: every packed model passes the check', async () => {
  const files = globSync('shared/{players,sebi}/**/*.glb', { cwd: new URL('..', import.meta.url).pathname });
  assert.ok(files.length >= 15);
  for (const file of files) await fetchGlb(file, { get: answers(() => new Response(readFileSync(new URL('../' + file, import.meta.url)))) });
});

test('M-101: the capsule gives way to a model that comes at the third try; the round waits for the first only', async () => {
  const warn = console.warn, said: string[] = [], page = globalThis as { document?: unknown }, was = page.document;
  console.warn = () => {};
  onTrouble((text) => said.push(text));
  page.document = { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
  try {
    const group = new THREE.Group(), capsule = new THREE.Mesh(), rig = { root: new THREE.Group(), dispose() {} } as unknown as PlayerRig;
    group.add(capsule);
    let tries = 0, came = () => {};
    const there = new Promise<void>((done) => { came = done; });
    const actor = createPlayerActor('klax', group, [capsule], async () => { if (++tries < 3) throw new Error('klax.glb: 404'); return rig; }, () => came(), [5, 5]);
    await actor.loaded;
    assert.deepEqual([tries, capsule.visible], [1, true]);
    await there;
    assert.deepEqual([tries, capsule.visible, actor.rig], [3, false, rig]);
    await new Promise((next) => setTimeout(next, 5));
    assert.match(said[0], /^klax: model failed to load.*klax\.glb: 404$/);
    assert.match(said.at(-1)!, /came at try 3/);
    actor.dispose();
    // A round that is over asks for nothing more.
    let asked = 0, over = false;
    await keepTrying('rada', async () => { asked++; throw new Error('404'); }, () => {}, () => over, [5, 5]);
    over = true;
    await new Promise((next) => setTimeout(next, 30));
    assert.equal(asked, 1);
  } finally { console.warn = warn; onTrouble(() => {}); page.document = was; }
});

test('M-101: a TV hears which start of the server this is, and its troubles reach the log; a phone has none to tell', () => {
  const log: string[] = [];
  const start = () => {
    let join: Parameters<Hub['on']>[1] = () => {};
    const hub = { on: (_: string, handle: typeof join) => { join = handle; }, to: () => ({ emit() {} }) } as unknown as Hub;
    bind(hub, new Room('ABCD'), 'http://x/', '1', { failed: (error, where) => log.push(where + ': ' + String(error)) });
    return (port: number) => {
      const sent = new Map<string, unknown>(), heard = new Map<string, (...args: unknown[]) => void>();
      join({ id: 'p' + port, handshake: { headers: { origin: 'http://localhost:' + port } }, join() {}, emit: (name: string, ...args: unknown[]) => { sent.set(name, args[0]); }, on: (name: string, handler: never) => { heard.set(name, handler); } } as never);
      return { sent, heard };
    };
  };
  const first = start(), tv = first(5173), again = first(5173), other = start()(5173), phone = first(5174);
  assert.ok(tv.sent.get('run'));
  assert.equal(tv.sent.get('run'), again.sent.get('run'), 'a line that dropped is no new start');
  assert.notEqual(tv.sent.get('run'), other.sent.get('run'));
  assert.equal(phone.sent.get('run'), tv.sent.get('run'), 'M-190: a phone hears it too');
  assert.ok(!phone.heard.has('trouble'));
  tv.heard.get('trouble')!('klax: ' + 'x'.repeat(1000));
  tv.heard.get('trouble')!({ not: 'text' });
  assert.equal(log.length, 1);
  assert.ok(log[0].startsWith('TV page: klax: x') && log[0].length < 420);
});
