import assert from 'node:assert/strict';
import test from 'node:test';
import { celebrate } from '../host/celebration.ts';
import { LINE, partyPlaces, SEBI, splitPlaces, walkOrder } from '../host/win/places.ts';
import { CREDITS_AT, CREDITS_SONG, FILMED, KNEES_AT, levelAt, LIGHTS_AT, LINES_AT, SHOTS, SONG, WIN_SECONDS } from '../host/win/timeline.ts';
import { CHARACTERS, type Character } from '../shared/constants.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { LINE_SECONDS } from '../shared/voice-lines.ts';
import { win } from '../shared/strings.ro.ts';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const casts = Array.from({ length: 15 }, (_, n) => LINE.filter((_c, i) => (n + 1) >> i & 1));

test('M-037: every cast has one place each, the table first, Sebi in the middle', () => {
  for (const cast of casts) {
    const places = partyPlaces(cast);
    assert.deepEqual([...places.keys()].sort(), [...cast].sort());
    const list = [...places.values()];
    assert.equal(new Set(list.map((p) => p.x)).size, cast.length, 'nobody stands in somebody else');
    assert.equal(list.filter((p) => p.up > 0).length, Math.min(2, cast.length), cast.join());
    for (const p of list) assert.ok(Math.hypot(p.x - SEBI.x, p.z - SEBI.z) > .5);
  }
});

test('M-037: with four players the places are the video\'s', () => {
  const places = partyPlaces(CHARACTERS);
  const x = (c: Character) => places.get(c)!.x;
  assert.deepEqual([x('rada'), x('klax'), x('alex'), x('marica')], [9, 9.76, 10.44, 11.2]);
});

test('M-037: "o împărțim la toți": one place each, and nobody behind Sebi unless all four play', () => {
  const hidden = splitPlaces(CHARACTERS).get('marica')!;
  for (const cast of casts) {
    const list = [...splitPlaces(cast).values()];
    assert.equal(new Set(list).size, cast.length);
    assert.equal(list.includes(hidden), cast.length === 4, cast.join());
  }
});

test('M-037: the last one out finds Adiță, however few they are', () => {
  for (const cast of casts) {
    const order = walkOrder(cast);
    assert.equal(order.size, cast.length);
    assert.equal([...order.values()].filter((place) => place === LINE.length - 1).length, 1, cast.join());
    assert.equal(new Set(order.values()).size, cast.length);
  }
});

test('M-037: the shots follow one another, and his lines fit theirs', () => {
  const starts = Object.values(SHOTS);
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b));
  assert.equal(starts.length, 10, 'nine shots, the jumping one from two sides');
  assert.ok(SHOTS.above < CREDITS_AT && CREDITS_AT < WIN_SECONDS);
  assert.ok(LINES_AT.D1 + LINE_SECONDS.D1 < SHOTS.knees && LINES_AT.L24 + LINE_SECONDS.L24 < SHOTS.door);
});

test('M-037: the song starts with the lights, goes under his lines and ends at his knees', () => {
  assert.equal(levelAt(SONG, 0), 0);
  assert.equal(levelAt(SONG, LIGHTS_AT + .1), .62);
  assert.equal(levelAt(SONG, 9.5), .2, 'under D1');
  assert.equal(levelAt(SONG, 13), .2);
  assert.equal(levelAt(SONG, KNEES_AT + .3), 0);
  assert.equal(levelAt(SONG, 40), 0);
  assert.equal(levelAt(CREDITS_SONG, CREDITS_AT + 5), .6);
  assert.equal(levelAt(CREDITS_SONG, WIN_SECONDS), 0);
});

test('M-037: every player has a packed model, and the credits are Xer\'s words', () => {
  for (const character of CHARACTERS) assert.ok(existsSync(fileURLToPath(PLAYER_MODELS[character].tv)), character);
  assert.equal(win.credits.roles.length, 10);
  assert.ok(win.credits.parts[0].lines!.includes('Ionut Rada'), 'as Xer wrote it');
});

test('M-037: a scene that cannot start, or breaks, leaves the next ending on the screen', async () => {
  const node = (tag: string): any => ({ tag, dataset: {}, children: [] as any[], append(...n: any[]) { this.children.push(...n); },
    replaceChildren(...n: any[]) { this.children = n; }, setAttribute() {}, removeAttribute() {}, remove() {}, load() {}, pause() {}, play: () => Promise.reject(new Error('refused')), addEventListener() {}, removeEventListener() {},
    getContext: () => new Proxy({}, { get: (_t, k) => k === 'canvas' ? { width: 1, height: 1 } : () => new Proxy({}, { get: () => () => {} }), set: () => true }) });
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080, location: { search: '' }, document: { createElement: node, hidden: false },
    window: { addEventListener() {}, removeEventListener() {} }, requestAnimationFrame: () => 1, cancelAnimationFrame() {} });
  const state: any = { phase: 'won', participants: ['alex'], players: [] };
  const root = node('div');
  const run = (scene: any, onEnd = () => {}, calm = false) => celebrate(root, { ...state, calm }, { emit() {}, on() {}, off() {} } as any, onEnd, { ending: 'scene', scene });
  run(() => { throw new Error('no GPU'); });
  assert.equal(root.children[0].dataset.ending, 'video', 'M-114: also one that was not loaded ahead');
  await new Promise((done) => setTimeout(done, 5));
  assert.equal(root.children[0].dataset.ending, 'drawn', 'no video here either: the drawn film');
  run((_p: any, { onAt: _, ...options }: any) => { assert.deepEqual(options, { from: 0, calm: true }, 'the switch: the whole scene, with a steady torch'); return { skip() {}, stop() {} }; }, undefined, true)();
  let fail: (t: number) => void = () => {}, ended = 0;
  const start = (_p: any, { onAt: _, ...options }: any, _end: any, onFail: any) => { assert.deepEqual(options, { from: 0, calm: false }); fail = onFail; return { skip() {}, stop() {} }; };
  run(start, () => ended++);
  assert.equal(root.children[0].dataset.ending, 'scene');
  fail(30 + FILMED);
  assert.equal(root.children[0].dataset.ending, 'video');
  await new Promise((done) => setTimeout(done, 5));
  assert.equal(ended, 1, 'broken during the credits, and no video: on to the recap');
});
