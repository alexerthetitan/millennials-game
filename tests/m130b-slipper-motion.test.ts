// M-130b: the slipper's chase on filmed whole bodies: the clips are there, their hips stay clear of table and worktop, and the slipper flies fast and flat.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLIES, off, spots } from '../shared/act1/slipper.ts';
import { HZ } from '../shared/constants.ts';
import { furniture } from '../shared/level/apartment.ts';
import { distanceTo } from '../shared/level/motion.ts';
import { readClips } from '../shared/players/slaps.ts';
import { clips } from './clip-path.ts';

const WHO = ['alex', 'rada', 'marica', 'klax'] as const;
const load = async (who: string) => readClips(await clips(`shared/act1/moves/${who}.glb`));

test('every body has its filmed ways', async () => {
  const his = await load('sebi');
  for (const name of ['Swat', 'Hurl']) assert.ok(his.get(name)?.some((track) => track.bone === 'Hips' && track.what === 'position'), name);
  for (const who of WHO) { const theirs = await load(who); for (const name of ['Guard', 'Leap', 'Crouch', 'Fake', 'Dash']) assert.ok(theirs.get(name), `${who} ${name}`); }
});

test('hips stay clear of table and worktop on the way back and on the way past', async () => {
  const at = spots(), solid = furniture.filter((f) => ['kitchenTable', 'kitchenCounter'].includes(f.id));
  for (const who of WHO) {
    const theirs = await load(who);
    for (const [name, place, from, to] of [['Leap', at.leap, .42, 1.55], ['Dash', at.dash, .35, 1.8]] as const) {
      const hips = theirs.get(name)!.find((track) => track.bone === 'Hips' && track.what === 'position')!;
      for (let t = from; t <= to; t += .05) { const v = hips.at(t), p = off(place, -v[0], v[2]); for (const f of solid) assert.ok(distanceTo(p, f.box) > .1, `${who} ${name} ${t.toFixed(2)} ${f.id} ${distanceTo(p, f.box).toFixed(2)}`); }
    }
  }
});

test('it flies fast: 6 to 11 m a second from his hand to their head', () => {
  const at = spots(), hand = off(at.hurl, .6, 1.05), speed = Math.hypot(hand.x - at.corner.x, hand.z - at.corner.z) / (FLIES / HZ);
  assert.ok(speed > 6 && speed < 11, `${speed}`);
});
