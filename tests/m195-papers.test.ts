// M-195: the drawn hints lie where a player passes, USE finds them, and none is in the way of a chase; the aerial shakes before it slips.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { Adverts } from '../server/granny.ts';
import { AERIAL } from '../shared/constants.ts';
import { doors, roomAt } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { blocked, type Scene } from '../shared/level/motion.ts';
import { legible, PAPER_IDS, papersOn } from '../shared/level/papers.ts';
import { TOP } from '../shared/level/stairs.ts';
import { papers as words } from '../shared/strings.ro.ts';

const floors = [1, 2, 3, TOP], spots = [.55, .7, .85, 1].flatMap((d) => [0, .35, -.35, .6, -.6].map((o) => [d, o] as const));

test('each puzzle has two or three drawings, and each drawing its file', () => {
  for (const floor of floors) assert.ok([2, 3].includes(papersOn(floor).length), 'floor ' + floor);
  assert.equal(floors.flatMap((f) => papersOn(f)).length, PAPER_IDS.length);
  for (const id of [...PAPER_IDS, 'all']) assert.ok(existsSync(new URL(`../shared/papers/${id}.webp`, import.meta.url)), id);
  assert.equal(papersOn(undefined).length, 0);
  assert.equal(papersOn(0).length, 0);
  assert.ok(words.look);
});

test('somebody can stand before each one, in its own room, and USE takes it first', () => {
  for (const floor of floors) for (const p of papersOn(floor)) {
    const scene: Scene = { stairs: { floor, gate: false } as Scene['stairs'], items: { open: [], things: [], tv: { living: false } } };
    const from = spots.map(([d, o]) => ({ x: p.x + p.normal.x * d + p.normal.z * o, z: p.z + p.normal.z * d + p.normal.x * o })).filter((q) => !blocked(q, []) && legible(q, p));
    assert.ok(from.length, p.id + ' cannot be reached');
    assert.ok(from.every((q) => roomAt(q) === p.room), p.id);
    const yaw = (q: typeof from[number]) => Math.atan2(q.x - p.x, q.z - p.z);
    assert.ok(from.some((q) => allTargets(q, yaw(q), scene)[0]?.kind === 'paper'), p.id + ' is never the first target');
    assert.ok(from.every((q) => !allTargets(q, yaw(q), { ...scene, chased: true }).some((t) => t.kind === 'paper')), p.id + ' is offered in a chase');
    for (const door of doors) assert.ok(Math.hypot(p.x - (door.box.x + door.box.w / 2), p.z - (door.box.z + door.box.d / 2)) > .3, p.id + ' hangs in a doorway');
  }
});

test('the aerial shakes only when let go, with a whole picture, and before the picture leaves', () => {
  const she = new Adverts(0, () => .5) as any, flat = { hunted: false, closed: [] } as any, inside = [{ character: 'alex', x: 9, z: 3, moved: 0 }];
  she.begun = true; she.laughAt = 1e9; she.still = 200; she.best = she.angle; she.signal = 1;
  const loose: number[] = [];
  let left = 0;
  for (let now = 1; now < 400 && !left; now++) { const best = she.best; she.watch(now, inside, flat); if (she.loose) loose.push(now); if (she.best !== best) left = now; }
  assert.equal(left, 200);
  assert.equal(loose[0], 200 - AERIAL.looseTicks);
  assert.equal(loose.length, AERIAL.looseTicks + 1);
  assert.ok(she.aerial('alex', undefined, 201));
  she.watch(201, inside, flat);
  assert.equal(she.loose, false);
});
