// M-148: light and shadows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIGHT, setLighting } from '../shared/level/lighting.ts';
import * as THREE from 'three';
import { CAST, panes, reaches, roomCast } from '../shared/level/cast.ts';
import { createShafts, SHAFTS } from '../shared/shafts.ts';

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

test("the windows' light falls into the room, on the floor and not beside the window", () => {
  for (const p of panes) {
    const z = (p.z0 + p.z1) / 2, middle = (p.sill + p.top) / 2, along = middle * p.reach / p.fall;
    assert.equal(reaches(p.room, new THREE.Vector3(p.x + p.inward * along, 0, z)), 1);
    assert.equal(reaches(p.room, new THREE.Vector3(p.x + p.inward * .2, 0, z)), 0);
    assert.equal(reaches(p.room, new THREE.Vector3(p.x + p.inward * along, 0, p.z1 + .3)), 0);
  }
  assert.equal(reaches('hall', new THREE.Vector3(6, 0, 6)), 0);
});

test("its strength is a room's own, weaker behind the kitchen's blind, none in a scene of its own", () => {
  const shafts = createShafts(true), light = (room: 'living' | 'kitchen' | 'hall') => roomCast(room).light.value.b;
  shafts.show(true, 1);
  assert.ok(light('living') > 0 && light('living') < CAST.night.level && light('kitchen') < light('living') && light('hall') === 0);
  shafts.show(true, 1, new Set(['living']));
  assert.ok(light('living') > 0 && light('kitchen') === 0);
  shafts.show(true, 1, new Set());
  assert.equal(light('living'), 0);
  shafts.dispose();
});
