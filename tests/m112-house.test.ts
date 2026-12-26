import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { HZ } from '../shared/constants.ts';
import { FRONT_OPEN, frontDoor, onStairs, rooms, roomAt, WALL_HEIGHT, walls } from '../shared/level/apartment.ts';
import { along, eyesAt, holdAt, HOUSE, LEAF, leafOpen, PACK, packAt, run, WAY_LENGTH, wayAt, type HouseEvent } from '../shared/level/house.ts';
import { lengthen } from '../shared/sebi/hem.ts';
import { clearLine } from '../shared/level/plush.ts';
import { APART, Moments } from '../server/moments.ts';
import { FIRST, House, type HouseStage } from '../server/house.ts';

const all = rooms.map((r) => r.id);
/** Somebody in the hall, `off` radians beside where `id` is. */
const looker = (id: HouseEvent, off: number, z = 8.6) => { const at = HOUSE[id], x = 7.9; return { x, z, yaw: Math.atan2(-(at.x - x), -(at.z - z)) + off }; };
const stage = (now: number, more: Partial<HouseStage> = {}): HouseStage => ({ now, act: 3, temperature: 16, flipTick: 0, calm: true, out: true, sebi: { x: 2.5, z: 10 }, dark: all, closed: [], eyes: [looker('eyes', 1.4)], ...more });
const run_ = (house: House, from: number, to: number, more: Partial<HouseStage> = {}) => { for (let now = from; now <= to; now++) house.tick(stage(now, more)); };

test('M-112: the eyes, with Sebi out of the way: there as you turn, gone after a look', () => {
  const house = new House();
  run_(house, 0, FIRST - 1); assert.equal(house.view(), undefined);
  run_(house, FIRST, FIRST + 100, { out: false, sebi: { x: 7, z: 6 } }); assert.equal(house.view(), undefined);
  run_(house, FIRST + 101, FIRST + 200, { eyes: [looker('eyes', 0)] }); assert.equal(house.view(), undefined, 'never before their eyes');
  run_(house, FIRST + 201, FIRST + 210); assert.ok(house.view()!.eyes);
  run_(house, FIRST + 211, FIRST + 211 + HOUSE.eyes.look * HZ + 1, { eyes: [looker('eyes', .05)] });
  const seen = house.view()!.eyes!; assert.ok(seen.out);
  run_(house, seen.out + 1, seen.out + 90 * HZ); assert.deepEqual(house.view(), { eyes: seen }, 'once, and nothing else while he is out this time');
});
test('M-112: home from floor 23 he hangs there before anybody is up the stairs, off when somebody looks up; unseen he comes again', () => {
  const house = new House(), inside = { x: 7.8, z: 9, yaw: 0 }, back = { back: true, home: true };
  const look = (off: number, pitch = .15, z = 9) => ({ ...inside, z, yaw: Math.atan2(-(HOUSE.crawl.x - inside.x), -(HOUSE.crawl.z - z)) + off, pitch });
  run_(house, 0, FIRST + 200, { eyes: [look(1.4)], home: true }); assert.equal(house.view(), undefined, 'at no other time, wherever the real one is');
  let now = FIRST + 201;
  house.tick(stage(now, { ...back, eyes: [{ x: 8.1, z: 11.9, yaw: 0 }, { x: 8.75, z: 11.9, yaw: 0 }] })); assert.ok(house.view()!.crawl, 'the door opens on him');
  assert.ok(house.on(now), 'everything else waits for him');
  run_(house, now, now += 5, { home: true }); assert.ok(house.view()!.crawl!.out, 'the thermostat hangs, nobody saw him: he goes');
  run_(house, now, now += 20 * HZ, { home: true }); assert.equal(house.view(), undefined);
  run_(house, now, now += 20, { ...back, eyes: [look(.1, 0)] }); assert.equal(house.view(), undefined, 'inside, never before their eyes');
  run_(house, now, now += 20, { ...back, eyes: [look(1.4)] }); assert.equal(house.view()!.crawl!.out, undefined, 'and comes again');
  run_(house, now, now += 60, { ...back, eyes: [look(.1, -.13), look(.1, 0, 6.2)] }); assert.equal(house.view()!.crawl!.out, undefined, 'along the hall, or right under him: he only looks');
  run_(house, now, now += 40, { ...back, eyes: [look(1.2)] }); assert.equal(house.view()!.crawl!.out, undefined);
  run_(house, now, now += 40, { ...back, eyes: [look(.1)] }); assert.ok(house.view()!.crawl!.out);
});
test('M-112: somebody at the door frame from 13 °C, never with Sebi near', () => {
  const at = { act: 2, flipTick: undefined, out: false, eyes: [looker('peek', 1.2)] };
  const house = new House();
  run_(house, 0, 50, { ...at, temperature: 12.9 }); run_(house, 0, 50, { ...at, temperature: 13, sebi: { x: 7, z: 6 } }); assert.equal(house.view(), undefined);
  run_(house, 51, 60, { ...at, temperature: 13 }); assert.ok(house.view()!.peek);
});
test('M-112: his way starts in the hall, goes out by the front door and ends on the landing', () => {
  assert.equal(roomAt(along(0)), 'hall'); assert.ok(onStairs(along(WAY_LENGTH)));
  assert.equal(run(HOUSE.crawl.gone), WAY_LENGTH, 'he gets there before he is gone');
  for (let m = 0; m < WAY_LENGTH; m += .05) { const a = along(m), b = along(m + .05); assert.ok(clearLine(a, b, [FRONT_OPEN]), 'through no wall at ' + m); }
  assert.equal(eyesAt(3), 1);
});
test('M-112: he turns over many frames, all of him ducks under the door, and he holds on to no wall', () => {
  const near = { before: .3, after: .3, from: .5 }, over = walls.filter((w) => w !== frontDoor);
  let last: number | undefined;
  for (let s = 0; s < HOUSE.crawl.gone; s += 1 / 30) {
    const w = wayAt(run(s)), turn = Math.atan2(w.tx, w.tz);
    if (last !== undefined) assert.ok(Math.abs(Math.atan2(Math.sin(turn - last), Math.cos(turn - last))) < .19, 'a snap at ' + s);
    last = turn;
  }
  for (let m = 0; m < WAY_LENGTH; m += .02) { const { y, z } = along(m); if (Math.abs(z - 10.28) < .1) assert.ok(y < 1.75, 'low in the door'); }
  const when = (z: number) => { let t = 0; while (along(run(t)).z < z) t += .01; return t; };
  assert.ok(leafOpen(when(9.4)) && LEAF.open + .9 < when(9.6), 'the door is open when he comes to it'); assert.ok(leafOpen(when(12)), 'and until he is out');
  for (let m = 0; m < WAY_LENGTH; m += .02) {
    const { at, y } = holdAt(m, near), p = wayAt(at);
    assert.ok(y === WALL_HEIGHT || y === 2.08);
    for (const w of over) assert.ok(p.x < w.x || p.x > w.x + w.w || p.z < w.z || p.z > w.z + w.d, 'in a wall at ' + m);
  }
});
test('one common place for the last moment: a minute between two', () => {
  const moments = new Moments(); assert.ok(moments.free(0));
  moments.note(100, 'house'); moments.note(40, 'scare'); assert.equal(moments.by, 'house', 'older news changes nothing');
  assert.ok(!moments.free(100 + APART - 1)); assert.ok(moments.free(100 + APART));
});
test('M-112: in the last act a pair of eyes in every doorway, one less with each degree', () => {
  assert.equal(new Set(PACK.map((at) => roomAt(at))).size, 6);
  assert.deepEqual([15, 16, 16.5, 20, 22.5, 23].map((t) => packAt(t, 23)), [7, 7, 7, 3, 1, 0]);
});
test('M-112: in the minute after the flip only the eyes come, and nothing has to wait for them', () => {
  const house = new House(); run_(house, FIRST, FIRST + 5, { turned: true, home: true }); assert.equal(house.view(), undefined);
  run_(house, FIRST + 6, FIRST + 10, { turned: true }); assert.ok(house.view()!.eyes);
  run_(house, FIRST + 11, FIRST + 200, { turned: true, eyes: [looker('eyes', .05)] });
  assert.ok(house.eyes); assert.equal(house.went, undefined);
});

test('M-112: on the ceiling his shirt is longer at the hem, and only his there', () => {
  const hips = new THREE.Bone(); hips.name = 'Hips'; hips.position.y = .93;
  const model = new THREE.Group(), skeleton = new THREE.Skeleton([hips]); model.add(hips); model.updateMatrixWorld(true); skeleton.calculateInverses();
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, .85, -.1, 0, 1.4, -.1], 3)), shirt = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  shirt.name = 'Sebi_Shirt'; model.add(shirt); shirt.bind(skeleton, new THREE.Matrix4());
  lengthen(model);
  const now = shirt.geometry.attributes.position;
  assert.ok(now.getY(0) < .8 && now.getZ(0) < -.1, 'the hem lower and a little out');
  assert.ok(Math.abs(now.getY(1) - 1.4) < 1e-6, 'the shoulders as they were');
  assert.ok(Math.abs(geometry.attributes.position.getY(0) - .85) < 1e-6, 'the other Sebi keeps his shirt');
});
