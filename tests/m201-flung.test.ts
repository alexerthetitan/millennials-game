// M-201: once in the story he has gone, it is quiet, and he tears somebody out of their hiding place: no catch, a head start, and that place is shut.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fling, places, wayOut } from '../server/flung.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';
import { ACTS, HZ, SCARES } from '../shared/constants.ts';
import { landmarks } from '../shared/level/apartment.ts';
import { hideSpots } from '../shared/level/motion.ts';
import { useLayout } from '../shared/level/layout.ts';
import { spotRoom, standSpot } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { FLING } from '../shared/players/fling.ts';
import { through } from './burst.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));

function visit({ friends = [] as string[], hid = 1, exit = undefined as number | undefined, spot = 'livingWardrobe', upset = undefined as ((room: any) => void) | undefined } = {}) {
  const names = ['alex', ...friends], room = new Room('TORN') as any;
  names.forEach((c, i) => { room.join('p' + i, 'TORN'); room.pick('p' + i, c); });
  room.start();
  room.round.temperature = ACTS.horror;
  room.tick();
  const of = (c: string) => [...room.sessions.values()].find((s: any) => s.character === c) as any, alex = of('alex');
  room.red = { ...room.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  alex.pose = { ...redPoints.entry, yaw: 0 };
  alex.carrying = 'thermostat';
  room.leave(alex, false);
  through(room);
  room.moments.last = -Infinity;
  room.arrive(1);
  room.scares.hid = hid;
  const hide = (c: string, at: string) => { of(c).pose = { ...standSpot(at, landmarks.patrol[spotRoom.get(at)!]), yaw: 0 }; room.hide('p' + names.indexOf(c), at); assert.equal(of(c).hidden, at); };
  hide('alex', spot);
  alex.carrying = 'thermostat';
  friends.forEach((c) => { of(c).pose = { ...standSpot(spot, landmarks.patrol[spotRoom.get(spot)!]), yaw: 0 }; });
  let seq = 0, quiet: number | undefined, hit: number | undefined, out: number | undefined, freed: number | undefined, chased: number | undefined, still: { x: number; z: number } | undefined, away = false, taken = 0, kept: string | undefined;
  for (let n = 0; n < 150 * HZ && chased === undefined; n++) {
    names.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: of(c).pose.yaw, seq: ++seq, breath: true }));
    if (room.sebi.sweep && !room.sebi.sweep.over) room.sebi.sweep.checks = 9;
    for (const c of room.scares.clock) c.tick = Math.min(c.tick, room.round.elapsed - 40 * HZ);
    const was = room.snapshot();
    if (room.scares.build?.end < Infinity) quiet ??= was.tick;
    if (exit !== undefined && quiet !== undefined && was.tick === quiet + exit) room.hide('p0', null);
    // (Whatever he does with them on his way out, they are back beside it.)
    friends.forEach((c) => { of(c).pose = { ...standSpot(spot, landmarks.patrol[spotRoom.get(spot)!]), yaw: 0 }; });
    if (upset && hit !== undefined && out === undefined) upset(room);
    room.tick();
    const now = room.snapshot(), me = now.players.find((p: any) => p.character === 'alex');
    if (room.scares.hits.some((h: any) => h.id === 'hiding')) hit ??= now.tick;
    if (now.sebi.flung && out === undefined) { out = now.tick; away = !!was.sebi.away; }
    if (out !== undefined && !me.held && freed === undefined) { freed = now.tick; still = { x: now.sebi.x, z: now.sebi.z }; }
    if (chased === undefined && now.sebi.target !== 'alex') { taken = room.catches.size; kept = alex.carrying; }
    if (freed !== undefined && now.sebi.target === 'alex') chased = now.tick;
    if (quiet !== undefined && !alex.hidden && out === undefined) break;
    if (quiet !== undefined && hit === undefined && now.tick > quiet + 12 * HZ) break;
  }
  return { room, alex, quiet, hit, out, freed, chased, still, away, taken, kept };
}

test('there is floor for it before every hiding place, and it stays in the room', () => {
  for (const { id } of hideSpots) {
    const it = fling('alex', id, [], 0);
    assert.ok(it, id);
    assert.ok(Math.hypot(places(it.strike, 0).theirs.x - places(it.strike, 1.2).theirs.x, places(it.strike, 0).theirs.z - places(it.strike, 1.2).theirs.z) > .8);
  }
  assert.equal(wayOut('nowhere', []), undefined);
});

test('he has gone, the quiet, the hit, out; a head start; then he is after them; no catch, and the place rests', () => {
  const { room, alex, quiet, hit, out, freed, chased, away, taken, kept } = visit();
  assert.ok(quiet && hit && out && freed && chased, JSON.stringify({ quiet, hit, out, freed, chased }));
  assert.ok(hit - quiet >= SCARES.silence[0]);
  assert.equal(out - hit, FLING.after);
  assert.ok(away, 'he was out of the flat');
  assert.ok(Math.abs(freed - out - FLING.out) <= 1);
  assert.ok(chased - freed >= FLING.stands - 1);
  assert.equal(taken, 0);
  assert.ok(!alex.ghost && kept === 'thermostat');
  assert.ok(room.placeShut('livingWardrobe'));
  assert.equal(room.scares.hits.filter((h: any) => h.id === 'hiding').length, 1);
});

test('EXIT in the quiet is the moment; too soon and they are simply out, and it is kept for later', () => {
  const on = visit({ exit: SCARES.hush + 5 });
  assert.ok(on.hit && on.out);
  assert.ok(on.hit - on.quiet! <= SCARES.hush + 8);
  const early = visit({ exit: 5 });
  assert.equal(early.hit, undefined);
  assert.equal(early.alex.hidden, undefined);
});

test('not at the first hiding of the story, nor before a friend in the room', () => {
  assert.equal(visit({ hid: 0 }).hit, undefined);
  // (Unless he has made a ghost of that friend meanwhile: then the one who hides is alone.)
  const { room, hit } = visit({ friends: ['rada'] });
  assert.ok(hit === undefined || [...room.sessions.values()].some((s: any) => s.ghost));
});

test('the phone drops between the hit and his hand: nothing happens, and it is still to come', () => {
  const { room, hit, out } = visit({ upset: (r) => { r.disconnect('p0'); } });
  assert.ok(hit);
  assert.equal(out, undefined);
  assert.equal(room.scares.hits.filter((h: any) => h.id === 'hiding').length, 0);
});
