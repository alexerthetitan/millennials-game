// M-146: where the windows' light stands, and the torch that hangs back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { balconyDoorway } from '../shared/level/apartment.ts';
import { TORCH_AIM } from '../shared/level/look.ts';
import { createDust } from '../shared/dust.ts';
import { panes } from '../shared/level/cast.ts';
import { createShafts, inShaft } from '../shared/shafts.ts';

const of = (room: string) => panes.find((p) => p.room === room)!;

test("the light of the balcony's window does not come through the wall into Sebi's room", () => {
  const p = of('sebi'), y = (p.sill + p.top) / 2, z = (p.z0 + p.z1) / 2;
  assert.ok(inShaft(p, p.x + p.inward * .2, y - .1, z) > 0);
  for (let x = balconyDoorway.x; x < balconyDoorway.x + 3; x += .1) for (let h = 0; h < 2.6; h += .2) assert.equal(inShaft(p, x, h, z), 0);
});

test("the kitchen's light is weaker behind its blind, and none is left for a scene of its own", () => {
  const shafts = createShafts(true), kitchen = panes.indexOf(of('kitchen'));
  shafts.show(false, 1, undefined, 0);
  const down = shafts.air.level[kitchen];
  shafts.show(false, 1, undefined, 1);
  assert.ok(down > 0 && down < shafts.air.level[kitchen]);
  shafts.show(false, 1, new Set());
  assert.ok(shafts.air.level.every((l) => l === 0));
  shafts.dispose();
});

test('the torch hangs back after a turn, comes again, and does not swing after a cut', () => {
  const dust = createDust(), eye = { x: 0, y: 1.53, z: 0 };
  dust.look(eye, 0, 0, 1, true, 0, false);
  dust.look(eye, .2, 0, 1, true, 16, false);
  assert.ok(TORCH_AIM.value.x > .05);
  for (let t = 32; t < 700; t += 16) dust.look(eye, .2, 0, 1, true, t, false);
  assert.ok(Math.abs(TORCH_AIM.value.x) < .002);
  dust.look(eye, 2, 0, 1, true, 716, false);
  assert.equal(TORCH_AIM.value.x, 0);
  dust.look(eye, 2, 0, 0, false, 732, false);
  assert.equal(dust.mesh.visible, false);
  dust.dispose();
});
