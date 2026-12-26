// M-105b: the cockroaches over a player's own face and the rat at their eye: each once, at its moment of floor 3, for everybody.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PerspectiveCamera } from 'three';
import { CRAWL, createCrawl, type CrawlNow } from '../client/crawl.ts';
import type { Crawlers } from '../shared/crawlers.ts';
import { crawls } from '../shared/crawlers.ts';
import { digitSpot } from '../shared/level/digits.ts';

function player() {
  const said: string[] = [];
  let until = 0, on = false, now = 0;
  const it = { get on() { return on; }, roaches: () => { on = true; until = now + 3; }, rat: () => { on = true; until = now + 3; }, stop: () => { on = false; }, frame: () => { if (now >= until) on = false; } } as unknown as Crawlers;
  const crawl = createCrawl(() => it, (name) => said.push(`${name} ${now.toFixed(1)}`));
  return { said, run(seconds: number, state: Partial<CrawlNow>) { for (let i = 0; i < seconds * 10; i++) { now += .1; crawl.frame({ aspect: 1.8 } as PerspectiveCamera, now, { eye: { x: 0, z: 0, yaw: 0 }, free: true, ...state }); } } };
}
const lock = (bare: number, open = false) => ({ kind: 'lock' as const, open, digits: open ? [] : (['living', 'kitchen', 'sebi'] as const).map((room, i) => ({ room, spot: 0, gone: i < bare ? 1 : 0, ...(i < bare ? { place: i + 1, digit: 4 } : {}) })) });
const spot = digitSpot({ room: 'living', spot: 0 }), before = { x: spot.x + spot.normal.x, z: spot.z + spot.normal.z, yaw: Math.atan2(spot.normal.x, spot.normal.z) };
const names = (said: string[]) => said.map((s) => s.split(' ')[0]);

test('whoever drives the cockroaches off a digit gets them, once it has burnt in; the rat comes after the second', () => {
  const p = player();
  p.run(5, { puzzle: lock(0), eye: before });
  assert.deepEqual(p.said, []);
  p.run(CRAWL.burnt - .2, { puzzle: lock(1), eye: before });
  assert.deepEqual(p.said, []);
  p.run(8, { puzzle: lock(1), eye: before });
  assert.deepEqual(names(p.said), ['faceRoach']);
  p.run(20, { puzzle: lock(2) });
  p.run(20, { puzzle: lock(3) });
  p.run(20, { puzzle: lock(3, true) });
  assert.deepEqual(names(p.said), ['faceRoach', 'faceRat'], 'each once');
});

test('whoever lit no digit gets both all the same; nobody gets anything in another floor or with scares off', () => {
  const p = player();
  p.run(3, { puzzle: lock(0) });
  p.run(30, { puzzle: lock(3) });
  assert.deepEqual(names(p.said), ['faceRat']);
  p.run(10, { puzzle: lock(3, true) });
  assert.deepEqual(names(p.said), ['faceRat', 'faceRoach']);
  const none = player();
  none.run(60, {});
  assert.deepEqual(none.said, []);
});

test('it waits while something else has the player, and comes again when it was cut off at once', () => {
  const p = player();
  p.run(1, { puzzle: lock(0), eye: before });
  p.run(10, { puzzle: lock(1), eye: before, free: false });
  assert.deepEqual(p.said, []);
  p.run(.5, { puzzle: lock(1) });
  p.run(3, { puzzle: lock(1), free: false });
  p.run(15, { puzzle: lock(1) });
  assert.deepEqual(names(p.said), ['faceRoach', 'faceRoach']);
});

test('the cockroaches come from outside the picture, cross it and leave it', () => {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < 200; n++) for (const { from, by, to } of crawls(3, 1.8, random)) {
    for (const [x, y] of [from, to]) assert.ok(Math.abs(x) > 2 || Math.abs(y) > 1.3);
    assert.ok(Math.abs(by[0]) < 1.4 && Math.abs(by[1]) < .8);
  }
});

test('M-129: every few taps throw one off the picture, and with the last tap all of them fly', () => {
  const said: string[] = [];
  const it = { on: true, keep: (n: number) => said.push('keep ' + n), fling: (all: boolean) => { said.push(all ? 'all' : 'one'); return true; }, stop: () => said.push('stop'), frame: () => {} };
  const crawl = createCrawl(() => it as unknown as Crawlers, () => {});
  let now = 0;
  const frame = (brush?: CrawlNow['brush']) => { now += .03; crawl.frame({ aspect: 1.8 } as PerspectiveCamera, now, { brush, eye: { x: 0, z: 0, yaw: 0 }, free: true } as CrawlNow); };
  for (let taps = 0; taps <= 18; taps++) for (let i = 0; i < 10; i++) frame({ on: true, left: 1 - taps * .055 });
  assert.equal(said.filter((s) => s === 'one').length, 6);
  for (let i = 0; i < 20; i++) frame({ on: false, left: 0 });
  assert.equal(said.filter((s) => s === 'all').length, 1);
  frame();
  assert.equal(said.at(-1), 'stop');
});
