import assert from 'node:assert/strict';
import test from 'node:test';
import { celebrate } from '../host/celebration.ts';
import { afterFailure, createPace, CREDITS_AT, LIGHTS_AT, pickEnding, skipTo, WIN_SECONDS, WAKE_AT } from '../host/win/timeline.ts';
import { prefetchVideo, videoReady } from '../host/win/video.ts';
import type { Connection } from '../shared/connection.ts';
import type { Snapshot } from '../shared/protocol.ts';

type Any = any;
const state: Snapshot = {
  phase: 'won', cleared: true, temperature: 23, heating: true, act: 3, holdTicks: 0, tick: 0,
  players: [], closed: [], dark: [], windows: [], clothes: [], water: [], participants: ['alex', 'rada'],
};
const socket = { emit() {}, on() {}, off() {} } as unknown as Connection;

/** Just enough of a page for celebrate() and a video whose playback the test drives. */
function page(refuse: 'none' | 'sound' | 'all' = 'none') {
  const windowKeys = new Set<Any>();
  const videos: Any[] = [];
  const drawing: Any = new Proxy(() => drawing, { get: () => drawing });
  const element = (tag: string) => {
    const on = new Map<string, Set<Any>>();
    const node: Any = {
      tag, dataset: {}, children: [], currentTime: 0, paused: true, muted: false,
      append(...items: Any[]) { node.children.push(...items); },
      replaceChildren(...items: Any[]) { node.children = items; },
      setAttribute() {}, removeAttribute() {}, remove() {}, load() {},
      addEventListener(name: string, f: Any) { if (!on.has(name)) on.set(name, new Set()); on.get(name)!.add(f); },
      removeEventListener(name: string, f: Any) { on.get(name)?.delete(f); },
      fire(name: string) { for (const f of [...on.get(name) ?? []]) f(); },
      getContext: () => new Proxy({}, { get: (_t, key) => key === 'canvas' ? node : drawing, set: () => true }),
      pause() { node.paused = true; },
      play() {
        if (refuse === 'all' || (refuse === 'sound' && !node.muted)) return Promise.reject(new Error('refused'));
        node.paused = false;
        return Promise.resolve();
      },
    };
    if (tag === 'video') videos.push(node);
    return node;
  };
  Object.assign(globalThis, {
    innerWidth: 1920, innerHeight: 1080, location: { search: '' }, document: { createElement: element, hidden: false },
    window: { addEventListener: (_n: string, f: Any) => windowKeys.add(f), removeEventListener: (_n: string, f: Any) => windowKeys.delete(f) },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  });
  const root: Any = element('div');
  return { root, videos, get panel() { return root.children[0]; }, enter(repeat = false) { for (const f of [...windowKeys]) f({ key: 'Enter', repeat, preventDefault() {} }); } };
}
const settle = () => new Promise((done) => setTimeout(done, 5));

test('M-037: the scene first, then the video, then the drawn film', () => {
  assert.equal(pickEnding({ scene: true, video: true }), 'scene');
  assert.equal(pickEnding({ scene: true, video: false }), 'scene');
  assert.equal(pickEnding({ scene: false, video: true }), 'video');
  assert.equal(pickEnding({ scene: false, video: false }), 'drawn');
  assert.equal(afterFailure('scene', 5, true), 'video');
  assert.equal(afterFailure('scene', 5, false), 'drawn');
  assert.equal(afterFailure('video', 5, false), 'drawn');
  assert.equal(afterFailure('video', CREDITS_AT + 1, false), undefined, 'the credits are not worth the drawn film');
  assert.equal(afterFailure('scene', CREDITS_AT + 1, true), 'video');
});

test('M-037: a skip lands on the credits, the next one on the recap', () => {
  assert.equal(skipTo(0), CREDITS_AT);
  assert.equal(skipTo(CREDITS_AT - .01), CREDITS_AT);
  assert.equal(skipTo(CREDITS_AT), undefined);
  assert.ok(WIN_SECONDS - CREDITS_AT > 25 && WIN_SECONDS - CREDITS_AT < 28);
});

test('M-037: Enter in the video jumps to the credits, the next ones to Adiță and out, a held key does nothing', async () => {
  const p = page();
  let ended = 0;
  celebrate(p.root, state, socket, () => ended++, { ending: 'video' });
  const [video] = p.videos;
  video.currentTime = 4;
  p.enter(true);
  assert.equal(video.currentTime, 4);
  p.enter();
  assert.equal(video.currentTime, CREDITS_AT);
  assert.equal(ended, 0);
  p.enter();
  assert.equal(video.currentTime, WAKE_AT, 'M-114: Adiță is in the video too');
  assert.equal(ended, 0);
  p.panel.fire('click');
  assert.equal(ended, 1);
  p.enter();
  video.fire('ended');
  assert.equal(ended, 1);
  await settle();
});

test('M-037: the video ends in the recap by itself, and a cancelled one never does', () => {
  const p = page();
  let ended = 0;
  celebrate(p.root, state, socket, () => ended++, { ending: 'video' });
  p.videos[0].fire('ended');
  assert.equal(ended, 1);
  celebrate(p.root, state, socket, () => ended++, { ending: 'video' })();
  p.videos[1].fire('ended');
  p.enter();
  assert.equal(ended, 1);
});

test('M-037: with the switch against flashing lights the video starts after the torch', () => {
  const p = page();
  celebrate(p.root, { ...state, calm: true }, socket, () => {}, { ending: 'video' })();
  celebrate(p.root, state, socket, () => {}, { ending: 'video' })();
  assert.deepEqual(p.videos.map((v) => v.currentTime), [LIGHTS_AT, 0]);
});

test('M-037: refused sound plays muted; a video that cannot play leaves the drawn film', async () => {
  const quiet = page('sound');
  const stop = celebrate(quiet.root, state, socket, () => {}, { ending: 'video' });
  await settle();
  assert.equal(quiet.videos[0].muted, true);
  assert.equal(quiet.panel.dataset.ending, 'video');
  stop();
  const p = page('all');
  let ended = 0;
  celebrate(p.root, state, socket, () => ended++, { ending: 'video' });
  await settle();
  assert.equal(p.panel.dataset.ending, 'drawn');
  assert.equal(p.panel.children[0].tag, 'canvas');
  p.enter();
  assert.equal(ended, 1, 'the drawn film has no credits: one skip ends it');
});

test('M-037: the frame rate guard sees a slow TV, not a hidden page or a slow first second', () => {
  const run = (step: number, from: number, to: number, pace: ReturnType<typeof createPace>) => {
    const seen: number[] = [];
    for (let now = from; now < to; now += step) { const fps = pace.frame(now); if (fps !== undefined) seen.push(fps); }
    return seen;
  };
  const slow = createPace(2500);
  slow.restart(0);
  assert.ok(run(100, 0, 8000, slow).every((fps) => fps < 12) && run(100, 8000, 12000, slow).length);
  const good = createPace(2500);
  good.restart(0);
  assert.equal(good.frame(900), undefined, 'one long first frame');
  assert.ok(run(1000 / 60, 1000, 9000, good).every((fps) => fps > 55));
  good.restart(60000);
  assert.ok(run(1000 / 60, 60000, 68000, good).every((fps) => fps > 55), 'back after 51 s hidden');
});

test('M-037: a scene that breaks at 7 s hands that second to the video; only the drawn film asks for his line', async () => {
  const fetched = globalThis.fetch;
  globalThis.fetch = (() => Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(['x'], { type: 'video/mp4' })) })) as Any;
  try { await prefetchVideo(); } finally { globalThis.fetch = fetched; }
  assert.equal(videoReady(), true);
  const p = page();
  const asked: number[] = [];
  const scene = (_p: Any, _o: Any, _e: Any, onFail: Any) => { fail = onFail; return { skip() {}, stop() {} }; };
  let fail: (t: number) => void = () => {};
  celebrate(p.root, state, socket, () => {}, { ending: 'scene', scene, onDrawn: (t) => asked.push(t) });
  fail(7);
  assert.equal(p.panel.dataset.ending, 'video');
  assert.equal(p.videos[0].currentTime, 7);
  p.videos[0].fire('error');
  assert.equal(p.panel.dataset.ending, 'drawn');
  assert.deepEqual(asked, [7]);
  p.enter();
});
