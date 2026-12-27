// M-148: light and shadows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIGHT, setLighting } from '../shared/level/lighting.ts';
import * as THREE from 'three';
import { CAST, panes, reaches, roomCast } from '../shared/level/cast.ts';
import { KELVIN, kelvin } from '../shared/level/kelvin.ts';
import { filmLight, glow, MONTAGE, roomScreen } from '../shared/level/screens.ts';
import { SEBI_TV } from '../shared/constants.ts';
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

test('a TV gives its room the light of its film, and none when it is off', () => {
  const mesh = new THREE.Object3D(), living = roomScreen('living');
  mesh.position.set(1, 2, 3); mesh.rotation.y = Math.PI; mesh.updateMatrixWorld();
  glow('living', mesh, 1, .6, 1, 2);
  assert.ok(living.light.value.b > 0 && living.way.value.z < -.99 && living.at.value.x === 1 && Math.abs(living.area.value - .6) < 1e-6);
  assert.equal(roomScreen('sebi').light.value.b, 0);
  glow('living', mesh, 1, .6, undefined);
  assert.equal(living.light.value.r, 0);
  SEBI_TV.clips.forEach((length, clip) => assert.ok(filmLight(clip, length + 5).b >= 0));
  assert.ok(filmLight(MONTAGE, 20).r >= 0);
});

test("the lamps' colours come from one table and stay as warm as they were", () => {
  const was = { living: '#ffc48a', hall: '#ffcc90', kitchen: '#ffd2a0', bath: '#ffe4c8', bath2: '#fff0dc' };
  for (const [room, hex] of Object.entries(was)) {
    const now = new THREE.Color(kelvin(KELVIN[room as keyof typeof was])), then = new THREE.Color(hex);
    assert.ok(Math.abs(now.g - then.g) < .05 && Math.abs(now.b - then.b) < .06, room);
  }
});
