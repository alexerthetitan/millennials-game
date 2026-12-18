import test from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../server/navigation.ts';
import { blocked } from '../shared/level/motion.ts';
import { landmarks, rooms, roomAt } from '../shared/level/apartment.ts';

test('Sebi can reach all eight rooms without crossing a solid', () => {
  const start = landmarks.anime;
  // One stop per room; Sebi's is on the closed balcony, through its doorway.
  const stops = { sebi: { x: .5, z: 2.5 }, living: { x: 9.5, z: 1.4 }, kitchen: landmarks.cooking, bath: { x: 5.5, z: 2.5 },
    andrei: { x: 3.5, z: 6.8 }, gaming: { x: 3.5, z: 10.5 }, bath2: { x: 6.0, z: 10.8 }, hall: landmarks.clothes };
  const reached = new Set<string>();
  for (const [id, { x, z }] of Object.entries(stops)) {
    const path = route(start,{x,z});
    assert.ok(path.length, id);
    assert.equal(roomAt(path.at(-1)!), id);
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
