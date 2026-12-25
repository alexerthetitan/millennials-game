import assert from 'node:assert/strict';
import test from 'node:test';
import { celebrate } from '../host/celebration.ts';
import { VICTORY_SECONDS } from '../host/victory.ts';
import { HOLD_MS } from '../host/skip.ts';
import { page as screen } from './screen.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ROUND } from '../shared/constants.ts';
import type { Connection } from '../shared/connection.ts';
import type { Snapshot } from '../shared/protocol.ts';

// A canvas context that accepts every drawing call, so the real drawVictory runs without a browser.
function pen(canvas: object): unknown {
  const anything: unknown = new Proxy(() => anything, { get: (_t, key) => key === 'canvas' ? canvas : anything });
  return new Proxy({}, { get: (_t, key) => key === 'canvas' ? canvas : anything, set: () => true });
}

function stage() {
  const frames = new Map<number, (now: number) => void>();
  let next = 1;
  function element(tag: string) {
    const node = {
      tag, className: '', dataset: {}, width: 0, height: 0, children: [] as unknown[],
      setAttribute() {}, append(...items: unknown[]) { node.children.push(...items); },
      replaceChildren(...items: unknown[]) { node.children = items; },
      addEventListener() {}, removeEventListener() {},
      getContext: () => pen(node),
    };
    return node;
  }
  screen.open((tag: string) => tag === 'p' ? screen.element() : element(tag));
  Object.assign(globalThis, {
    innerWidth: 1920, innerHeight: 1080, location: { search: '' },
    requestAnimationFrame(callback: (now: number) => void) { frames.set(next, callback); return next++; },
    cancelAnimationFrame(id: number) { frames.delete(id); },
  });
  const root = { replaceChildren() {} } as unknown as HTMLElement;
  return {
    root,
    advance(now: number) {
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback(now);
    },
    listeners: () => screen.listening(),
  };
}

const state: Snapshot = {
  phase: 'won', cleared: true, temperature: 23, heating: true, act: 3, holdTicks: 0, tick: 0,
  players: [], closed: [], dark: [], windows: [], clothes: [], water: [], participants: ['alex', 'rada'],
};
const socket = { emit() {}, on() {}, off() {} } as unknown as Connection;

test('the cutscene ends by itself after its length and can be cancelled without ending', () => {
  const page = stage();
  let ended = 0;
  const start = performance.now();
  celebrate(page.root, state, socket, () => ended++);
  page.advance(start + (VICTORY_SECONDS - .1) * 1000);
  assert.equal(ended, 0);
  page.advance(start + (VICTORY_SECONDS + .1) * 1000);
  assert.equal(ended, 1);
  assert.equal(page.listeners(), 0);

  const again = stage();
  const cancel = celebrate(again.root, state, socket, () => ended++);
  cancel();
  screen.fire('keydown');
  again.advance(performance.now() + 60_000);
  assert.equal(ended, 1, 'a cancelled cutscene never opens the result menu');
  assert.equal(again.listeners(), 0);
});

test('M-123: once seen, a key held for three seconds skips the win cutscene exactly once', (t) => {
  screen.kept.set('millennials.seen', '["win"]');
  const page = stage();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let ended = 0;
  celebrate(page.root, state, socket, () => ended++);
  screen.fire('keydown');
  t.mock.timers.tick(HOLD_MS - 1);
  assert.equal(ended, 0);
  t.mock.timers.tick(1);
  assert.equal(ended, 1);
  screen.fire('keyup');
  assert.equal(page.listeners(), 0);
});

test('replay after a win starts a fresh round and the next win lists who played it', () => {
  const room = new Room('ABCD');
  for (const [socketId, character] of [['one', 'alex'], ['two', 'rada']] as const) {
    room.join(socketId, 'ABCD');
    room.pick(socketId, character);
  }
  const win = () => {
    // Hold-to-heat: the last finale tick is held by a scripted holder, then the Room picks up the result.
    const round = (room as unknown as { round: ThermalRound }).round;
    Object.assign(round, { temperature: ROUND.target, holdTicks: ROUND.holdTicks - 1 });
    round.tick({ radiators: 1, windows: 0, away: false });
    room.tick();
  };
  assert.equal(room.start().ok, true);
  win();
  assert.equal(room.snapshot().phase, 'won');
  assert.deepEqual(room.snapshot().participants, ['alex', 'rada']);
  room.disconnect('two');
  assert.equal(room.navigate('replay').ok, true);
  assert.equal(room.snapshot().phase, 'playing');
  assert.equal(room.snapshot().temperature, ROUND.start);
  win();
  assert.equal(room.snapshot().phase, 'won');
  assert.deepEqual(room.snapshot().participants, ['alex'], 'only players present at the replay celebrate');
});
