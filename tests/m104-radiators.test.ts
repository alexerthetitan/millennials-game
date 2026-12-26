import assert from 'node:assert/strict';
import test from 'node:test';
import { radiatorCount, windowCount } from '../shared/goal.ts';
import { heaters, stairPoints } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';

test('radiators count in our own flat only: no USE and no number anywhere else', () => {
  const b = heaters.find((h) => h.room === 'living')!.box, middle = { x: b.x + b.w / 2, z: b.z + b.d / 2 };
  const spots = [[0, .7], [0, -.7], [.7, 0], [-.7, 0]].map(([x, z]) => ({ x: middle.x + x, z: middle.z + z, yaw: Math.atan2(x, z) }));
  const usable = (floor?: number) => spots.some((at) => allTargets(at, at.yaw, { act: 3, heat: { open: [], thermostat: { room: 'sebi', on: true } },
    ...(floor === undefined ? {} : { stairs: { floor, gate: false } }) } as any).some((t) => t.kind === 'radiator'));
  for (const floor of [undefined, 0, HOME]) assert.ok(usable(floor), 'at home ' + floor);
  for (let floor = 1; floor <= TOP; floor++) assert.equal(usable(floor), false, 'floor ' + floor);
  const state = (floor: number): any => ({ heat: { open: ['living'] }, windows: ['living'], stairs: { floor },
    players: [{ character: 'alex', ...middle }, { character: 'rada', ...stairPoints.arrive[0] }] });
  const says = (floor: number, me?: 'alex' | 'rada') => radiatorCount(state(floor), me) + windowCount(state(floor), me);
  assert.match(says(0, 'alex'), /Calorifere.*Geamuri/, 'still in the flat');
  assert.equal(says(0, 'rada'), '', 'on the landing');
  for (let floor = 1; floor <= TOP; floor++) assert.equal(says(floor, 'alex') + says(floor, 'rada') + says(floor), '');
  assert.match(says(HOME, 'rada'), /Calorifere/);
});
