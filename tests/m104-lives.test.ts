import assert from 'node:assert/strict';
import test from 'node:test';
import { Lockup } from '../server/lockup.ts';
import { radiatorCount, windowCount } from '../shared/goal.ts';
import { heaters, stairPoints } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';
import { heartsOf, livesGone } from '../shared/lives.ts';

test('a heart for every catch until the last: the last one left is the one that kills', () => {
  const jail = new Lockup(), hearts = () => heartsOf({ lives: jail.lives('alex', false, false) }).join(' ');
  assert.equal(hearts(), 'full full full');
  for (const [locked, free] of [['full risk lost', 'full full lost'], ['full lost lost', 'full lost lost']]) {
    assert.equal(jail.doomed('alex'), false);
    jail.close(['alex'], 'alex', 0, 100);
    assert.equal(hearts(), locked);
    assert.equal(jail.lives('alex', false, false).now, 1, 'locked in: the clock or the next catch is the end');
    jail.release(['alex'], 0);
    assert.equal(hearts(), free);
    assert.equal(jail.doomed('alex'), jail.lives('alex', false, false).now === 1);
  }
});

test('alone there is one more, until it is used', () => {
  const jail = new Lockup(), hearts = (chance: boolean) => heartsOf({ lives: jail.lives('alex', true, chance) }).join(' ');
  assert.equal(hearts(true), 'full full full full');
  jail.close(['alex'], 'alex', 0, 100);
  assert.equal(hearts(true), 'full full risk lost');
  assert.equal(hearts(false), 'full risk lost lost', 'forgiven');
});

test('no hearts before 16 °C, nor for a ghost', () => assert.deepEqual(heartsOf({}), []));

test('the TV: a face is a third greyer for each life, all grey for a ghost', () => {
  assert.equal(livesGone({}), 0);
  assert.deepEqual([3, 2, 1].map((left) => Math.round(100 * livesGone({ lives: { now: 1, left, of: 3 } }))), [0, 33, 67]);
  assert.equal(livesGone({ ghost: true }), 1);
});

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
