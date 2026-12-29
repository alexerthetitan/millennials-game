// M-193: after the bookcase he stays behind the gaming room's door on floor 1, comes out as they go up, and after the KICK he lies on the stairs until they
// are in the flat of floor 2.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readLayout } from '../server/layout.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { chaseOf } from '../shared/moment.ts';
import { ACTS, HZ, SNATCH } from '../shared/constants.ts';
import { FRONT_OPEN, onStairs, roomAt, stairPoints, WELL } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { FELLED, heightOn } from '../shared/level/stairs.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
const ALL = ['alex', 'rada', 'marica', 'klax'];
/** `n` of them on floor 1, the bookcase and the stairs still to come. */
function floor1(n: number) {
  const room = new Room('KEPT', Date.now, { ejects: true }) as any, names = ALL.slice(0, n);
  names.forEach((c, i) => { room.join('p' + i, 'KEPT'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  // M-200: nobody comes to help.
  (room as unknown as { friends: { help(): undefined } }).friends.help = () => undefined;
  room.rhythm = new Rhythm(['bookcase', 'stairs']);
  const who = (c: string) => [...room.sessions.values()].find((s: any) => s.character === c) as any, sticks = new Map<string, { x: number; z: number }>(), presses = new Set<string>();
  let seq = 0, holding = false;
  const tick = (k = 1, each?: () => void) => { while (k--) {
    const it = chaseOf(room.moment?.view()), now = room.round.elapsed;
    if (it?.marks?.some((m: any) => m.hit === undefined && m.at === now + 1) && presses.has(it.part)) room.moment.act({ part: it.part, at: now }, now);
    // The shelf, then the door, held shut.
    if (it?.id === 'bookcase') { if (it.part === 'where' || it.part === 'door') room.moment.act({ part: it.part, at: now, pick: it.part === 'door' ? 1 : 0 }, now); else if (it.part === 'shut' || it.part === 'slam') room.moment.act({ part: it.part, at: now, hold: true }, now); }
    names.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, ...sticks.get(c), yaw: who(c).pose.yaw, seq: ++seq, ...(holding && c === 'alex' ? { hold: true, on: 'fit:bath' } : {}) })); room.tick(); each?.(); } };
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
  return { room, who, sticks, presses, tick, place, names, chase, bookcase };
}

test('after the bookcase he is behind the gaming room\'s door and stays there; it does not open from outside, and the TV has him nowhere else', () => {
  const t = floor1(4), { room } = t;
  t.bookcase();
  t.tick(8 * HZ);
  assert.ok(room.closed.includes('gaming'));
  assert.equal(room.snapshot().stairs.kept, 'gaming');
  t.tick(150 * HZ, () => { const he = room.snapshot().sebi; assert.deepEqual([roomAt(he), he.away, room.closed.includes('gaming')], ['gaming', undefined, true]); });
  t.place('rada', 5.95, 9.7, Math.PI / 2);
  room.use('p1', 'door', 'gaming'); t.tick(2);
  assert.ok(room.closed.includes('gaming'));
});

test('somebody in that room may stay in it: he waits, does not hunt them, and the door is no trap', () => {
  const t = floor1(2), { room } = t;
  t.bookcase();
  t.tick(8 * HZ);
  t.place('rada', 3.2, 9.2);
  t.tick(40 * HZ, () => { assert.ok(!t.who('rada').ghost); assert.equal(room.snapshot().sebi.target ?? null, null); });
  assert.equal(room.snapshot().stairs.kept, undefined, 'it opens for her');
});

test('up they go: he comes out behind them, the scene begins; after the KICK he lies on the half-landing until they are in the flat', () => {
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
  for (let k = 0; k < 40 * HZ && t.chase(); k++) t.tick();
  const lying = () => { const s = room.snapshot(); return s.stairs.fell !== undefined && s.sebi.x === FELLED.x; };
  assert.ok(lying());
  assert.ok(heightOn(FELLED, room.snapshot().stairs, 'rada') > heightOn({ x: FELLED.x, z: 11 }, room.snapshot().stairs, 'rada') + .2, 'they step over him');
  // The others come up past him, and all stand on the landing for a while: he does not come.
  t.names.forEach((c, i) => { t.place(c, stairPoints.arrive[i].x, stairPoints.arrive[i].z); room.climb.walk?.under.delete(t.who(c)); });
  t.tick(90 * HZ, () => assert.ok(lying()));
  assert.equal(room.climb.floor, 2); assert.equal(room.climb.walk, undefined);
  t.place('alex', 7.8, 8); t.tick(5 * HZ); assert.ok(lying(), 'two are still out there');
  t.place('rada', 7.8, 7); t.place('marica', 7.8, 6); t.tick(2);
  assert.ok(!lying()); assert.ok(room.snapshot().sebi.away);
  let first: any;
  for (let k = 0; k < 400 * HZ && !first; k++) { t.tick(); const he = room.snapshot().sebi; if (he.sweep === 'warn' && !he.away) first = he; }
  assert.ok(first && first.z > WELL.middle, 'from below, where he fell');
  assert.ok(onStairs(first));
});

test('back from a death on the stairs: he is behind that door again, and nobody has seen him walk there', () => {
  const t = floor1(1), { room } = t;
  t.bookcase(); t.tick(8 * HZ);
  room.climb.done ??= room.round.elapsed;
  t.place('alex', stairPoints.arrive[0].x, stairPoints.arrive[0].z); t.tick(2);
  t.presses.clear();
  t.place('alex', WELL.x + 1, stairPoints.up.z); t.tick(2);
  assert.equal(t.chase()?.id, 'stairs');
  for (let k = 0; k < 90 * HZ && room.phase !== 'lost'; k++) t.tick();
  assert.equal(room.phase, 'lost');
  assert.ok(room.again(0).ok);
  t.tick(2);
  assert.equal(room.climb.floor, 1);
  assert.deepEqual([roomAt(room.snapshot().sebi), room.closed.includes('gaming')], ['gaming', true]);
});

test('M-197: played again after a death, the bookcase has been but the bathroom is shut: he does not shut himself in with its handle', () => {
  const t = floor1(4), { room } = t;
  // (Gone back to before 16 °C from the finale: the chase is not played again, the lamp's door is.)
  room.rhythm.began('bookcase', 'alex', 0); room.rhythm.over('bookcase', room.round.elapsed, false);
  room.lantern.open = false; room.lantern.handle = { room: 'gaming', x: 2.84, z: 10.77 };
  room.closed = room.closed.filter((id: string) => id !== 'gaming');
  t.tick(30 * HZ, () => assert.ok(!room.closed.includes('gaming'), 'the way to the handle is open'));
  // Once the bathroom is open he is kept there as before.
  room.lantern.open = true;
  t.tick(30 * HZ);
  assert.ok(room.closed.includes('gaming'));
});
