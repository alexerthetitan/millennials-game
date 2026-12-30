import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, FLOOD, MOST_PAGES, TV_BACK, WRONG_CODES, type Hub } from '../server/bind.ts';
import { REMOTE } from '../server/gateway.ts';
import { Room } from '../server/room.ts';
import { HZ } from '../shared/constants.ts';

/** The server's side of the pages; `own`: the laptop the game runs on. Time is its ticks. */
function served() {
  let enter: (peer: any) => void = () => {}, n = 0;
  const all: any[] = [];
  const hub = { on: (_: string, f: any) => { enter = f; }, to: () => ({ emit: (...what: any[]) => { for (const p of all) if (!p.gone) p.heard.push(what); } }) } as unknown as Hub;
  const room = new Room('ABCD') as any;
  const tick = bind(hub, room, 'http://x:5174/', 'qr', { own: () => ['192.168.1.5'] });
  const open = (address: string, { tv = false, remote = false } = {}) => {
    const on = new Map<string, ((...args: any[]) => void)[]>(), heard: any[][] = [];
    const page: any = { heard, gone: false, id: 'p' + ++n,
      say(name: string, ...args: any[]) { let reply: any; for (const f of on.get(name) ?? []) f(...args, (r: any) => { reply = r; }); return reply; },
      send(name: string, ...args: any[]) { for (const f of on.get(name) ?? []) f(...args); },
      shut() { page.gone = true; for (const f of on.get('disconnect') ?? []) f('transport close'); },
      last: (name: string) => heard.findLast(([what]) => what === name)?.[1], names: () => heard.map(([what]) => what) };
    all.push(page);
    enter({ id: page.id, handshake: { address: remote ? '127.0.0.1' : address, headers: { origin: `http://192.168.1.5:${tv ? 5173 : 5174}`, 'user-agent': 'U', ...(remote ? { [REMOTE]: address } : {}) } },
      on: (name: string, f: any) => { on.set(name, [...on.get(name) ?? [], f]); }, emit: (...what: any[]) => { heard.push(what); }, join() {}, disconnect: () => page.shut() });
    return page;
  };
  return { room, tick, open, wait: (ms: number) => { for (let i = 0; i < Math.ceil(ms / 1000 * HZ); i++) tick(); } };
}
const start = (t: ReturnType<typeof served>, address = '10.0.0.7') => {
  const phone = t.open(address), { token } = phone.say('join', 'ABCD', null);
  phone.say('pick', 'alex');
  assert.equal(t.room.start().ok, true);
  return { phone, token, me: t.room.sessions.get(token) };
};

test('M-205: a flood is left out, a phone that sends as the game does loses nothing', () => {
  const t = served(), { phone, me } = start(t);
  let seq = 0;
  const input = (x = 0) => phone.send('input', { x, z: 0, yaw: 0, seq: ++seq });
  // A minute of play with 15 presses a second on top.
  for (let i = 0; i < 60 * HZ; i++) { t.wait(1000 / HZ); input(); if (i % 4) phone.send('tap', i); assert.equal(me.input.seq, seq); }
  // 15 s of Wi-Fi gap, all of it at once.
  for (let i = 0; i < 15 * HZ; i++) input();
  assert.equal(me.input.seq, seq);
  for (let i = 0; i < 5000; i++) input();
  assert.ok(me.input.seq < seq - 4000);
  // Their way back in, and everybody else, go on as ever; and so do they, a moment later.
  assert.equal(phone.say('join', 'ABCD', null).ok, true);
  assert.equal(t.open('10.0.0.8').say('join', 'WXYZ', null).error, 'wrongCode');
  t.wait(100); input(1);
  assert.equal(me.input.x, 1);
});

test('M-205: a refused pick, or a page that never joined, is told to nobody; asking is limited too', () => {
  const t = served(), tv = t.open('192.168.1.5', { tv: true }), stranger = t.open('10.0.0.9'), before = tv.heard.length;
  for (let i = 0; i < 20; i++) stranger.say('pick', 'alex');
  stranger.send('quit');
  stranger.shut();
  assert.equal(tv.heard.length, before);
  const other = t.open('10.0.0.9');
  for (let i = 0; i < FLOOD.asked.burst; i++) other.say('pick', 'alex');
  assert.deepEqual(other.say('join', 'ABCD', null), { ok: false, error: 'invalid' });
  t.wait(1000);
  assert.equal(other.say('join', 'ABCD', null).ok, true);
});

test('M-205: four friends behind one address, reloading; one address cannot open pages without end', () => {
  const t = served(), home = { remote: true }, tokens: string[] = [];
  for (const who of ['alex', 'rada', 'marica', 'klax']) { const p = t.open('5.5.5.5', home); tokens.push(p.say('join', 'ABCD', null).token); assert.equal(p.say('pick', who).ok, true); }
  // Each reloads three times before the old connections time out.
  for (let i = 0; i < 3; i++) for (const token of tokens) assert.equal(t.open('5.5.5.5', home).say('join', 'ABCD', token).ok, true);
  const more = Array.from({ length: MOST_PAGES }, () => t.open('5.5.5.5', home));
  assert.equal(more.filter((p) => !p.gone).length, MOST_PAGES - 16);
  assert.equal(t.open('6.6.6.6', home).say('join', 'WXYZ', null).error, 'wrongCode');
  more[0].shut();
  assert.equal(t.open('5.5.5.5', home).gone, false);
});

test('M-205: guessing: the right code does not help after too many, a seat does', () => {
  const t = served(), phone = t.open('10.0.0.7'), { token } = phone.say('join', 'ABCD', null);
  phone.say('pick', 'alex');
  const thief = t.open('10.0.0.7');
  for (let i = 0; i < WRONG_CODES; i++) { assert.equal(thief.say('join', 'WXYZ', null).error, 'wrongCode'); t.wait(1000); }
  assert.equal(thief.say('join', 'ABCD', null).ok, false);
  assert.equal(t.open('10.0.0.7').say('join', 'ABCD', token).character, 'alex');
  assert.equal(t.open('10.0.0.8').say('join', 'ABCD', null).ok, true);
});

test('M-205: the TV on this laptop always is one; another machine only with ALLOW while a TV is open', () => {
  const t = served(), tv = t.open('192.168.1.5', { tv: true });
  assert.ok(tv.names().includes('welcome'));
  assert.ok(t.open('::ffff:127.0.0.1', { tv: true }).names().includes('welcome'));
  const phone = t.open('10.0.0.7', { tv: true });
  assert.deepEqual(phone.names().filter((n: string) => n !== 'layout'), ['claim']);
  assert.equal(phone.last('claim'), 'wait');
  assert.equal(tv.last('asks'), '10.0.0.7');
  // It has no command at all, no code either.
  assert.equal(phone.say('navigate', 1), undefined);
  assert.equal(phone.say('join', 'ABCD', null), undefined);
  phone.send('admit', '10.0.0.7', true); phone.send('pause', true);
  assert.equal(phone.last('claim'), 'wait');
  tv.send('admit', '10.0.0.7', false);
  assert.equal(phone.last('claim'), 'no');
  assert.equal(tv.last('asks'), null);
  // Refused: asks nobody again.
  assert.equal(t.open('10.0.0.7', { tv: true }).last('claim'), 'no');
  assert.equal(tv.last('asks'), null);
  const second = t.open('192.168.1.8', { tv: true });
  tv.send('admit', '192.168.1.8', true);
  assert.equal(second.last('claim'), 'yes');
  assert.ok(t.open('192.168.1.8', { tv: true }).names().includes('welcome'), 'loaded again');
});

test('M-205: the TV on another laptop, as ever: open it, reload it; nobody slips in meanwhile', () => {
  const t = served();
  let tv = t.open('192.168.1.8', { tv: true });
  assert.ok(tv.names().includes('welcome'));
  tv.shut(); t.tick();
  const phone = t.open('10.0.0.7', { tv: true });
  assert.equal(phone.last('claim'), 'wait');
  tv = t.open('192.168.1.8', { tv: true });
  assert.ok(tv.names().includes('welcome'));
  assert.equal(tv.last('asks'), '10.0.0.7');
  assert.ok(t.open('192.168.1.5', { tv: true }).names().includes('welcome'), 'the laptop with the game');
});

test('M-205: the TV was closed for good: another laptop gets in by itself after a minute', () => {
  const t = served();
  t.open('192.168.1.5', { tv: true }).shut();
  const next = t.open('192.168.1.8', { tv: true });
  for (let i = 0; i < TV_BACK - 1; i++) t.tick();
  assert.equal(next.last('claim'), 'wait');
  t.tick();
  assert.equal(next.last('claim'), 'yes');
});

test('M-205: only a slot of the bag is a slot', () => {
  for (const slot of ['length', 'splice', '__proto__', '0', 1.5, -1, 99, {}, [0]]) {
    const t = served(), { phone, me } = start(t);
    me.items = ['ceai', 'zara'];
    const things = JSON.stringify(t.room.items.things);
    phone.send('interact', { kind: 'discard', yaw: 0, slot });
    assert.deepEqual(me.items, ['ceai', 'zara'], String(slot));
    assert.equal(JSON.stringify(t.room.items.things), things);
  }
  const t = served(), { phone, me } = start(t);
  me.items = ['ceai', 'zara'];
  phone.send('interact', { kind: 'discard', yaw: 0, id: 'zara', slot: 1 });
  assert.deepEqual(me.items, ['ceai']);
});
