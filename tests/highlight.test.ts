import assert from 'node:assert/strict';
import test from 'node:test';
import { OUTLINE, outlineState, targetBounds } from '../shared/highlight.ts';
import { doors, rooms } from '../shared/level/apartment.ts';
import { nearby, targetInView } from '../shared/level/motion.ts';

const lit = { heating: false, dark: [] as never[] };

test('outline colours: thermostat and lights show on/off, doors and items are yellow', () => {
  assert.equal(outlineState('thermostat', 'sebi', { heating: true, dark: [] }), 'on');
  assert.equal(outlineState('thermostat', 'sebi', { heating: false, dark: [] }), 'off');
  assert.equal(outlineState('light', 'living', lit), 'on');
  assert.equal(outlineState('light', 'living', { heating: false, dark: ['living'] as never[] }), 'off');
  assert.equal(outlineState('light', 'kitchen', { heating: false, dark: ['living'] as never[] }), 'on', 'only that room is dark');
  for (const door of doors) assert.equal(outlineState('door', door.id, { heating: true, dark: [door.id] as never[] }), 'neutral');
  assert.equal(outlineState('item', 'any', lit), 'neutral');
  assert.equal(outlineState('hide', 'any', lit), 'neutral');
  assert.deepEqual(OUTLINE, { on: '#2fe37a', off: '#ff3348', neutral: '#ffd21f' });
  assert.equal(new Set(Object.values(OUTLINE)).size, 3);
});

test('every usable object has an outline box around it, reused between frames', () => {
  const thermostat = targetBounds('thermostat', 'sebi')!;
  assert.ok(thermostat.y < 1.33 && thermostat.y + thermostat.h > 1.33 + .24, 'wraps the thermostat body');
  for (const room of rooms) {
    const box = targetBounds('light', room.id)!;
    assert.ok(box.x < room.switch.x && box.x + box.w > room.switch.x && box.z < room.switch.z && box.z + box.d > room.switch.z);
    assert.ok(box.w >= .25 && box.y < 1.15 && box.y + box.h > 1.295, 'switch proxy is bigger than the 9 cm switch');
    assert.equal(targetBounds('light', room.id), box, 'same object, so the phone does not rebuild the outline');
  }
  for (const door of doors) {
    const box = targetBounds('door', door.id)!;
    assert.deepEqual([box.x, box.z, box.w, box.d, box.y, box.h], [door.box.x, door.box.z, door.box.w, door.box.d, 0, 2.08]);
  }
  assert.equal(targetBounds('light', 'nowhere' as never), undefined);
});

test('only an object in reach is outlined: the switch near the living door, nothing on the couch', () => {
  const facingEast = -Math.PI / 2;
  assert.deepEqual(targetInView({ x: 3.9, z: 3.75 }, facingEast, -.13), { kind: 'light', id: 'living', distance: targetInView({ x: 3.9, z: 3.75 }, facingEast, -.13)!.distance });
  assert.equal(targetInView({ x: 3.9, z: 4.1 }, facingEast, -.13)?.kind, 'door');
  assert.equal(targetInView({ x: 4.9, z: 9.98 }, facingEast, -.13)?.kind, 'thermostat');
  assert.equal(targetInView({ x: 1.77, z: 2.5 }, facingEast, -.13), undefined);
  assert.equal(targetInView({ x: 3.9, z: 3.75 }, Math.PI / 2, -.13), undefined, 'nothing behind the player');
  assert.deepEqual(nearby({ x: 1.77, z: 2.5 }), { light: undefined, door: undefined, thermostat: false });
});
