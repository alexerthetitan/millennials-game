// M-148: light and shadows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIGHT, setLighting } from '../shared/level/lighting.ts';
import { createShafts, panes, SHAFTS } from '../shared/shafts.ts';

test('each step can stay out alone', () => {
  setLighting('-haze');
  assert.equal(LIGHT.haze.value, 0);
  setLighting('none');
  assert.ok(Object.values(LIGHT).every((step) => step.value === 0));
  setLighting('all');
  assert.ok(Object.values(LIGHT).every((step) => step.value === 1));
});

test("by day the windows' light is hardly there with the window behind the eye, at night as it was", () => {
  const shafts = createShafts(true);
  shafts.show(false, 1);
  assert.equal(shafts.air.away, SHAFTS.day.away);
  shafts.show(true, 1);
  assert.equal(shafts.air.away, 1);
  setLighting('-haze');
  shafts.show(false, 1);
  assert.equal(shafts.air.away, 1);
  setLighting('all');
  shafts.air.travel.forEach((way, i) => assert.ok(Math.sign(way.x) === panes[i].inward && way.y < 0));
  shafts.dispose();
});
