// M-116: the horror's sound: how a sound reaches an ear, whose foot lands when, what happens in an empty flat, and that nothing tells of a scare.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { choose, HAUNT, ODDITIES, type Oddity } from '../client/haunt.ts';
import { createFeet, createTread, falling, sebiStride, shoeOn, stride, TREAD } from '../client/tread.ts';
import { doorfalls } from '../host/win/leave.ts';
import { SHOTS } from '../host/win/timeline.ts';
import { air, floorAt, PAST, SHUT } from '../shared/level/air.ts';
import { doors, FRONT_OPEN, furniture, landmarks, RED, stairPoints, windows } from '../shared/level/apartment.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { ceiling, draw, level, MASTER } from '../shared/sound.ts';
import { FOLEY, STEPS } from '../shared/sprites.ts';

const { patrol } = landmarks, every = doors.map((d) => d.id);

test('air: in view clear, past doorways duller, through a shut door dullest; far away the hall answers, close by their own room', () => {
  const near = air({ x: patrol.kitchen.x + .8, z: patrol.kitchen.z }, patrol.kitchen, []);
  assert.ok(near.top > 18000 && near.wet < -14 && near.echo === 'room');
  const open = air(patrol.gaming, patrol.kitchen, []), shut = air(patrol.gaming, patrol.kitchen, ['kitchen']), both = air(patrol.gaming, patrol.kitchen, ['kitchen', 'gaming']);
  assert.ok((PAST as readonly number[]).includes(open.top), `${open.top}`);
  assert.equal(shut.top, SHUT[0]);
  assert.equal(both.top, SHUT[1]);
  assert.ok(open.wet > near.wet && shut.wet > open.wet && shut.echo === 'hall');
  assert.equal(air({ x: patrol.bath.x, z: patrol.bath.z + .4 }, patrol.bath, every).echo, 'bathroom');
  // A door's own creak is not behind itself, on either side; a window is in its own room.
  for (const { id, box } of doors) for (const side of [-1, 1]) {
    const mid = { x: box.x + box.w / 2, z: box.z + box.d / 2 }, ear = box.w < box.d ? { x: mid.x + side * .8, z: mid.z } : { x: mid.x, z: mid.z + side * .8 };
    assert.ok(air(mid, ear, every).top > 18000, `${id} ${side}: ${air(mid, ear, every).top}`);
  }
  for (const { room, box } of windows) { const mid = { x: box.x + box.w / 2, z: box.z + box.d / 2 }; assert.ok(air(mid, { x: mid.x + (room === 'living' || room === 'kitchen' ? -.7 : .7), z: mid.z }, every).top > 18000, room); }
  // The front door's token means open.
  const landing = stairPoints.middle;
  assert.ok(air(landing, patrol.hall, []).top <= SHUT[0] && air(landing, patrol.hall, [FRONT_OPEN]).top > SHUT[0]);
});

test('floors: tiles, parquet, the two rugs, the balcony', () => {
  assert.deepEqual([patrol.kitchen, patrol.bath, patrol.bath2, patrol.gaming, patrol.hall].map(floorAt), ['tile', 'tile', 'tile', 'wood', 'wood']);
  for (const id of ['livingRug', 'andreiRug']) { const { box } = furniture.find((f) => f.id === id)!; assert.equal(floorAt({ x: box.x + box.w / 2, z: box.z + box.d / 2 }), 'carpet', id); }
  assert.equal(floorAt({ x: patrol.andrei.x + RED.dx, z: patrol.andrei.z }), 'wood');
  for (const shoe of ['sneaker', 'leather', 'boot'] as const) for (const at of Object.values(patrol)) assert.ok(shoeOn(shoe, at) in STEPS);
});

test('takes: four or more of every step, inside the file, never one of the last two', () => {
  for (const [name, takes] of Object.entries(STEPS)) assert.ok(takes.length >= 4, name);
  for (const table of [STEPS, FOLEY]) { let end = 0; for (const [start, length] of Object.values(table).flat() as [number, number][]) { assert.ok(start >= end + .049, `${start}`); end = start + length; } }
  let a = -1, b = -1;
  for (let i = 0; i < 200; i++) { const n = draw('test', 6); assert.ok(n !== a && n !== b && n < 6); b = a; a = n; }
  assert.equal(draw('one', 1), 0);
  for (let i = 0, was = -1; i < 20; i++) { const n = draw('pair', 2); assert.notEqual(n, was); was = n; }
});

test('the ceiling leaves everything under -2 dBFS alone and nothing over -1; a level is what leaves the page', () => {
  assert.equal(ceiling(.7), .7);
  for (let x = -2; x <= 2; x += .01) assert.ok(Math.abs(ceiling(x)) <= .8913 && Math.sign(ceiling(x)) === Math.sign(x) || Math.abs(x) < 1e-9);
  assert.ok(Math.abs(20 * Math.log10(level(-38) * MASTER) - 20 + 38) < 1e-9);
});

test('feet: from the distance walked, quicker when faster, no clock in it; one stop after a walk', () => {
  const walk = (speed: number, length = stride, seconds = 6) => {
    const feet = createFeet(length), at: number[] = [];
    let x = 0, stops = 0;
    for (let ms = 0; ms < (seconds + 2) * 1000; ms += 16) { if (ms < seconds * 1000) x += speed * .016; const what = feet({ x, z: 0 }, ms); if (what === 'step') at.push(ms); if (what === 'stop') stops++; }
    const gaps = at.slice(3).map((t, i) => (t - at[i + 2]) / 1000);
    return { mean: gaps.reduce((a, b) => a + b, 0) / gaps.length, gaps, stops };
  };
  const slow = walk(1.2), run = walk(2), him = walk(1.7, sebiStride);
  assert.ok(run.mean > .34 && run.mean < .46, `${run.mean}`);
  assert.ok(slow.mean > run.mean + .04 && him.mean > .52 && him.mean < .68, `${slow.mean} ${him.mean}`);
  assert.ok(new Set(run.gaps.map((g) => g.toFixed(3))).size > 1);
  assert.deepEqual([slow.stops, run.stops], [1, 1]);
  assert.equal(walk(0).stops, 0);
  // Put somewhere else: no step.
  const feet = createFeet(stride);
  feet({ x: 0, z: 0 }, 0);
  assert.equal(feet({ x: 5, z: 0 }, 16), undefined);
});

test('whose steps a page hears: their own, a friend\'s, his louder as he comes; none of a ghost, of one who hides or is far away', () => {
  const heard: { kind: string; db: number }[] = [];
  const tread = createTread({ step: (kind, db) => heard.push({ kind, db }), sebi: (db) => heard.push({ kind: 'sebi', db }), creak() {} });
  const at = patrol.hall, base = { phase: 'playing', act: 3, players: [] as object[], sebi: undefined as object | undefined };
  const run = (players: (x: number) => object[], sebi?: (x: number) => object, walks = false) => { heard.length = 0; tread({ ...base, players: [] } as unknown as Snapshot, 'alex', at, false, false, 0);
    for (let i = 0; i < 180; i++) tread({ ...base, players: players(i * .03), sebi: sebi?.(i * .028) } as unknown as Snapshot, 'alex', walks ? { x: at.x, z: at.z - i * .03 } : at, walks, true, i * 16); return heard.slice(); };
  const own = run(() => [], undefined, true);
  assert.ok(own.length > 4 && own.every((h) => h.db === TREAD.own && h.kind.startsWith('sneaker')));
  const friend = (more = {}) => (x: number) => [{ character: 'klax', connected: true, x: at.x, z: at.z - x, ...more }];
  assert.ok(run(friend()).every((h) => h.kind.startsWith('boot') || h.kind === 'tile') && heard.length > 4);
  for (const more of [{ ghost: true }, { hidden: 'x' }, { connected: false }]) assert.equal(run(friend(more)).length, 0);
  const him = run(() => [], (x) => ({ state: 'Hunt', x: at.x, z: at.z - 6 + x }));
  assert.ok(him.length > 4 && him.at(-1)!.db > him[0].db + 5);
  assert.equal(run(() => [], (x) => ({ state: 'Stairs', x: at.x, z: at.z - x })).length, 0, 'the cues have those');
  // M-106: Proprietara after them, hers alone; none while she sits, none on another landing.
  const her = (moves: boolean, stairs: object = {}) => { heard.length = 0; tread({ ...base, players: [] } as unknown as Snapshot, 'alex', at, false, false, 0);
    for (let i = 0; i < 180; i++) tread({ ...base, stairs: { puzzle: { kind: 'adverts', granny: { act: 'chase', x: at.x, z: at.z - 5 + (moves ? i * .028 : 0) } }, ...stairs } } as unknown as Snapshot, 'alex', at, false, true, i * 16); return heard.slice(); };
  const run2 = her(true);
  assert.ok(run2.length > 4 && run2.every((h) => h.kind.startsWith('leather') || h.kind === 'tile' || h.kind === 'carpet') && run2.at(-1)!.db > run2[0].db + 4);
  assert.ok(her(false).length === 0 && her(true, { puzzle: { kind: 'other' } }).length === 0);
  assert.deepEqual([falling(TREAD.sebi, .5, 11), falling(TREAD.sebi, 11, 11)], [-25, -43]);
});

test('an empty flat: never the same twice, the voices far apart, nothing sudden with the scares off', () => {
  let last: Oddity | undefined, since = Infinity;
  const seen = new Set<Oddity>();
  for (let i = 0; i < 2000; i++) {
    const kind = choose(last, since, false, () => true)!;
    assert.notEqual(kind, last);
    if (ODDITIES[kind].voice) { assert.ok(since >= HAUNT.voices); since = 0; } else since += 30;
    seen.add(last = kind);
  }
  assert.equal(seen.size, Object.keys(ODDITIES).length);
  for (let i = 0; i < 500; i++) assert.ok(!ODDITIES[choose(undefined, Infinity, true, () => true)!].sudden);
});

test('nothing tells of a scare: a build-up is neither heard nor seen, and the empty flat does not know of it', () => {
  const omens = readFileSync('client/omens.ts', 'utf8'), build = omens.slice(omens.indexOf("omen.step === 'build'"), omens.indexOf('if (omen.n !== n) return;'));
  assert.ok(build.length > 50 && !/sound\(|duck|classList|muted = true|dim/i.test(build), build);
  assert.ok(!/omen|scares\.ts'/i.test(readFileSync('client/haunt.ts', 'utf8').replace(/noScares/g, '')));
});

test('the winning scene: every foot on the way out of the door has its step, for any cast', () => {
  const all = doorfalls(['alex', 'rada', 'marica', 'klax']);
  assert.ok(all.length >= 9 && all.length <= 24, `${all.length}`);
  assert.equal(new Set(all.map((f) => f.who)).size, 4);
  for (const { at } of all) assert.ok(at >= SHOTS.door && at < SHOTS.above, `${at}`);
  assert.ok(doorfalls(['rada']).every((f) => f.who === 'rada') && doorfalls(['rada']).length > 0);
});
