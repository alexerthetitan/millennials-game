// M-191: before 14 °C every scene begins where he has just meddled with the heating: he does it on his feet, somebody goes to undo it, and there he is.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readLayout } from '../server/layout.ts';
import { route } from '../server/navigation.ts';
import { Moments } from '../server/moments.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { HZ } from '../shared/constants.ts';
import { landmarks, mountPoint, roomAt, radiators, windows, heaters, type Point, type RoomId } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, mountStand, windowInReach } from '../shared/level/motion.ts';
import { radiatorStand } from '../server/navigation.ts';
import { chaseOf } from '../shared/moment.ts';
import { RHYTHM } from '../shared/rhythm.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
const ALL = ['alex', 'rada', 'marica', 'klax'], far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const windowAt = windows.find((w) => w.room === 'kitchen')!.box;
/** `n` of them at `temperature`, only `story` still to come. They stand in the gaming room until told. */
function game(n: number, story: string[], temperature: number, open: RoomId[] = [...radiators]) {
  const room = new Room('AUD2', Date.now, { ejects: true }) as any, names = ALL.slice(0, n);
  names.forEach((c, i) => { room.join('p' + i, 'AUD2'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  // M-200: nobody comes to help.
  room.friends.help = () => undefined;
  room.rhythm = new Rhythm(story as never);
  room.scares.on = false; room.moments = new Moments();
  const who = (c: string) => [...room.sessions.values()].find((s: any) => s.character === c) as any;
  names.forEach((c, i) => { who(c).pose = { x: 3.2 + i * .4, z: 9.9, yaw: 0 }; });
  room.round.temperature = temperature; room.open = [...open];
  const going = new Map<string, Point>(), looks = new Map<string, Point>(), holds = new Set<string>();
  let seq = 0, jump = 0, was: Point | undefined;
  const tick = (k = 1) => { while (k--) {
    names.forEach((c, i) => {
      const s = who(c), to = going.get(c), at = looks.get(c);
      let x = 0, z = 0;
      if (to && far(s.pose, to) > .1) {
        const next = route(s.pose, to).find((p) => far(p, s.pose) > .08) ?? to, d = far(next, s.pose) || 1, slow = Math.min(1, far(s.pose, to) * 3);
        x = (next.x - s.pose.x) / d * slow; z = (next.z - s.pose.z) / d * slow;
        for (const id of room.closed) if (id !== 'bath' || roomAt(s.pose) !== 'bath') room.closed = room.closed.filter((q: string) => q !== id);
      }
      const yaw = at && !(x || z) ? Math.atan2(-(at.x - s.pose.x), -(at.z - s.pose.z)) : x || z ? Math.atan2(-x, -z) : s.pose.yaw;
      room.input('p' + i, { x, z, yaw, seq: ++seq, hold: holds.has(c) });
    });
    room.tick();
    const he = room.sebi.snapshot();
    if (was && !room.moment) jump = Math.max(jump, far(was, he));
    was = room.moment ? undefined : { x: he.x, z: he.z };
  } };
  const until = (done: () => boolean, s: number, what: string) => { let k = 0; for (; !done(); k++) { assert.ok(k < s * HZ, what); tick(); } return k / HZ; };
  return { room, names, who, tick, until, going, looks, holds, jumped: () => jump, chase: () => chaseOf(room.moment?.view())?.id, he: () => room.sebi.snapshot() };
}
type Game = ReturnType<typeof game>;
const sees = (t: Game, c: string, box: { x: number; z: number; w: number; d: number }) => { const p = t.who(c).pose; t.looks.set(c, { x: Math.max(box.x, Math.min(box.x + box.w, p.x)), z: Math.max(box.z, Math.min(box.z + box.d, p.z)) }); };
/** Free floor from where the kitchen's window can be reached. */
const windowStand = () => {
  const spots = Array.from({ length: 900 }, (_, i) => ({ x: 9 + i % 30 * .12, z: 5 + Math.floor(i / 30) * .1 })).filter((p) => roomAt(p) === 'kitchen' && !blocked(p, []) && windowInReach(p, ['kitchen']) && route(landmarks.patrol.kitchen, p).length);
  const to = { x: windowAt.x, z: windowAt.z + windowAt.d / 2 };
  return spots.sort((a, b) => far(a, to) - far(b, to))[0];
};

for (const n of [1, 4]) {
  test(`the kitchen, ${n} playing: he opens its window and shuts its radiator; undone, the scene is there at once`, () => {
    const t = game(n, ['slipper'], 5.9), { room } = t;
    t.tick(HZ);
    assert.ok(!room.errand, 'not before 6 °C');
    room.round.temperature = 6;
    const took = t.until(() => room.errand?.set, 45, 'he goes there');
    assert.ok(room.windows.includes('kitchen') && !room.open.includes('kitchen'));
    assert.equal(room.snapshot().quest, 'draught');
    t.tick(5 * HZ);
    assert.equal(t.chase(), undefined);
    t.going.set('alex', windowStand());
    t.until(() => roomAt(t.who('alex').pose) === 'kitchen', 15, 'they come in');
    const began = room.round.elapsed;
    t.until(() => far(t.who('alex').pose, windowStand()) < .15, 10, 'at the window');
    sees(t, 'alex', windowAt); t.tick(2);
    room.use('p0', { kind: 'window', yaw: t.who('alex').pose.yaw });
    t.tick(); assert.ok(!room.windows.includes('kitchen'), 'shut');
    assert.equal(t.chase(), undefined, 'the radiator is still off');
    t.going.set('alex', radiatorStand('kitchen'));
    t.until(() => far(t.who('alex').pose, radiatorStand('kitchen')) < .15, 10, 'at the radiator');
    sees(t, 'alex', heaters.find((h) => h.room === 'kitchen')!.box); t.holds.add('alex');
    t.until(() => room.open.includes('kitchen'), 5, 'it turns');
    t.holds.clear(); t.going.clear();
    const waited = t.until(() => t.chase() === 'slipper', 5, 'the scene, at most 5 s later');
    assert.ok(t.jumped() < .3, 'on his feet all the way: ' + t.jumped());
    console.log(`slipper ${n}: errand ${took.toFixed(1)} s, from the door ${((room.round.elapsed - began) / HZ).toFixed(1)} s, after the last thing ${waited.toFixed(1)} s`);
  });

  for (const [id, where, from] of [['bath', 'bath', 8], ['race', 'hall', 12]] as const) test(`${id}, ${n} playing: he takes the thermostat from his room; whoever takes it down there has the scene, then hangs it back`, () => {
    const t = game(n, [id], from - .1), { room } = t;
    room.water.set('bathtub', 0);
    t.tick(HZ);
    assert.equal(room.stat.room, 'sebi');
    room.round.temperature = from;
    const took = t.until(() => room.errand?.set, 90, 'he does it');
    assert.deepEqual([room.stat.room, room.stat.loose, room.stat.on], [where, true, false]);
    if (id === 'bath') assert.ok(!room.open.includes('bath') && !room.water.size && room.dark.includes('bath'));
    else assert.ok(!room.open.includes('living'));
    assert.equal(room.snapshot().quest, id === 'bath' ? 'gone' : 'again');
    const [heat] = [room.round.temperature]; t.tick(8 * HZ);
    assert.ok(room.round.temperature <= heat, 'it does not heat');
    const stand = mountStand(where);
    t.going.set('alex', stand);
    t.until(() => roomAt(t.who('alex').pose) === where, 25, 'they come');
    const began = room.round.elapsed;
    t.until(() => t.chase() === id || far(t.who('alex').pose, stand) < .15 || room.cue?.leads, 15, 'at the wall');
    t.looks.set('alex', mountPoint(where)); t.holds.add('alex');
    const waited = t.until(() => t.chase() === id, 6, 'the scene');
    t.holds.clear(); t.going.clear(); t.looks.clear();
    assert.equal(t.who('alex').carrying, 'thermostat');
    assert.equal(room.stat.by, 'alex');
    assert.ok(t.jumped() < .3, 'on his feet: ' + t.jumped());
    console.log(`${id} ${n}: errand ${took.toFixed(1)} s, from the door ${((room.round.elapsed - began) / HZ).toFixed(1)} s, from the hold ${waited.toFixed(1)} s`);
    if (id === 'race') assert.ok(!room.open.includes('living'), 'cold when they come to it');
    t.until(() => !room.moment, 60, 'it ends');
    // (They pressed nothing in it: he has them for a talk, and it lies where they were. Then they bring it home.)
    assert.equal(room.snapshot().quest, 'back');
    t.until(() => {
      const me = t.who('alex'), { at, by } = room.stat, to = by ? landmarks.thermostat : at;
      if (room.stat.on) return true;
      if (to) { t.going.set('alex', to); t.looks.set('alex', by ? mountPoint('sebi') : at); }
      if (to && far(me.pose, to) < .15) room.use('p0', { kind: by ? 'hang' : 'take', yaw: me.pose.yaw, id: by ? 'sebi' : 'thermostat' });
      return false;
    }, 90, 'home with it');
    assert.deepEqual([room.stat.room, room.stat.on, room.stat.by, t.who('alex').carrying], ['sebi', true, undefined, undefined]);
    assert.ok(!room.rhythm.waits(id));
  });
}

test('left alone, a step stays open; the thermostat hung back without the scene is taken once more', () => {
  const t = game(1, ['bath'], 8), { room } = t;
  t.until(() => room.errand?.set, 90, 'he does it');
  t.tick(60 * HZ);
  assert.equal(room.snapshot().quest, 'bath', 'after a while the goal says where');
  assert.ok(room.errand.set && room.rhythm.waits('bath'));
  room.stat = { room: 'sebi', on: true, tape: 0, carried: false };
  t.tick();
  assert.ok(!room.errand?.set);
  t.until(() => room.errand?.set, 90, 'again');
});

test('the thermostat is not lost: gone with a phone it lies on free floor, anybody takes it, and at 16 °C it is home', () => {
  const t = game(2, ['bath'], 8), { room } = t;
  room.errand = undefined; room.rhythm = new Rhythm([]);
  t.who('alex').carrying = 'thermostat'; room.stat = { room: 'bath', on: false, tape: 0, carried: false, by: 'alex' };
  t.tick(); room.quit('p0'); t.tick();
  assert.ok(room.stat.at && !room.stat.by);
  assert.equal(room.snapshot().quest, 'floor');
  t.who('rada').pose = { x: room.stat.at.x, z: room.stat.at.z + .5, yaw: 0 };
  room.use('p1', { kind: 'take', yaw: 0, id: 'thermostat' }); t.tick();
  assert.equal(room.stat.by, 'rada');
  room.flip();
  assert.deepEqual([room.stat.room, room.stat.by, t.who('rada').carrying], ['sebi', undefined, undefined]);
});

for (const [n, least, most] of [[1, 4, 7], [4, 7, 11]] as const) test(`chores, ${n} playing: a radiator now and then, never the last, never one they stand at, all over the flat`, () => {
  const t = game(n, [], 13), { room } = t, shut: RoomId[] = [];
  room.rhythm = new Rhythm([]);
  t.who('alex').pose = { ...radiatorStand('living'), yaw: 0 };
  let before: RoomId[] = [...room.open], fewest = 9;
  for (let k = 0; k < 10 * 60 * HZ; k++) {
    room.round.temperature = 13; room.scares.on = false;
    // (Nobody is taken away for a talk.)
    room.sebi.spare(ALL, room.round.elapsed + HZ);
    t.tick();
    for (const r of before) if (!room.open.includes(r)) shut.push(r);
    fewest = Math.min(fewest, room.open.length);
    // Somebody turns it on again half a minute later.
    if (k % (30 * HZ) === 0) room.open = [...radiators];
    before = [...room.open];
  }
  console.log(`chores ${n}: ${shut.length} in 10 min: ${shut.join(' ')}`);
  assert.ok(shut.length >= least && shut.length <= most, String(shut.length));
  assert.ok(new Set(shut).size >= Math.min(4, shut.length) && fewest >= RHYTHM.chores.leaves);
  assert.ok(!shut.includes('living'));
});

test('the bill: everything is on and they keep out of his way; he gives them work instead of walking after them for good', () => {
  const t = game(1, ['bill'], 3), { room } = t, me = t.who('alex');
  let shut = false;
  for (let n = 0; n < 240 * HZ && !shut; n++) {
    room.round.temperature = 3;
    const he = t.he();
    if (roomAt(he) === roomAt(me.pose) || far(he, me.pose) < 3.5) me.pose = { ...[landmarks.patrol.gaming, landmarks.patrol.living, landmarks.patrol.sebi].sort((a, b) => far(b, he) - far(a, he))[0], yaw: 0 };
    t.tick();
    shut = room.open.length < radiators.length;
  }
  assert.ok(shut);
});
