// M-009 step 0: the switch "no full-screen static" belongs to the room and reaches every screen with the flip.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Room } from '../server/room.ts';
import { bind, type Hub } from '../server/bind.ts';
import { fadeLevel } from '../shared/static.ts';
import { progress } from '../host/progress.ts';
import { flickerLevel, STEADY_DIM } from '../shared/level/look.ts';
import { ACTS } from '../shared/constants.ts';

test('the TV sets it, phones cannot, it outlives a round, and the flip carries it', () => {
  const room = new Room('CALM');
  const sent: unknown[][] = [];
  let connect: (peer: never) => void = () => {};
  const hub = { on: (_: string, handle: typeof connect) => { connect = handle; }, to: () => ({ emit: (...args: unknown[]) => { sent.push(args); } }) };
  const tick = bind(hub as unknown as Hub, room, 'url', 'qr');
  const peer = (id: string, port: number) => {
    const on: Record<string, (...args: never[]) => void> = {};
    connect({ id, handshake: { headers: { origin: 'http://tv:' + port } }, on: (name: string, f: never) => { on[name] = f; }, emit() {}, join() {} } as never);
    return on;
  };
  const tv = peer('tv', 5173), phone = peer('p', 5174);
  assert.equal(phone.calm, undefined);
  assert.equal(room.snapshot().calm, undefined, 'off by default');
  tv.calm(true as never);
  assert.equal(room.snapshot().calm, true);
  room.join('p', 'CALM'); room.pick('p', 'alex');
  for (let i = 0; i < 2; i++) {
    assert.equal(room.start().ok, true);
    (room as unknown as { round: { temperature: number } }).round.temperature = ACTS.horror;
    sent.length = 0;
    tick();
    assert.deepEqual(sent.filter(([name]) => name === 'sting').map((s) => s[2]), [true]);
    (room as unknown as { phase: string }).phase = 'lost';
  }
  tv.calm('yes' as never);
  assert.equal(room.calm, false);
});

test('the calm flip only goes to black once and back, and the computer remembers the switch', () => {
  assert.equal(fadeLevel(0), 0);
  assert.equal(fadeLevel(1), 0);
  const levels = Array.from({ length: 101 }, (_, i) => fadeLevel(i / 100));
  assert.equal(Math.max(...levels), 1);
  const turns = levels.slice(2).filter((v, i) => (v - levels[i + 1]) * (levels[i + 1] - levels[i]) < 0).length;
  assert.equal(turns, 0, 'no flashing: up, flat, down');
  const kept = new Map<string, string>();
  const storage = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } });
  assert.equal(progress(storage).calm(), false);
  progress(storage).setCalm(true);
  assert.equal(progress(storage).calm(), true);
});

test('nobody can switch the scares off: no switch on the TV, no message to the server', () => {
  for (const file of ['../host/main.ts', '../host/progress.ts', '../server/bind.ts', '../shared/protocol.ts'])
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), 'utf8'), /#scares|setScares|'scares'|scares: \(on/);
  assert.equal(new Room('TEST', () => 0).snapshot().noScares, undefined);
});

test('M-036: with the switch on the lights are dim and never change; off, they flicker as before', () => {
  const at = Array.from({ length: 8 * 60 }, (_, i) => i * 1000 / 60);
  for (const level of Object.values(STEADY_DIM)) assert.deepEqual([...new Set(at.map((ms) => flickerLevel(ms, level)))], [level]);
  assert.ok(STEADY_DIM.room <= .25, 'plainly darker: it still says "hide"');
  assert.deepEqual([...new Set(at.map((ms) => flickerLevel(ms)))].sort(), [.15, .4, 1]);
});
