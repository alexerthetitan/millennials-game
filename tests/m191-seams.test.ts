// Where M-190, M-191 and M-192 meet: a phone that goes silent in the scenes of his errands, and Sebi after the Santas' film.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readLayout } from '../server/layout.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { CHASE } from '../shared/chases.ts';
import { meddled } from './places.ts';
import { chaseOf } from '../shared/moment.ts';
import { ACTS, HZ, SNATCH } from '../shared/constants.ts';
import { landmarks, stairPoints } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));

test('a phone goes silent in the three scenes of his errands: each waits, then goes on to its end', () => {
  for (const [id, degrees, at] of [['slipper', 6, landmarks.patrol.kitchen], ['bath', 8, landmarks.patrol.bath], ['race', 12, { x: 6.3, z: 6.9 }]] as const) {
  const room = new Room('SEAM', Date.now, { ejects: true }) as any;
  room.join('p0', 'SEAM'); room.pick('p0', 'alex'); assert.ok(room.start().ok);
  room.rhythm = new Rhythm([id]);
  const alex = [...room.sessions.values()].find((s: any) => s.character === 'alex') as any, chase = () => chaseOf(room.moment?.view());
  let seq = 0, says = true; const warm = degrees;
  const tick = (k = 1) => { while (k--) { room.round.temperature = warm; if (says) room.input('p0', { x: 0, z: 0, yaw: alex.pose.yaw, seq: ++seq }); room.tick(); } };
  room.scares.on = false; tick(2);
    alex.pose = { ...at, yaw: 0 }; meddled(room, id, id === 'slipper' ? undefined : 'alex');
    for (let n = 0; n < 90 * HZ && !chase(); n++) tick();
    assert.equal(chase()?.id, id);
    says = false; tick(CHASE.silent + 2);
    const { part, at: since } = chase()!, into = room.round.elapsed - since;
    tick(2 * HZ);
    assert.equal(chase()?.part, part, id); assert.equal(room.round.elapsed - chase()!.at, into, id + ' waits');
    says = true;
    for (let n = 0; n < 90 * HZ && chase(); n++) tick();
    assert.equal(chase(), undefined, id + ' ends');
  }
});

test('after the Santas he is gone before floor 1, and there he is himself again', () => {
  const room = new Room('FEAST', Date.now, { ejects: true }) as any;
  room.join('p0', 'FEAST'); room.pick('p0', 'alex'); assert.ok(room.start().ok);
  room.rhythm = new Rhythm(['bookcase', 'stairs']);
  const alex = [...room.sessions.values()].find((s: any) => s.character === 'alex') as any; let seq = 0;
  const tick = (k = 1, each?: () => void) => { while (k--) { room.input('p0', { x: 0, z: 0, yaw: alex.pose.yaw, seq: ++seq }); room.tick(); each?.(); } };
  room.round.temperature = ACTS.horror; tick(2);
  alex.carrying = 'thermostat'; room.red = { ...room.red, thermostat: 'carried', opened: true };
  room.snatch('alex', []); tick(SNATCH.stillTicks + 5);
  assert.equal(room.climb.floor, 0);
  alex.pose = { ...stairPoints.arrive[0], yaw: 0 };
  room.santas = { tick: room.round.elapsed, by: 'alex', end: room.round.elapsed + 2 };
  let seen = false;
  for (let k = 0; k < 40 * HZ && !room.feast?.gone; k++) tick(1, () => { if (room.snapshot().sebi.feast) { seen = true; assert.ok(!room.gate, 'the way up is shut'); } });
  assert.ok(seen); assert.ok(room.feast.gone);
  assert.ok(room.snapshot().sebi.away && !room.snapshot().sebi.feast);
  room.arrive(1); tick(3 * HZ);
  const s = room.snapshot();
  assert.ok(s.sebi.away && !s.sebi.feast); assert.equal(s.stairs.kept, undefined); assert.equal(s.stairs.fell, undefined);
});
