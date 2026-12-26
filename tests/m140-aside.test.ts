import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offWall } from '../shared/level/ear.ts';
import { openLeaves } from '../shared/level/swing.ts';
import { createAside, freeOf } from '../shared/players/catching.ts';

test('he walks past an open leaf with room for his shoulder, without a jump', () => {
  const leaf = openLeaves.get('bath')!, edge = leaf.x + leaf.w, far = (x: number) => x - edge, aside = createAside();
  let last: { x: number; z: number } | undefined, least = Infinity;
  for (let i = 0; i <= 90; i++) {
    const at = { x: edge + .19, z: leaf.z + leaf.d + 1 - i * .03, yaw: 0 }, by = aside(at, [], i * 1000 / 30);
    if (last) assert.ok(Math.hypot(by.x - last.x, by.z - last.z) < .06, `a step of ${Math.hypot(by.x - last.x, by.z - last.z)}`);
    last = { x: by.x, z: by.z };
    if (at.z + by.z < leaf.z + leaf.d - .15 && at.z + by.z > leaf.z + .15) least = Math.min(least, far(at.x + by.x));
  }
  assert.ok(least > .27, `${least}`);
  // Shut, or already placed by a slap: he is where he stands.
  assert.equal(createAside()({ x: edge + .19, z: leaf.z + .4, yaw: 0 }, ['bath'], 0).x, 0);
  assert.equal(freeOf([undefined, { free: 0, sebi: { clip: [], t: 0, weight: 1, x: 0, z: 0, turn: 0 } }]), 0);
  // His scratch stands where he stands: he keeps the room.
  assert.equal(freeOf([{ free: 1, sebi: { clip: [], t: 0, weight: 1, x: 0, z: 0, turn: 0 } }]), 1);
  // A door opens right beside him while he stands: he makes room gently.
  const door = createAside(), at = { x: edge + .19, z: leaf.z + .4, yaw: 0 };
  let before = door(at, ['bath'], 0).x, quickest = 0;
  for (let i = 1; i <= 30; i++) { const x = door(at, [], i * 1000 / 30).x; quickest = Math.max(quickest, Math.abs(x - before)); before = x; }
  assert.ok(before > .1 && quickest < .025, `${before} ${quickest}`);
});

test('as he walks somebody out along a wall his arm to their ear is not in it', () => {
  // The hall's wall on his right (x 6.636), where he walks 24 cm from it.
  const wall = 6.636, twist = .79;
  for (const [turned, share] of [[0, 1], [twist, .9], [twist, .3]] as const) {
    const at = { x: 6.4, z: 7.8 }, yaw = 0 - turned, by = offWall(at, yaw, share, []);
    for (const [right, back] of [[.29, .165], [.53, .13]]) {
      const x = at.x + by.x + (Math.cos(yaw) * right + Math.sin(yaw) * back) * share;
      assert.ok(x < wall - .07 || Math.hypot(by.x, by.z) > .29, `${turned} ${share}: ${x}`);
    }
  }
  // In the middle of a room: where he is.
  assert.deepEqual(offWall({ x: 8.2, z: 2.6 }, 0, 1, []), { x: 0, z: 0 });
});
