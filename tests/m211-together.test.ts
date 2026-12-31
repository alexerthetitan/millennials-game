// M-211: a scare lands on every screen in the same moment, and its hit is the loudest thing but Adiță's.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { planOf } from '../host/omens.ts';
import { Room } from '../server/room.ts';
import { HITS } from '../server/scares.ts';
import { SOUNDS } from '../shared/sound.ts';

const told = (omen: object, to?: string) => {
  const room = new Room('ALLX') as any;
  ['alex', 'rada', 'klax'].forEach((c, i) => { room.join('p' + i, 'ALLX'); room.pick('p' + i, c); });
  room.scares.take = () => [{ to, omen: { n: 1, step: 'hit', ...omen } }];
  return room.takeOmens().map((o: any) => [o.to ?? 'tv', o.omen.step, o.omen.room]);
};

test('one phone has it, the TV shows his face, the friends hear it: in one go', () => {
  assert.deepEqual(told({ scare: 'hiding', spot: 'livingWardrobe', variant: 'eye' }, 'alex'), [['p0', 'hit', 'living'].slice(0, 2).concat([undefined as any]), ['tv', 'hit', 'living'], ['p1', 'near', undefined], ['p2', 'near', undefined]]);
  assert.deepEqual(told({ scare: 'mirror', room: 'bathroom', variant: 'behind' }, 'rada').map((o: any) => o.slice(0, 2)), [['p1', 'hit'], ['tv', 'hit'], ['p0', 'near'], ['p2', 'near']]);
  assert.deepEqual(told({ scare: 'caught', variant: 'grab' }, 'klax').map((o: any) => o.slice(0, 2)), [['p2', 'hit'], ['tv', 'near'], ['p0', 'near'], ['p1', 'near']]);
  assert.deepEqual(told({ scare: 'tv', room: 'hall', variant: 'full' }).map((o: any) => o.slice(0, 2)), [['tv', 'hit'], ['p0', 'near'], ['p1', 'near'], ['p2', 'near']]);
  assert.deepEqual(told({ scare: 'hiding', spot: 'livingWardrobe', step: 'build' }, 'alex').length, 1, 'nobody else is told that something is coming');
});

test('the hits: as loud as each other, 1 dB and more under Adiță, nothing shrill; no snow before his face', () => {
  const list = JSON.parse(readFileSync('tests/sounds-measured.json', 'utf8')), loud = (path: string) => list[path].loud, adita = loud('shared/adita/audio/S01_scare_hit.m4a');
  const strikes = Object.values(SOUNDS).filter((s: any) => s.strike) as any[];
  assert.equal(strikes.length, 4);
  for (const { file } of strikes) { const db = loud(file.slice(file.indexOf('shared/'))); assert.ok(db <= adita - 1 && db > -5.5, `${file} ${db}`); }
  for (const variant of HITS.tv) { const plan = planOf(variant), i = plan.findIndex((p) => p.shot === 'lens'); assert.notEqual(plan[i - 1]?.shot, 'snow'); }
});
