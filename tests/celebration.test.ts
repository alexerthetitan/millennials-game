import assert from 'node:assert/strict';
import test from 'node:test';
import { celebrate } from '../host/celebration.ts';
import { VICTORY_SECONDS } from '../host/victory.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ROUND } from '../shared/constants.ts';
import type { Connection } from '../shared/connection.ts';
import type { Snapshot } from '../shared/protocol.ts';

type Handler = (event: { key?: string; repeat?: boolean; preventDefault(): void }) => void;

// A canvas context that accepts every drawing call, so the real drawVictory runs without a browser.
function pen(canvas: object): unknown {
  const anything: unknown = new Proxy(() => anything, { get: (_t, key) => key === 'canvas' ? canvas : anything });
  return new Proxy({}, { get: (_t, key) => key === 'canvas' ? canvas : anything, set: () => true });
}

function stage() {
  const keys = new Set<Handler>();
  const frames = new Map<number, (now: number) => void>();
  let next = 1;
  const clicks = new Set<() => void>();
  function element(tag: string) {
    const node = {
      tag, className: '', dataset: {}, width: 0, height: 0, children: [] as unknown[],
      setAttribute() {}, append(...items: unknown[]) { node.children.push(...items); },
      replaceChildren(...items: unknown[]) { node.children = items; },
      addEventListener(_name: string, handler: () => void) { clicks.add(handler); },
      removeEventListener(_name: string, handler: () => void) { clicks.delete(handler); },
      getContext: () => pen(node),
    };
    return node;
  }
  Object.assign(globalThis, {
    innerWidth: 1920, innerHeight: 1080, location: { search: '' },
    document: { createElement: element },
    window: {
      addEventListener(_name: string, handler: Handler) { keys.add(handler); },
      removeEventListener(_name: string, handler: Handler) { keys.delete(handler); },
    },
    requestAnimationFrame(callback: (now: number) => void) { frames.set(next, callback); return next++; },
    cancelAnimationFrame(id: number) { frames.delete(id); },
  });
  const root = { replaceChildren() {} } as unknown as HTMLElement;
  return {
    root,
    press(key: string, repeat = false) { for (const handler of [...keys]) handler({ key, repeat, preventDefault() {} }); },
    click() { for (const handler of [...clicks]) handler(); },
    advance(now: number) {
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback(now);
    },
    listeners: () => keys.size + clicks.size,
  };
}

const state: Snapshot = {
  phase: 'won', cleared: true, temperature: 23, heating: true, act: 3, holdTicks: 0, tick: 0,
  players: [], closed: [], dark: [], windows: [], clothes: [], water: [], participants: ['alex', 'rada'],
};
const socket = { emit() {}, on() {}, off() {} } as unknown as Connection;

for (const skip of ['Enter', 'click'] as const) test(`${skip} skips the win cutscene exactly once`, () => {
  const page = stage();
  let ended = 0;
  celebrate(page.root, state, socket, () => ended++);
  page.advance(performance.now() + 500);
  page.press('Enter', true);
  page.press(' ');
  assert.equal(ended, 0, 'held Enter and other keys do not skip');
  if (skip === 'Enter') page.press('Enter'); else page.click();
  page.press('Enter');
  page.click();
  page.advance(performance.now() + 60_000);
  assert.equal(ended, 1);
  assert.equal(page.listeners(), 0, 'skip removes its key and click listeners');
});

test('the cutscene ends by itself after its length and can be cancelled without ending', () => {
  const page = stage();
  let ended = 0;
  const start = performance.now();
  celebrate(page.root, state, socket, () => ended++);
  page.advance(start + (VICTORY_SECONDS - .1) * 1000);
  assert.equal(ended, 0);
  page.advance(start + (VICTORY_SECONDS + .1) * 1000);
  assert.equal(ended, 1);

  const again = stage();
  const cancel = celebrate(again.root, state, socket, () => ended++);
  cancel();
  again.press('Enter');
  again.advance(performance.now() + 60_000);
  assert.equal(ended, 1, 'a cancelled cutscene never opens the result menu');
  assert.equal(again.listeners(), 0);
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
