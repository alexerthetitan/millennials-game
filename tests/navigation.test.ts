import test from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../server/navigation.ts';
import { blocked } from '../shared/level/motion.ts';
import { rooms, roomAt } from '../shared/level/apartment.ts';

test('Sebi can reach all eight rooms without crossing a solid', () => {
  const start = {x: 3.8,z: 10};
  const stops = [[2,4],[8.4,2.9],[6.7,5.7],[3.2,7.8],[10.5,5.4],[5,10],[7.3,9],[10.3,9.2]];
  const reached = new Set<string>();
  for (const [x,z] of stops) {
    const path = route(start,{x,z});
    assert.ok(path.length);
    reached.add(roomAt(path.at(-1)!));
    for (const [i, p] of path.entries()) {
      const prev = path[i-1] ?? start;
      assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z) <= .101);
      assert.ok(!blocked(p, []));
      assert.ok(!blocked({ x:(p.x+prev.x)/2, z:(p.z+prev.z)/2 }, []));
    }
  }
  assert.equal(reached.size, rooms.length);
});
