import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { bind, TV_BACK, type Hub } from '../server/bind.ts';
import { errorLog } from '../server/errors.ts';
import { TakeDeck } from '../server/lecture.ts';
import { Room } from '../server/room.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { sebiTakes } from '../shared/data/sebi-questions.ts';
import { timeline } from '../shared/interpolation.ts';
import { lateness } from '../shared/late.ts';
import { freeze, roundTime, roundTimeout } from '../shared/pause.ts';
import type { Snapshot } from '../shared/protocol.ts';

const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── Step 1: the lecture's answers ────────────────────────────────────────────────────────────────────────────────
/** The statements Sebi disagrees with. */
const AGAINST = ['therapy', 'burnout', 'waiters', 'spanking', 'hustle', 'billionaires', 'four-day', 'housing', 'poverty', 'young'];

test('no answer gives itself away with "De acord" or "Nu." first, and Sebi disagrees with half of the takes', () => {
  // "Nu mai cred în…" is a sentence of the card's own, not the label "Nu.".
  for (const take of sebiTakes) for (const answer of [take.answerSebi, take.answerOther]) assert.doesNotMatch(answer, /^(De acord|Nu[.,!])/, take.id);
  assert.equal(sebiTakes.filter((take) => AGAINST.includes(take.id)).length, 10);
  assert.equal(sebiTakes.length, 20);
});

test('a rematch draws the last round’s takes last', () => {
  for (let seed = 1; seed < 30; seed++) {
    const first = new TakeDeck(seeded(seed));
    const played = [...first.draw(3), ...first.draw(3)];
    const next = new TakeDeck(seeded(seed + 100), undefined, first.used);
    const order = [...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(3), ...next.draw(2)];
    assert.equal(new Set(order).size, 20);
    assert.deepEqual(new Set(order.slice(14)), new Set(played));
  }
});

// ── Step 2: phones that lock ─────────────────────────────────────────────────────────────────────────────────────
function lobby(...names: Character[]) {
  let now = 0;
  const room = new Room('EVEN', () => now, { flow: true });
  room.chooseMode('heat');
  const tokens: Record<string, string> = {};
  for (const name of names) {
    const joined = room.join(name, 'EVEN');
    assert.ok(joined.ok);
    tokens[name] = joined.token;
    assert.equal(room.pick(name, name).ok, true);
  }
  return { room, tokens, wait(ms: number) { for (const end = now + ms; now < end;) { now += 1000; if (room.playing) for (let i = 0; i < HZ; i++) room.tick(); else room.sweep(); } },
    seat: (name: string) => room.snapshot().players.find((p) => p.character === name) };
}

test('a phone away for 50 s on the loading screen: the round starts after 45, and it comes back into it as who it was', () => {
  const { room, tokens, wait, seat } = lobby('alex', 'rada');
  room.navigate(1);
  room.disconnect('rada');
  room.ready('alex');
  wait(44_000);
  assert.equal(room.snapshot().phase, 'loading');
  wait(1000);
  assert.equal(room.snapshot().phase, 'playing', 'no longer than 45 s');
  assert.equal(seat('rada')?.connected, false);
  const rules = room as unknown as { solo: boolean };
  assert.ok(rules.solo, 'one player for now');
  wait(5000);
  assert.deepEqual(room.join('rada-2', 'EVEN', tokens.rada), { ok: true, token: tokens.rada, character: 'rada' });
  assert.ok(!rules.solo, 'two again: no solo rules');
  const before = seat('rada')!;
  for (let i = 0; i < 10; i++) { room.input('rada-2', { x: 0, z: 1, yaw: 0, seq: i }); room.tick(); }
  const after = seat('rada')!;
  assert.ok(after.connected && Math.hypot(after.x - before.x, after.z - before.z) > .1, 'and walks');
});

test('the same after "Joacă din nou"', () => {
  const { room, tokens, wait, seat } = lobby('alex', 'rada');
  room.navigate(1);
  room.ready('alex'); room.ready('rada');
  (room as unknown as { phase: string }).phase = 'lost';
  room.disconnect('rada');
  wait(100_000);
  assert.equal(room.navigate('replay').ok, true);
  room.ready('alex');
  wait(44_000);
  assert.equal(room.snapshot().phase, 'loading');
  wait(1000);
  assert.equal(room.snapshot().phase, 'playing');
  assert.equal(room.join('rada-2', 'EVEN', tokens.rada).ok, true);
  assert.equal(seat('rada')?.connected, true);
});

test('a phone given up after a ping it never answered has used that time already; leaving on purpose frees the seat at once', () => {
  const { room, tokens, wait, seat } = lobby('alex', 'rada', 'klax');
  room.navigate(1);
  room.ready('alex');
  room.quit('klax');
  assert.equal(seat('klax'), undefined);
  assert.equal(room.join('klax-2', 'EVEN', tokens.klax).ok, false, 'no seat left to come back to');
  room.disconnect('rada', 20_000);
  wait(24_000);
  assert.equal(room.snapshot().phase, 'loading');
  wait(1000);
  assert.equal(room.snapshot().phase, 'playing');
});

// ── Step 3: pause ────────────────────────────────────────────────────────────────────────────────────────────────
type Handler = (...args: unknown[]) => unknown;
/** The server's shell with fake pages: `page(id, host)` connects one and returns its messages. */
function served(room: Room, failed?: (error: unknown, where: string) => void) {
  let connect: Parameters<Hub['on']>[1] = () => {};
  const states: Snapshot[] = [];
  const hub: Hub = { on: (_event, handle) => { connect = handle; }, to: () => ({ emit: (name: string, state: Snapshot) => { if (name === 'state') states.push(state); } }) as never };
  const tick = bind(hub, room, 'url', 'qr', { failed });
  return { tick, states, page(id: string, port = 5174) {
    const handlers: Record<string, Handler[]> = {};
    connect({ id, handshake: { headers: { origin: 'http://x:' + port } }, join() {}, emit() {},
      on: (name: string, handler: Handler) => { (handlers[name] ??= []).push(handler); } } as never);
    return (name: string, ...args: unknown[]) => { for (const handler of handlers[name] ?? []) handler(...args); };
  } };
}
function playing() {
  const room = new Room('EVEN');
  const stage = served(room), tv = stage.page('tv', 5173), alex = stage.page('a');
  alex('join', 'EVEN', null, () => {});
  alex('pick', 'alex', () => {});
  tv('navigate', 1, () => {});
  assert.equal(room.playing, true);
  for (let i = 0; i < 5 * HZ; i++) stage.tick();
  return { room, ...stage, tv, alex };
}

test('paused for 30 s: the same tick, temperature and Sebi; nothing a phone sends counts; then it goes on', () => {
  const { room, tick, states, tv, alex } = playing();
  tv('pause', true);
  assert.equal(states.at(-1)!.paused, 'menu');
  const before = JSON.stringify(room.snapshot()), sent = states.length;
  for (let i = 0; i < 30 * HZ; i++) {
    tick();
    alex('input', { x: 0, z: 1, yaw: 0, seq: i });
    alex('interact', { kind: 'light', yaw: 0 });
    alex('answer', 0); alex('vote', 'alex'); alex('advise', 0); alex('unlock', '123'); alex('ghost', { kind: 'ping' });
  }
  assert.equal(JSON.stringify(room.snapshot()), before);
  assert.equal(states.length, sent, 'and nothing is sent');
  tv('pause', false);
  assert.equal(states.at(-1)!.paused, undefined);
  const at = room.snapshot().tick;
  tick();
  assert.equal(room.snapshot().tick, at + 1);
});

test('a TV that goes away and does not come back ends its pause (M-190: after a minute); "Termină runda" opens the level screen, and the next round is not paused', () => {
  const { room, tick, states, page, tv } = playing();
  tv('pause', true);
  tv('disconnect');
  for (let i = 0; i < TV_BACK - 1; i++) tick();
  assert.equal(states.at(-1)!.paused, 'menu');
  tick();
  assert.equal(states.at(-1)!.paused, undefined);
  const at = room.snapshot().tick;
  tick();
  assert.equal(room.snapshot().tick, at + 1);
  const next = page('tv-2', 5173);
  next('pause', true);
  next('navigate', 'select', () => {});
  assert.deepEqual([states.at(-1)!.phase, states.at(-1)!.paused], ['select', undefined]);
  next('pause', true);
  next('navigate', 1, () => {});
  assert.deepEqual([states.at(-1)!.phase, states.at(-1)!.paused], ['playing', undefined], 'only a round can be paused');
  next('edit', true);
  assert.equal(states.at(-1)!.paused, true, 'the furniture editor is told apart');
});

test('the round’s clock stands still in a pause: nothing is late after it, the pictures go on, planned things keep their time', (t) => {
  // A clock of its own: on a busy machine a real wait takes longer than it says.
  let now = performance.now();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(performance, 'now', () => now);
  const wait = (ms: number) => { now += ms; t.mock.timers.tick(ms); };
  const lag = lateness();
  const state = (tick: number) => ({ tick, players: [] }) as unknown as Snapshot;
  const start = performance.now(), clock = timeline(state(100), start);
  lag(100);
  let ran = 0;
  roundTimeout(() => { ran++; }, 30);
  freeze(true, start);
  assert.equal(roundTime(start + 30_000), roundTime(start));
  wait(60);
  assert.equal(ran, 0, 'the timer waits');
  freeze(false, start + 60);
  assert.ok(lag(101) < 60, 'nothing is late');
  clock.push(state(101), start + 60 + 50);
  assert.equal(clock.sample(start + 60 + 100).tick, 100, 'no jump: still the usual 100 ms behind');
  wait(60);
  assert.equal(ran, 1);
});

// ── Step 4: one error ────────────────────────────────────────────────────────────────────────────────────────────
test('a tick that throws does not stop the next one, a broken message does not stop the room, and tests still see both', () => {
  const room = new Room('EVEN'), errors: string[] = [];
  const { tick, states, page } = served(room, (error, where) => errors.push(where + ': ' + (error as Error).message));
  const tv = page('tv', 5173), alex = page('a');
  alex('join', 'EVEN', null, () => {});
  alex('pick', 'alex', () => {});
  tv('navigate', 1, () => {});
  tick();
  const honest = room.tick.bind(room), at = room.snapshot().tick;
  room.tick = () => { room.tick = honest; throw new Error('once'); };
  const sent = states.length;
  tick();
  tick();
  assert.deepEqual(errors, ['tick: once']);
  assert.equal(room.snapshot().tick, at + 1);
  assert.equal(states.length, sent + 2, 'the screens get their picture in both');
  const pick = room.pick;
  room.pick = () => { throw new Error('broken'); };
  const replies: unknown[] = [];
  alex('pick', 'rada', (reply: unknown) => replies.push(reply));
  assert.deepEqual(replies, [{ ok: false, error: 'invalid' }], 'the phone is not left waiting');
  room.pick = pick;
  // Rubbish in every message.
  for (const rubbish of [undefined, null, 7, 'x', {}, [], { kind: {} , yaw: 0, id: {} }, { x: {}, z: null, yaw: NaN }]) {
    for (const name of ['input', 'interact', 'answer', 'unlock', 'ghost', 'vote', 'advise', 'device', 'fold', 'ready', 'loaded', 'join', 'pick', 'adita', 'probe']) alex(name, rubbish, rubbish);
    for (const name of ['navigate', 'mode', 'pause', 'edit', 'calm', 'scared']) if (name !== 'navigate' || rubbish !== 'x') tv(name, rubbish, rubbish);
    tick();
  }
  assert.ok(room.playing && room.snapshot().tick > at + 5);
  // Without the server's shell nothing is caught.
  const loud = new Room('EVEN'), bare = served(loud);
  loud.sweep = () => { throw new Error('loud'); };
  assert.throws(() => bare.tick(), /loud/);
});

test('the same error is written once per 10 s, with its stack', () => {
  let now = 0;
  const dir = mkdtempSync(join(tmpdir(), 'm046-')), lines: string[] = [];
  const log = errorLog(join(dir, 'logs', 'errors.log'), { now: () => now, print: (text) => lines.push(text) });
  const fail = (text: string) => new Error(text);
  for (; now < 10_000; now += 50) log(fail('again ' + now), 'tick');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /tick: Error: again 0\n\s+at /);
  log(new TypeError('other'), 'tick');
  assert.equal(lines.length, 2, 'another error is not held back');
  log(fail('again'), 'tick');
  assert.match(lines[2], /199 more/);
  assert.equal(readFileSync(join(dir, 'logs', 'errors.log'), 'utf8'), lines.join('\n') + '\n');
  rmSync(dir, { recursive: true });
});
