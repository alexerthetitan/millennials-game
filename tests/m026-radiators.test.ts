import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { RADIATOR_LINES, type Lure } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { HEAT, HZ, LURE } from '../shared/constants.ts';
import { heaters, landmarks, roomAt } from '../shared/level/apartment.ts';
import { skipErrand } from './places.ts';

// M-026 step 3: Sebi finds open radiators and closes them (a lure kind of its own), with a line from the R pool.
const code = 'RADS';
type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; round: ThermalRound;
  sebi: { pose: Pose; path: unknown[]; closes: number; investigate(p: { x: number; z: number }): void }; open: string[]; openedAt: Map<string, number>; lures(): Lure[] };

function start() {
  const room = new Room(code, undefined, { ejects: false, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) {
    room.join(socket, code);
    room.pick(socket, character);
  }
  assert.equal(room.start().ok, true);
  skipErrand(room);
  const inside = room as unknown as Inside;
  // Both players wait in the far bathroom.
  for (const s of inside.sessions.values()) s.pose = { x: 5.9, z: 11.0, yaw: 0 };
  const open = (id: string) => { inside.open.push(id); inside.openedAt.set(id, inside.round.elapsed); };
  const until = (done: () => boolean, max: number) => {
    for (let i = 0; i < max; i++) { room.tick(); if (done()) return i + 1; }
    return -1;
  };
  return { room, inside, open, until, sebi: () => room.snapshot().sebi! };
}

test('every open radiator is a radiator lure in front of it; fresh ones only by sight, old ones anyway', () => {
  const t = start();
  t.open('kitchen');
  const fresh = t.inside.lures().find((l) => l.kind === 'radiator')!;
  assert.equal(fresh.id, 'kitchen');
  assert.equal(roomAt(fresh), 'kitchen', 'he stands in the room');
  assert.equal(fresh.look?.length, 1, 'fresh: noticed only if he looks at it');
  t.inside.openedAt.set('kitchen', t.inside.round.elapsed - HEAT.noticeTicks);
  assert.equal(t.inside.lures().find((l) => l.kind === 'radiator')!.look, undefined, 'after 45 s: noticed anyway');
});

test('he walks to a radiator he sees open, closes it in 2 s and says the first radiator line (R5)', () => {
  const t = start();
  // Sebi in the living room facing its radiator under the east window.
  const heater = heaters.find((h) => h.room === 'living')!;
  // He walks east through the living room toward its window (a noise there), so the radiator is ahead of him.
  t.inside.sebi.pose = { x: heater.box.x - 4, z: heater.box.z + heater.box.d / 2, yaw: -Math.PI / 2 };
  t.inside.sebi.path = [];
  t.inside.sebi.investigate({ x: heater.box.x - 1, z: heater.box.z + heater.box.d / 2 });
  t.open('living');
  const pulled = t.until(() => t.sebi().state === 'Distracted' && t.sebi().lure?.kind === 'radiator', 5 * HZ);
  assert.ok(pulled > 0, 'he goes for it');
  assert.ok(pulled >= LURE.delayTicks - 1, 'after the usual 2 s delay');
  const closed = t.until(() => !t.inside.open.includes('living'), 20 * HZ);
  assert.ok(closed > 0, 'closed');
  assert.equal(t.sebi().say?.id, RADIATOR_LINES[0]);
  assert.equal(RADIATOR_LINES[0], 'R5');
  assert.equal(t.inside.sebi.closes, 1);
  assert.equal(t.room.snapshot().heat!.open.length, 0);
});

test('lines escalate through the pool: R5, R1, R3, R2, R4, then round again', () => {
  assert.deepEqual([...RADIATOR_LINES], ['R5', 'R1', 'R3', 'R2', 'R4', 'N11', 'N10', 'N12']);
});

test('an unseen fresh radiator stays open; after 45 s he comes for it from anywhere', () => {
  const t = start();
  // Sebi reads the gas bill or walks his routine far away; the bath2 towel rail is out of his sight.
  t.open('bath2');
  let pulledAt = -1;
  const ticks = t.until(() => {
    if (pulledAt < 0 && t.sebi().lure?.kind === 'radiator') pulledAt = t.inside.round.elapsed;
    return !t.inside.open.includes('bath2');
  }, 3 * 60 * HZ);
  assert.ok(ticks > 0, 'closed in the end');
  assert.ok(pulledAt >= HEAT.noticeTicks, `pulled after ${pulledAt / HZ} s, not before 45 s`);
});

test('after closing one he rests 12 s before the next radiator pulls him', () => {
  const t = start();
  const heater = heaters.find((h) => h.room === 'living')!;
  // He walks east through the living room toward its window (a noise there), so the radiator is ahead of him.
  t.inside.sebi.pose = { x: heater.box.x - 4, z: heater.box.z + heater.box.d / 2, yaw: -Math.PI / 2 };
  t.inside.sebi.path = [];
  t.inside.sebi.investigate({ x: heater.box.x - 1, z: heater.box.z + heater.box.d / 2 });
  t.open('living');
  assert.ok(t.until(() => !t.inside.open.includes('living'), 20 * HZ) > 0);
  const at = t.inside.round.elapsed;
  t.open('living');
  t.inside.openedAt.set('living', at - HEAT.noticeTicks);
  const again = t.until(() => t.sebi().state === 'Distracted', 30 * HZ);
  assert.ok(again >= HEAT.restTicks - LURE.delayTicks, `pulled again after ${again / HZ} s`);
});

test('at the flip the sealed room’s radiator goes cold and is never a lure', () => {
  const t = start();
  t.open('andrei');
  t.open('hall');
  Object.assign(t.inside.round, { temperature: 16 });
  assert.ok(t.until(() => t.room.snapshot().act === 3, 5) > 0);
  assert.equal(t.inside.open.includes('andrei'), false);
  assert.ok(t.inside.lures().every((l) => l.id !== 'andrei'));
  assert.ok(landmarks.patrol.andrei);
});
