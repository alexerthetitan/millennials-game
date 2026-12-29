// M-190: what the audit of the phones and the connection found: a line that stands still, a second tab, a READY of another loading screen, a
// TV page loaded again, a download that stops half-way, a browser that keeps nothing or has no sound.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { bind, TV_BACK, type Hub } from '../server/bind.ts';
import { Chase } from '../server/chase.ts';
import { readLayout } from '../server/layout.ts';
import { Moments } from '../server/moments.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { createDownload, type Progress, type Store } from '../client/download.ts';
import { openingFlow } from '../host/opening/flow.ts';
import { CHASE, type ChaseScript, type ChaseView, type Danger } from '../shared/chases.ts';
import { HZ } from '../shared/constants.ts';
import { useLayout } from '../shared/level/layout.ts';
import { chaseOf } from '../shared/moment.ts';
import { meddled } from './places.ts';

registerHooks({ load: (url, context, next) => url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context) });
useLayout(readLayout('public/levels/apartment-layout.json'));

/** Alex and Rada at 12 °C, the thermostat out of the hall in his hands (M-191), he in the race down the hall. `says`: what his phone sends every tick (undefined: nothing). */
function race() {
  const room = new Room('M190', Date.now, { ejects: true }) as any;
  ['alex', 'rada'].forEach((c, i) => { room.join('p' + i, 'M190'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  room.rhythm = new Rhythm(['race'] as never);
  const alex = [...room.sessions.values()].find((s: any) => s.character === 'alex') as any;
  let seq = 0;
  const t = { room, alex, says: {} as object | undefined, chase: () => chaseOf(room.moment?.view()) as ChaseView | undefined,
    tick(k = 1) { while (k--) { room.round.temperature = 12; if (t.says) room.input(alex.socket, { x: 0, z: 0, yaw: alex.pose.yaw, seq: ++seq, ...t.says }); room.input('p1', { x: 0, z: 0, yaw: 0, seq }); room.tick(); } } };
  room.scares.on = false; room.moments = new Moments();
  t.tick(2);
  alex.pose = { x: 6.3, z: 6.9, yaw: 0 };
  meddled(room, 'race', 'alex');
  for (let n = 0; n < 60 * HZ && !t.chase(); n++) t.tick();
  assert.equal(t.chase()?.id, 'race');
  return t;
}
/** How far into its part the scene is after `k` more ticks. */
function runs(t: ReturnType<typeof race>, k: number) { const was = t.room.round.elapsed - t.chase()!.at, part = t.chase()!.part; t.tick(k); return part === t.chase()?.part ? t.room.round.elapsed - t.chase()!.at - was : k; }

test('1: the scene waits for a phone that has gone silent on an open line, and for one that lies hidden or upright', () => {
  for (const says of [undefined, { away: true }]) {
    const t = race();
    t.says = says;
    t.tick(CHASE.silent + 2);
    assert.equal(runs(t, 2 * HZ), 0, `waits (${JSON.stringify(says)})`);
    assert.ok(!t.chase()!.end);
  }
});

const SCRIPT: ChaseScript = { first: 'hold', caught: 'caught', parts: {
  hold: { do: 'hold', ticks: 100, word: 'pull', from: 10, next: 'pick' },
  pick: { do: 'choose', ticks: 60, ways: [{ word: 'pull', to: 'press' }, { word: 'pull', to: 'press' }], silent: 1 },
  press: { do: 'press', ticks: 60, word: 'pull', marks: [[20, 40]], next: 'away' },
  caught: { do: 'watch', ticks: 20, next: 'away' },
} };
const EASY: Danger = { kills: true, steps: 3, miss: 1, silent: 1, window: 4 };
test('1: a silent second does not open the hand that holds; a lost line does', () => {
  for (const open of [true, false]) {
    const c = new Chase('struggle', 'alex', 0, { script: SCRIPT, danger: EASY });
    c.act({ part: 'hold', at: 1, hold: true }, 1);
    c.tick(1, true); c.tick(2, false, open);
    assert.equal(!!c.view().held, open);
  }
});

test('8: a choice from before its words were there does not count; a press half a second late does', () => {
  const c = new Chase('struggle', 'alex', 0, { script: SCRIPT, danger: EASY });
  c.act({ part: 'hold', at: 1, hold: true }, 1);
  let now = 1;
  while (c.view().part === 'hold') c.tick(++now, true);
  const { at } = c.view();
  c.act({ part: 'pick', at: at - 3, pick: 1 }, now);
  assert.equal(c.view().picked, undefined);
  while (now < at + 5) c.tick(++now, true);
  c.act({ part: 'pick', at: now, pick: 0 }, now);
  while (c.view().part !== 'press') c.tick(++now, true);
  const mark = c.view().marks![0]!.at, comes = mark + EASY.window + 10;
  while (now < comes) c.tick(++now, true);
  c.act({ part: 'press', at: mark + EASY.window, }, now);
  assert.equal(c.closer, 0, 'made in time on their picture');
});

/** The server's side of the pages, by hand. */
function pages(flow = false) {
  const on: Record<string, any> = {}, heard: Record<string, [string, ...any[]][]> = {}, channels: Record<string, Set<string>> = {};
  let enter: (peer: any) => void = () => {};
  const hub = { on: (_: string, f: any) => { enter = f; }, to: (channel: string) => ({ emit: (...what: any[]) => { for (const id in heard) if (channels[id]!.has(channel)) heard[id]!.push(what as never); } }) } as unknown as Hub;
  const room = new Room('ABCD', Date.now, { flow } as never) as any, tick = bind(hub, room, 'http://127.0.0.1:5174/', 'qr');
  const open = (id: string, origin = 'http://127.0.0.1:5174') => { on[id] = {}; heard[id] = []; channels[id] = new Set(); enter({ id, handshake: { headers: { origin } }, on: (name: string, f: any) => { on[id][name] = f; }, emit: (...what: any[]) => heard[id]!.push(what as never), join: (c: string) => channels[id]!.add(c), leave: (c: string) => channels[id]!.delete(c) }); };
  const shut = (id: string) => { on[id].disconnect(); delete heard[id]; }, say = (id: string, name: string, ...args: any[]) => { let reply: any; on[id][name](...args, (r: any) => { reply = r; }); return reply; };
  const tv = (id: string) => open(id, 'http://127.0.0.1:5173'), state = (id: string) => heard[id]!.findLast(([name]) => name === 'state')?.[1];
  return { room, tick, on, heard, open, shut, say, tv, state };
}

test('2: a second tab: the first one is told, once, and hears no more of the room', () => {
  const t = pages();
  t.tv('tv'); t.open('a'); t.open('b');
  const { token } = t.say('a', 'join', 'ABCD', null);
  t.say('a', 'pick', 'alex');
  assert.equal(t.say('b', 'join', 'ABCD', token).character, 'alex');
  assert.equal(t.heard.a!.filter(([name]) => name === 'replaced').length, 1);
  const before = t.heard.a!.length;
  t.say('tv', 'navigate', 'select'); t.tick();
  assert.equal(t.heard.a!.length, before);
  assert.equal(t.state('b')?.phase, 'select');
  t.shut('a'); t.tick();
  assert.ok(t.state('b').players[0].connected, 'the old tab closes: the seat stays with the new one');
});

test('9: the menu pause outlives the TV page that is loaded again, but not for ever', () => {
  const t = pages(), run = () => { const was = t.room.round.elapsed; t.tick(); return t.room.round.elapsed - was; };
  t.tv('tv'); t.open('a'); t.say('a', 'join', 'ABCD', null); t.say('a', 'pick', 'alex');
  t.say('tv', 'navigate', 1);
  t.on.tv.pause(true);
  t.shut('tv');
  assert.equal(run(), 0);
  t.tv('tv2');
  for (let n = 0; n < TV_BACK + 5; n++) assert.equal(run(), 0);
  t.on.tv2.pause(false);
  assert.equal(run(), 1);
  t.on.tv2.pause(true); t.shut('tv2');
  let n = 0;
  while (!run()) assert.ok(++n <= TV_BACK);
});

test('11: a READY of an earlier loading screen, or before the flat is there, does not count', () => {
  const t = pages(true);
  t.tv('tv'); t.say('tv', 'mode', 'heat'); t.open('a'); t.open('b');
  t.say('a', 'join', 'ABCD', null); t.say('a', 'pick', 'alex'); t.say('b', 'join', 'ABCD', null); t.say('b', 'pick', 'rada');
  t.say('tv', 'navigate', 1);
  const first = t.state('a').load, is = () => t.state('a').players.find((p: any) => p.character === 'alex');
  assert.equal(typeof first, 'number');
  t.say('tv', 'navigate', 'lobby'); t.say('tv', 'navigate', 1);
  const second = t.state('a').load;
  assert.notEqual(second, first);
  t.on.a.loaded(first); t.on.a.ready(first);
  assert.ok(!is().loaded && !is().ready);
  t.on.a.ready(second);
  assert.ok(!is().ready);
  t.on.a.loaded(second); t.on.a.ready(second);
  assert.ok(is().loaded && is().ready);
});

test('3: the TV begins without a phone that is not READY; its seat waits in the round', () => {
  const t = pages(true);
  t.tv('tv'); t.say('tv', 'mode', 'heat');
  for (const [id, who] of [['a', 'alex'], ['b', 'rada']]) { t.open(id!); t.say(id!, 'join', 'ABCD', null); t.say(id!, 'pick', who); }
  t.say('tv', 'navigate', 1);
  t.on.tv.without();
  assert.equal(t.state('a').phase, 'loading', 'nobody is READY yet');
  t.on.a.loaded(); t.on.a.ready();
  assert.equal(t.on.a.without, undefined, 'not a phone');
  t.on.tv.without();
  assert.equal(t.state('a').phase, 'playing');
  assert.deepEqual(t.state('b').players.map((p: any) => [p.character, p.connected]), [['alex', true], ['rada', true]]);
});

test('16: a phone hears which run of the server it is talking to', () => {
  const t = pages();
  t.open('a');
  assert.equal(t.heard.a!.filter(([name]) => name === 'run').length, 1);
});

/** A page's elements, as far as these need them. */
function dom() {
  const made: any[] = [];
  const node = () => { const on: Record<string, any> = {}, it: any = { on, style: { setProperty() {} }, dataset: {}, hidden: false, className: '', textContent: '', clientWidth: 100, get children() { return [node(), node()]; }, get firstElementChild() { return node(); }, get lastElementChild() { return node(); }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, animate() {}, append() {}, prepend() {}, remove() {}, replaceChildren(...what: any[]) { it.has = what; }, contains: () => false, querySelector: () => node(), querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0 }), addEventListener(name: string, f: any) { on[name] = f; }, removeEventListener() {} }; made.push(it); return it; };
  const page: Record<string, any[]> = {};
  const listen = { addEventListener(name: string, f: any) { (page[name] ??= []).push(f); }, removeEventListener() {} };
  Object.assign(globalThis, { document: { hidden: false, createElement: node, createElementNS: node, body: node(), ...listen }, window: listen, ...listen });
  return { node, made, page };
}

test('7: another finger that comes up does not let go of HOLD', async () => {
  const { node, made, page } = dom(), { createChaseBar } = await import('../shared/chasebar.ts'), sent: any[] = [];
  const at = made.length, bar = createChaseBar(node(), new Proxy({}, { get: () => 'X' }) as never, {} as never, { keys: false, send: (what) => { sent.push(what); return true; } }), box = made[at + 1];
  const holds = Object.entries((await import('../shared/chases.ts')).CHASES).flatMap(([id, it]) => Object.entries((it as ChaseScript).parts).filter(([, p]) => p.do === 'hold').map(([part]) => [id, part]))[0]!;
  bar.frame({ id: holds[0], part: holds[1], at: 0, closer: 0 } as never, 5, true);
  const down = (pointerId: number) => box.on.pointerdown({ pointerId, clientX: 10, preventDefault() {}, stopPropagation() {} }), up = (pointerId: number) => page.pointerup!.forEach((f) => f({ pointerId }));
  down(2); up(1);
  assert.deepEqual(sent.map((s) => s.hold), [true]);
  up(2);
  assert.deepEqual(sent.map((s) => s.hold), [true, false]);
});

test('10: a TV page loaded again in the opening scene does not end it for the phones', async (c) => {
  c.mock.timers.enable({ apis: ['setTimeout'] });
  const { node } = dom(), said: string[] = [], app = node();
  const flow = openingFlow(app, { emit: (_: string, step: string) => said.push(step) } as never, () => ({}) as never, () => {});
  flow.intro({ opening: { cast: ['alex'], at: 5000 } } as never);
  c.mock.timers.tick(3000);
  assert.deepEqual(said, []);
  assert.equal(app.has[0].className, 'cinematic', 'dark meanwhile');
  flow.drop();
  c.mock.timers.tick(600_000);
  assert.deepEqual(said, []);
});

const items = [{ url: '/assets/a-1.glb', size: 3 }, { url: '/assets/b-1.mp4', size: 5 }], whole = (url: string) => new Uint8Array(items.find((it) => it.url === url)!.size);
function downloads(net: (url: string, init?: RequestInit) => Promise<Response>, store: Partial<Store> = {}, files = new Map<string, ArrayBuffer>()) {
  const said: Progress[] = [], all: Store = { keys: async () => [...files.keys()], get: async (url) => files.get(url), put: async (url, data) => { files.set(url, data); }, drop: async () => {}, ...store };
  return { files, said, game: createDownload(items, all, net as never, (now) => said.push(now), [5], { stalled: 40, storing: 20 }) };
}
const never = () => new Promise<never>(() => {});

test('12: files that did not come are not called done, and a tap asks for them again', async () => {
  let line = false;
  const { said, game } = downloads(async (url) => { if (!line && url.endsWith('mp4')) throw new Error('no line'); return new Response(whole(url)); });
  await game.start(); await sleep(60);
  assert.equal(said.at(-1)!.over && said.at(-1)!.missing, 1);
  line = true; game.retry(); await sleep(20);
  assert.deepEqual(said.at(-1), { done: 8, total: 8, stuck: false, over: true, missing: 0, loose: false });
});

test('3, 13: a store that never answers holds nobody, and the page says that not all is kept', async () => {
  for (const store of [{ keys: never }, { put: never }]) {
    const { said, game } = downloads(async (url) => new Response(whole(url)), store);
    await Promise.race([game.start(), sleep(200).then(() => assert.fail('start waits for ever'))]);
    await sleep(120);
    assert.ok(said.at(-1)!.over && said.at(-1)!.loose);
  }
});

test('14: a file wanted at once over a dead line comes to an end', async () => {
  const dead = (_: string, init?: RequestInit) => new Promise<never>((_ok, no) => init?.signal?.addEventListener('abort', () => no(init.signal!.reason)));
  const { game } = downloads(dead);
  const end = await Promise.race([game.answer('/assets/a-1.glb').then(() => 'came', () => 'failed'), sleep(1000).then(() => 'hangs')]);
  assert.equal(end, 'failed');
});

test('15: a piece of a film that is not kept is fetched as that piece', async () => {
  const asked: (string | null)[] = [], { game } = downloads(async (url, init) => { asked.push(new Headers(init?.headers).get('range')); return new Response(whole(url).slice(0, 2), { status: 206 }); });
  const answer = await game.answer('/assets/b-1.mp4', { headers: { range: 'bytes=0-1' } });
  assert.deepEqual(asked, ['bytes=0-1']);
  assert.equal(answer.status, 206);
});

test('4: a phone that stores nothing keeps its seat for as long as the page is open, and says so', async () => {
  const { createSeat } = await import('../client/seat.ts');
  const closed = createSeat(() => { throw new Error('SecurityError'); });
  assert.equal(closed.room(), '');
  assert.equal(closed.keep('ABCD', 'mine'), false);
  assert.deepEqual([closed.room(), closed.token('ABCD')], ['ABCD', 'mine']);
  // Full after the first word: never a room without its token.
  const kept: Record<string, any> = Object.create({ getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { if (Object.keys(kept).length) throw new Error('full'); kept[k] = v; }, removeItem: (k: string) => { delete kept[k]; } });
  assert.equal(createSeat(() => kept as never).keep('ABCD', 'mine'), false);
  assert.ok(!('room' in kept));
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
  const { settings, force, forced } = await import('../client/device.ts');
  assert.ok(settings.sensitivity > 0);
  force('phone');
  assert.equal(forced(), 'phone');
});

test('17, 18: without a sound device the page goes on; a sound that did not come is asked for again later', async (c) => {
  dom();
  let made = 0, asked = 0;
  const param = () => ({ value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
  class Node { gain = param(); connect(to: unknown) { return to; } }
  class Silent { state = 'suspended'; currentTime = 0; destination = {}; constructor() { made++; } createGain() { return new Node(); } resume() { return Promise.reject(new Error('never')); } decodeAudioData = async () => ({ duration: 1 }); }
  Object.assign(globalThis, { AudioContext: class { constructor() { throw new Error('no device'); } }, OfflineAudioContext: Silent, GainNode: Node, fetch: async () => { asked++; return new Response('', { status: 503 }); } });
  const { audio, preload, sounding, AGAIN_MS } = await import('../shared/sound.ts');
  assert.doesNotThrow(audio);
  assert.equal(sounding(), false);
  assert.equal(made, 1);
  c.mock.timers.enable({ apis: ['setTimeout'] });
  const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); await new Promise((next) => setImmediate(next)); };
  preload('bloodHit'); await settle();
  const once = asked;
  preload('bloodHit'); await settle();
  assert.equal(asked, once, 'not by every sound of the next moment');
  c.mock.timers.tick(AGAIN_MS); preload('bloodHit'); await settle();
  assert.equal(asked, 2 * once);
});
