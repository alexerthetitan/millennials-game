import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openLeaves } from '../shared/level/swing.ts';
import { createAside } from '../shared/players/catching.ts';

test('he walks past an open leaf with room for his shoulder, without a jump', () => {
  const leaf = openLeaves.get('bath')!, edge = leaf.x + leaf.w, far = (x: number) => x - edge, aside = createAside();
  let last: { x: number; z: number } | undefined, least = Infinity;
  for (let i = 0; i <= 90; i++) {
    const at = { x: edge + .19, z: leaf.z + leaf.d + 1 - i * .03, yaw: 0 }, by = aside(at, [], [], i * 1000 / 30);
    if (last) assert.ok(Math.hypot(by.x - last.x, by.z - last.z) < .06, `a step of ${Math.hypot(by.x - last.x, by.z - last.z)}`);
    last = { x: by.x, z: by.z };
    if (at.z + by.z < leaf.z + leaf.d - .15 && at.z + by.z > leaf.z + .15) least = Math.min(least, far(at.x + by.x));
  }
  assert.ok(least > .27, `${least}`);
  // Shut, or already placed by a slap: he is where he stands.
  assert.equal(createAside()({ x: edge + .19, z: leaf.z + .4, yaw: 0 }, ['bath'], [], 0).x, 0);
  assert.equal(createAside()({ x: edge + .19, z: leaf.z + .4, yaw: 0 }, [], [{ free: 0, sebi: { clip: [], t: 0, weight: 1, x: 0, z: 0, turn: 0 } }], 0).x, 0);
  // His scratch stands where he stands: he keeps the room.
  assert.ok(createAside()({ x: edge + .19, z: leaf.z + .4, yaw: 0 }, [], [{ free: 1, sebi: { clip: [], t: 0, weight: 1, x: 0, z: 0, turn: 0 } }], 0).x > .1);
});
