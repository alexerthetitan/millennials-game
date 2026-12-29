// Where M-190 and M-193 meet: a phone that goes silent on the stairs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readLayout } from '../server/layout.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { CHASE } from '../shared/chases.ts';
import { chaseOf } from '../shared/moment.ts';
import { ACTS, HZ, SNATCH } from '../shared/constants.ts';
import { FRONT_OPEN, stairPoints, WELL } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { FELLED } from '../shared/level/stairs.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
const ALL = ['alex', 'rada', 'marica', 'klax'];
/** `n` of them on floor 1, the bookcase and the stairs still to come. */
function floor1(n: number) {
  const room = new Room('KEPT', Date.now, { ejects: true }) as any, names = ALL.slice(0, n);
  names.forEach((c, i) => { room.join('p' + i, 'KEPT'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  room.rhythm = new Rhythm(['bookcase', 'stairs']);
  const who = (c: string) => [...room.sessions.values()].find((s: any) => s.character === c) as any, sticks = new Map<string, { x: number; z: number }>(), presses = new Set<string>();
  let seq = 0, holding = false;
  const silent = new Set<string>();
  const tick = (k = 1, each?: () => void) => { while (k--) {
    const it = chaseOf(room.moment?.view()), now = room.round.elapsed;
    if (it?.marks?.some((m: any) => m.hit === undefined && m.at === now + 1) && presses.has(it.part)) room.moment.act({ part: it.part, at: now }, now);
    // The shelf, then the door, held shut.
    if (it?.id === 'bookcase') { if (it.part === 'where' || it.part === 'door') room.moment.act({ part: it.part, at: now, pick: it.part === 'door' ? 1 : 0 }, now); else if (it.part === 'shut' || it.part === 'slam') room.moment.act({ part: it.part, at: now, hold: true }, now); }
    names.forEach((c, i) => silent.has(c) || room.input('p' + i, { x: 0, z: 0, ...sticks.get(c), yaw: who(c).pose.yaw, seq: ++seq, ...(holding && c === 'alex' ? { hold: true, on: 'fit:bath' } : {}) })); room.tick(); each?.(); } };
  const place = (c: string, x: number, z: number, yaw = 0) => { who(c).pose = { x, z, yaw }; };
  room.scares.on = false; room.round.temperature = ACTS.horror; tick(2);
  who('alex').carrying = 'thermostat'; room.red = { ...room.red, thermostat: 'carried', opened: true };
  room.snatch('alex', []); tick(SNATCH.stillTicks + 5);
  room.arrive(1); room.scares.on = false; tick(5);
  room.closed = [...new Set([...room.closed, FRONT_OPEN])];
  names.forEach((c, i) => place(c, 9.4, 2.6 + i * .6));
  const chase = () => chaseOf(room.moment?.view());
  /** The bookcase, for alex; `out`: they shut the door in time. */
  const bookcase = () => {
    place('alex', 6.25, 4.25, Math.atan2(6.25 - 5.97, 4.25 - 3.9)); room.lantern.handle.by = 'alex'; holding = true;
    for (let k = 0; k < 90 * HZ && !chase(); k++) { room.lantern.colour = 'red'; tick(); }
    holding = false;
    assert.equal(chase()?.id, 'bookcase');
    for (const part of Object.keys(room.moment.script.parts)) presses.add(part);
    for (let k = 0; k < 90 * HZ && chase(); k++) tick();
    assert.equal(chase(), undefined); assert.ok(!who('alex').ghost);
  };
  return { silent, room, who, sticks, presses, tick, place, names, chase, bookcase };
}

test('a phone goes silent as he comes after them on the stairs: the scene waits for it, and the KICK still counts when it is back', () => {
  const t = floor1(3), { room } = t;
  t.bookcase(); t.tick(8 * HZ);
  room.climb.done ??= room.round.elapsed;
  t.names.forEach((c, i) => { t.place(c, stairPoints.arrive[i].x, stairPoints.arrive[i].z); });
  t.tick(2);
  t.place('alex', WELL.x + .3, stairPoints.up.z); t.tick(1);
  assert.ok(room.climb.walk);
  let was = { ...room.snapshot().sebi };
  t.tick(2 * HZ, () => { const he = room.snapshot().sebi; assert.ok(Math.hypot(he.x - was.x, he.z - was.z) < .4, 'he walks'); was = { ...he }; });
  assert.ok(!room.closed.includes('gaming'), 'his door is open');
  t.presses.clear(); t.presses.add('trip');
  t.place('alex', WELL.x + 1, stairPoints.up.z); t.tick(1);
  assert.equal(t.chase()?.id, 'stairs');
  t.silent.add('alex'); t.tick(CHASE.silent + 2);
  const { part, at } = t.chase()!, into = room.round.elapsed - at;
  t.tick(2 * HZ);
  assert.equal(t.chase()?.part, part); assert.equal(room.round.elapsed - t.chase()!.at, into, 'it waits');
  t.silent.delete('alex');
  for (let k = 0; k < 40 * HZ && t.chase(); k++) t.tick();
  assert.equal(room.snapshot().stairs.fell !== undefined && room.snapshot().sebi.x, FELLED.x);
});
