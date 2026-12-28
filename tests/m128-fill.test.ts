import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStanding, falling, FILM_FILL } from '../shared/characters/light.ts';
import { points } from '../shared/characters/light-data.ts';

const spot = points.find((p) => p.room === 'kitchen')!, luma = (v: { x: number; y: number; z: number }) => .2126 * v.x + .7152 * v.y + .0722 * v.z;

test('M-128: in a dark room a film lights them softly from beside its camera, and leaves nothing behind', () => {
  const plain = createStanding(), filmed = createStanding(), lens = { x: spot.x, z: spot.z + 2 };
  plain.at('kitchen', spot.x, spot.z, true, 0);
  // (Yaw -π/2 looks along +x: to the camera's side at +turn.)
  filmed.at('kitchen', spot.x, spot.z, true, 0, lens, -Math.PI / 2);
  const more = (yaw: number) => luma(falling(filmed.rest, Math.sin(yaw), 0, Math.cos(yaw))) - luma(falling(plain.rest, Math.sin(yaw), 0, Math.cos(yaw)));
  assert.ok(more(FILM_FILL.turn) > .05, 'the side that faces it');
  assert.ok(more(FILM_FILL.turn) > more(FILM_FILL.turn - Math.PI / 2) * 2.5, 'the other side of a nose is darker');
  assert.ok(more(0) > .04, 'the side the camera sees is lit');
  filmed.at('kitchen', spot.x, spot.z, true, 0, lens, Math.PI / 2);
  assert.ok(more(-FILM_FILL.turn) > more(FILM_FILL.turn), 'they look the other way: so does the light');
  for (let i = 0; i < 100; i++) filmed.at('kitchen', spot.x, spot.z, true, 1 / 60, lens);
  assert.ok(luma(falling(filmed.rest, 0, 0, 1)) < .3, 'it does not pile up');
  filmed.at('kitchen', spot.x, spot.z, true, 1 / 60);
  assert.ok(Math.abs(luma(filmed.rest[0]) - luma(plain.rest[0])) < 1e-6, 'gone with the film');
});

test('M-128: none of it in a lit room', () => {
  const plain = createStanding(), filmed = createStanding();
  plain.at('kitchen', spot.x, spot.z, false, 0);
  filmed.at('kitchen', spot.x, spot.z, false, 0, { x: spot.x, z: spot.z + 2 });
  filmed.rest.forEach((v, i) => assert.ok(v.distanceTo(plain.rest[i]) < 1e-9));
});
