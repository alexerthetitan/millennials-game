// M-040 B1: the wallpaper sheets of the stairwell floors.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { wallSheet } from '../shared/stairwell.ts';

test('M-040: wallpaper covers the walls of a box from inside, not its floor and ceiling, and tiles in metres', () => {
  const room = new THREE.BoxGeometry(4, 2.6, 3).translate(0, 1.3, 0).scale(-1, 1, 1);
  const sheet = wallSheet([room], .75, .5), at = sheet.getAttribute('position'), uv = sheet.getAttribute('uv');
  assert.equal(at.count, 4 * 6, 'four walls');
  assert.equal(Array.from({ length: at.count }, (_, i) => at.getX(i)).filter((x) => Math.abs(x - 1.996) < 1e-4).length, 6, 'just in front of the wall');
  const v = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
  assert.ok(Math.abs(Math.max(...v) - Math.min(...v) - 2.6 / .5) < 1e-3);
});
