// M-054: who gets PLACE, and the private hints of the items.
import assert from 'node:assert/strict';
import test from 'node:test';
import { doors, DOOR_ROOMS, heaters, landmarks, mountPoint, roomAt, type Point } from '../shared/level/apartment.ts';
import { allTargets, buildPoint, BUILDS, fits, isPart, ITEM_KINDS, FLOOR_ITEMS, RECIPES, type ItemKind } from '../shared/level/items.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { ITEMS } from '../shared/constants.ts';
import { radiatorStand } from '../server/navigation.ts';
import { facing } from './places.ts';

const KINDS: ItemKind[] = [...ITEM_KINDS, ...FLOOR_ITEMS];
const fresh = { open: [], things: [], builds: BUILDS.map((id) => ({ id, n: 0, total: RECIPES[id].length })), tv: { living: false, sebi: false } };
/** Free floor of `room` within `reach` of `at`, on a grid. */
function around(at: Point, reach: number, room = roomAt(at)): Point[] {
  const out: Point[] = [];
  for (let x = -reach; x <= reach; x += .15) for (let z = -reach; z <= reach; z += .15) {
    const p = { x: at.x + x, z: at.z + z };
    if (Math.hypot(x, z) <= reach && Math.hypot(x, z) > .05 && !blocked(p, []) && roomAt(p) === room) out.push(p);
  }
  return out;
}

test('the trap and the radiator are two places, at least 0.8 m apart', () => {
  const trap = buildPoint('trap'), bleed = buildPoint('bleed');
  assert.ok(Math.hypot(trap.x - bleed.x, trap.z - bleed.z) >= .8, 'apart');
  const h = heaters.find((r) => r.room === 'living')!;
  assert.ok(distanceTo(bleed, h.box) < .2, 'at the radiator');
  // Sebi steps on the trap where he airs the room, and where he closes that radiator.
  for (const p of [landmarks.airLiving, radiatorStand('living')]) assert.ok(Math.hypot(p.x - trap.x, p.z - trap.z) <= ITEMS.trapReach);
});

test('with both in reach a part always goes where its recipe holds it, whatever is nearer', () => {
  const trap = buildPoint('trap'), bleed = buildPoint('bleed');
  let both = 0;
  for (const part of [...RECIPES.trap, ...RECIPES.bleed]) {
    const mine = fits('trap', part) ? trap : bleed, other = mine === trap ? bleed : trap;
    for (const p of around(mine, ITEMS.buildReach - .05)) {
      for (const look of [mine, other, { x: (trap.x + bleed.x) / 2, z: (trap.z + bleed.z) / 2 }]) {
        const options = allTargets(p, facing(p, look), { items: fresh, selected: part });
        if (look === mine) assert.equal(options[0]?.id, fits('trap', part) ? 'trap' : 'bleed', `${part} from ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
        const places = options.filter((o) => o.kind === 'place');
        if (places.length) both++;
        assert.ok(places.length < 2 || places.every((o) => fits(o.id as 'trap', part)));
      }
    }
  }
  assert.ok(both > 80, 'enough standing points: ' + both);
});

test('every door opens with any item that is no part picked, and no such item gets PLACE anywhere', () => {
  const state = { temperature: 14, items: fresh };
  for (const kind of KINDS.filter((k) => !isPart(k))) {
    for (const { id, box } of doors) {
      const at = { x: box.x + box.w / 2, z: box.z + box.d / 2 };
      let opened = 0;
      for (const room of DOOR_ROOMS.get(id)!) for (const p of around(at, .9, room)) {
        const yaw = facing(p, at), top = allTargets(p, yaw, { items: fresh, selected: kind })[0];
        assert.notEqual(top?.kind, 'place');
        if (top?.kind !== 'door') continue;
        assert.equal(pickedUse(kind, top, p, yaw, state), undefined, `${kind} at ${id}`);
        opened++;
      }
      assert.ok(opened > 0, `${id} opens with ${kind}`);
    }
    for (const id of BUILDS) for (const p of around(buildPoint(id, 'sebi', mountPoint), 1).slice(0, 40)) {
      assert.ok(!allTargets(p, facing(p, buildPoint(id, 'sebi', mountPoint)), { items: fresh, selected: kind }).some((o) => o.kind === 'place'), kind + ' at ' + id);
    }
  }
  // The magazine is thrown by a radiator, too.
  assert.equal(pickedUse('zara', { kind: 'radiator' }, landmarks.patrol.living, 0, state), 'throw');
});
