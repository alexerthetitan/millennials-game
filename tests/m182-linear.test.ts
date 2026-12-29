// M-182: scenes begin where people are: he is there before the cut, and nobody is carried off for it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { meddled } from './places.ts';
import { HZ } from '../shared/constants.ts';
import { roomAt } from '../shared/level/apartment.ts';
import { handlePlace } from '../shared/level/lamp.ts';
import { useLayout } from '../shared/level/layout.ts';
import { redPoints } from '../shared/level/red.ts';
import { chaseOf } from '../shared/moment.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
function flat(skip: string[], temperature = 16) {
  const room = new Room('LINE') as any;
  ['alex', 'rada'].forEach((c, i) => { room.join('p' + i, 'LINE'); room.pick('p' + i, c); });
  room.start();
  room.round.temperature = temperature;
  for (const id of skip) room.rhythm.skip(id);
  const who = (c: string) => [...room.sessions.values()].find((s: any) => s.character === c) as any, holds = new Set<string>();
  let seq = 0;
  const tick = (n = 1) => { while (n--) { ['alex', 'rada'].forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: who(c).pose.yaw, seq: ++seq, hold: holds.has(c), ...(holds.has(c) ? { on: 'fit:bath' } : {}) })); room.tick(); } };
  tick(3);
  return { room, who, holds, tick, chase: () => chaseOf(room.moment?.view()) };
}
const HOME = ['bill', 'slipper', 'bath', 'race', 'redDoor', 'balcony'];

test('floor 1: the handle goes on while it is held, he is behind the door by then and nothing says so, and the scene begins where they stand', () => {
  const t = flat(HOME), { room } = t;
  room.red = { ...room.red, thermostat: 'carried', opened: true };
  Object.assign(t.who('alex'), { carrying: 'thermostat', pose: { ...redPoints.entry, yaw: 0 } });
  room.leave(t.who('alex'), false);
  for (let n = 0; n < 60 * HZ && !room.climb; n++) t.tick();
  room.arrive(1); t.tick(5);
  const at = handlePlace(), stand = { x: at.x - .25, z: at.z + .5 };
  t.who('alex').pose = { ...stand, yaw: Math.atan2(-(at.x - stand.x), -(at.z - stand.z)) };
  t.who('rada').pose = { x: 9.5, z: 6, yaw: 0 };
  room.lantern.handle.by = 'alex'; t.holds.add('alex');
  let n = 0;
  for (; n < 20 * HZ && !t.chase(); n++) {
    room.lantern.colour = 'red'; t.tick();
    const { sebi } = room.snapshot();
    if (!t.chase() && sebi.lurks) assert.deepEqual([sebi.sweep, room.sebi.about, roomAt(sebi)], [undefined, false, 'bath']);
  }
  assert.ok(n > HZ && t.chase(), String(n));
  assert.deepEqual([t.chase()!.id, t.chase()!.who, t.chase()!.part], ['bookcase', 'alex', 'opens']);
  assert.ok(!room.closed.includes('bath'));
  const { x, z } = t.who('alex').pose;
  assert.ok(Math.hypot(x - stand.x, z - stand.z) < 1, `${x} ${z}`);
});

test('caught where there is no room to fight he pulls them along: neither jumps, and it begins in the room they come to', () => {
  const t = flat([]), { room } = t, { sebi } = room;
  sebi.lockup.used = true;
  t.who('alex').pose = { x: 5.8, z: 6.5, yaw: 0 };
  sebi.place({ x: 5.8, z: 6 });
  t.tick();
  const { x, z } = t.who('alex').pose;
  sebi.grip = { player: { character: 'alex', x, z, yaw: 0 } };
  Object.assign(sebi, { state: 'EjectPlayer', holding: true, target: 'alex', path: [] });
  let was = { ...t.who('alex').pose }, n = 0;
  for (; n < 20 * HZ; n++) {
    t.tick();
    if (t.chase()) break;
    const { pose } = t.who('alex');
    assert.ok(Math.hypot(pose.x - was.x, pose.z - was.z) < .4, `tick ${n}`);
    was = { ...pose };
  }
  assert.equal(t.chase()?.id, 'struggle');
  assert.equal(room.moment.view().stand.room, roomAt(was), 'they are in there already');
  assert.equal(room.back, undefined);
});

test('the hall: whoever stands off the mark walks the last steps to it, nobody jumps at the cut', () => {
  const t = flat(['bill', 'slipper', 'bath'], 12), { room } = t;
  meddled(room, 'race', 'alex');
  room.rhythm.ended = -Infinity;
  t.who('alex').pose = { x: 6.3, z: 6.9, yaw: 0 };
  t.who('rada').pose = { x: 9.5, z: 3, yaw: 0 };
  let was = { ...t.who('alex').pose }, most = 0, walked = 0;
  for (let n = 0; n < 60 * HZ && !t.chase(); n++) {
    room.round.temperature = 12; t.tick();
    const now = t.who('alex').pose, step = Math.hypot(now.x - was.x, now.z - was.z);
    most = Math.max(most, step); walked += step; was = { ...now };
  }
  assert.equal(t.chase()?.id, 'race');
  assert.ok(most < .2 && walked > 1, `${most} ${walked}`);
});

test('the last scene never finds them at the wall: in his room it does not get to 23 °C, in the hall it does', () => {
  const t = flat([...HOME, 'burst', 'bookcase', 'stairs', 'roachman', 'rail', 'fridge']), { room } = t;
  room.red.thermostat = 'hung'; room.beginEnding();
  for (let n = 0; n < 40 * HZ && room.finale.phase !== 'chase'; n++) t.tick();
  const holds = (x: number, z: number) => { room.sebi.spare(['alex', 'rada'], 1e9); for (const s of room.sessions.values()) s.carrying = undefined; t.who('alex').carrying = 'thermostat'; room.red.thermostat = 'carried'; room.round.temperature = 22.95; t.who('alex').pose = { x, z, yaw: 0 }; return room.keptIn; };
  assert.equal(roomAt({ x: 3.4, z: 3.4 }), 'sebi');
  assert.deepEqual([holds(3.4, 3.4), holds(9.5, 3)], [true, false]);
});
