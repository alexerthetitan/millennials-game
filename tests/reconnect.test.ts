import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import { Room } from '../server/room.ts';
import { HZ, RESERVE_MS } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';

const code = 'ABCD';

function setup() {
  let clock = 1_000_000;
  const room = new Room(code, () => clock);
  const tokens: Record<string, string> = {};
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) {
    const joined = room.join(socket, code);
    assert.ok(joined.ok);
    tokens[socket] = joined.token;
    assert.equal(room.pick(socket, character).ok, true);
  }
  return {
    room, tokens,
    wait(ms: number) { clock += ms; return room.sweep(); },
    seat: (character: string) => room.snapshot().players.find((p) => p.character === character),
  };
}

test('lobby: a dropped player who returns within 60 s keeps the character', () => {
  const { room, tokens, wait, seat } = setup();
  room.disconnect('one');
  assert.equal(seat('alex')?.reconnect, 60);
  wait(50_000);
  assert.equal(seat('alex')?.reconnect, 10);
  assert.equal(room.join('three', code).ok, true);
  assert.equal(room.pick('three', 'alex').ok, false, 'reserved character cannot be taken');
  const back = room.join('one-again', code, tokens.one);
  assert.ok(back.ok);
  assert.equal(back.character, 'alex');
  assert.equal(seat('alex')?.connected, true);
  assert.equal(seat('alex')?.reconnect, undefined);
  wait(RESERVE_MS * 2);
  assert.equal(seat('alex')?.connected, true, 'a returned player is never timed out');
});

test('lobby: after 60 s the character is free for another phone and the old token is new', () => {
  const { room, tokens, wait, seat } = setup();
  room.disconnect('one');
  assert.equal(wait(RESERVE_MS - 1), true);
  assert.ok(seat('alex'), 'still reserved 1 ms before the limit');
  assert.equal(wait(1), true);
  assert.equal(seat('alex'), undefined);
  assert.equal(room.join('three', code).ok, true);
  assert.equal(room.pick('three', 'alex').ok, true);
  const late = room.join('one-late', code, tokens.one);
  assert.ok(late.ok);
  assert.equal(late.character, null, 'an expired token joins as a new player');
});

test('level select uses the same 60 s and a player without a character leaves at once', () => {
  const { room, wait, seat } = setup();
  assert.equal(room.join('watcher', code).ok, true);
  assert.equal(room.navigate('select').ok, true);
  room.disconnect('two');
  room.disconnect('watcher');
  assert.equal(room.snapshot().players.length, 2);
  wait(RESERVE_MS);
  assert.equal(seat('rada'), undefined);
  assert.equal(room.navigate('lobby').ok, true);
  assert.equal(room.join('late', code).ok, true);
  assert.equal(room.pick('late', 'rada').ok, true);
});

test('in game: no timer; a player who returns after 60 s gets character and pose back', () => {
  const { room, tokens, wait, seat } = setup();
  assert.equal(room.start().ok, true);
  for (let i = 0; i < HZ; i++) {
    room.input('one', { x: 1, z: 0, yaw: .5, seq: i });
    room.tick();
  }
  const before = seat('alex')!;
  room.disconnect('one');
  for (let i = 0; i < 65 * HZ; i++) room.tick();
  assert.equal(wait(65_000), false, 'nothing expires during a round');
  assert.equal(seat('alex')?.reconnect, undefined);
  assert.equal(seat('alex')?.connected, false);
  const back = room.join('one-again', code, tokens.one);
  assert.ok(back.ok);
  assert.equal(back.character, 'alex');
  const after = seat('alex')!;
  assert.deepEqual([after.x, after.z, after.yaw], [before.x, before.z, before.yaw]);
});

test('results keep absent players; going back to the lobby starts their 60 s then', () => {
  const { room, tokens, wait, seat } = setup();
  assert.equal(room.start().ok, true);
  room.disconnect('two');
  (room as unknown as { round: { fail(): void } }).round.fail(); room.tick();
  assert.equal(room.snapshot().phase, 'lost');
  wait(120_000);
  assert.equal(seat('rada')?.reconnect, undefined, 'no timer on the result screen');
  assert.equal(room.navigate('lobby').ok, true);
  assert.equal(seat('rada')?.reconnect, 60);
  wait(RESERVE_MS - 1000);
  assert.equal(seat('rada')?.reconnect, 1);
  const back = room.join('two-again', code, tokens.two);
  assert.ok(back.ok);
  assert.equal(back.character, 'rada');
});

test('a reserved player is kept through the start of a round and has no timer there', () => {
  const { room, tokens, wait, seat } = setup();
  assert.equal(room.navigate('select').ok, true);
  room.disconnect('two');
  wait(5000);
  assert.equal(room.navigate(1).ok, true);
  wait(RESERVE_MS * 4);
  assert.equal(seat('rada')?.reconnect, undefined);
  assert.equal(room.join('two-again', code, tokens.two).ok, true);
  assert.equal(seat('rada')?.connected, true);
});

test('the server publishes the TV countdown once a second and the freed seat', () => {
  let clock = 0;
  const room = new Room(code, () => clock);
  const sent: Snapshot[] = [];
  let connect: Parameters<Hub['on']>[1] = () => {};
  const hub: Hub = { on: (_event, handle) => { connect = handle; }, to: () => ({ emit: (_name: string, state: Snapshot) => { sent.push(state); } }) as never };
  const tick = bind(hub, room, 'url', 'qr');
  const handlers: Record<string, (...args: never[]) => void> = {};
  connect({ id: 'p', handshake: { headers: { origin: 'http://x:5174' } }, join() {}, emit() {},
    on: (name: string, handler: (...args: never[]) => void) => { handlers[name] = handler; } } as never);
  (handlers.join as (c: string, t: null, r: () => void) => void)(code, null, () => {});
  (handlers.pick as (c: string, r: () => void) => void)('klax', () => {});
  (handlers.disconnect as () => void)();
  sent.length = 0;
  for (let ms = 0; ms <= RESERVE_MS; ms += 1000 / HZ) { clock = ms; tick(); }
  const countdown = sent.map((s) => s.players[0]?.reconnect);
  assert.deepEqual(countdown, [...Array.from({ length: 60 }, (_, i) => 60 - i), undefined]);
  assert.equal(sent.at(-1)!.players.length, 0);
});
