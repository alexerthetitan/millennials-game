// M-050: the pieces laid on the flat's surfaces, the stains of floor 3, and the flat itself after a floor is put away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { ApartmentModel } from '../shared/level/model.ts';
import { Room } from '../server/room.ts';
import { route, seatVisitors } from '../server/navigation.ts';
import { ACTS } from '../shared/constants.ts';
import { FRONT_OPEN, stairPoints } from '../shared/level/apartment.ts';
import { blocked, move, RADIUS } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { containerById, frontPoint } from '../shared/level/items.ts';
import { DIGIT_ROOMS, HOME, PADLOCK, SOFA, TOP } from '../shared/level/stairs.ts';
import { createDresser, PUT_AWAY } from '../shared/decor/dresser.ts';
import { MARKS } from '../shared/decor/floors.ts';
import { STAINS } from '../shared/decor/pictures.ts';
import { cling, lit, loose, tiled } from '../shared/decor/surface.ts';
import { HERDS } from '../shared/decor/walks-data.ts';
import { newStep, readWalks, walk } from '../shared/decor/walks.ts';
import { DIGIT, DIGIT_SPOTS } from '../shared/level/digits.ts';
import { through } from './burst.ts';

/** A 4 x 3 m floor made of two triangles, its lightmap from 0 to 1 across it. */
function slab() {
  const g = new THREE.PlaneGeometry(4, 3).rotateX(-Math.PI / 2);
  g.setAttribute('uv1', g.getAttribute('uv').clone());
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld();
  return mesh;
}

test('M-050: a picture is cut to its size, over both triangles, and takes the light of the surface behind it', () => {
  const floor = slab(), piece = cling([floor], { at: [.5, 0, .2], normal: [0, 1, 0], w: 1, h: .5, turn: .4 })!;
  const p = piece.getAttribute('position'), light = piece.getAttribute('uv1');
  let area = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  assert.ok(Math.abs(area - .5) < 1e-4, `${area} square metres`);
  for (let i = 0; i < p.count; i++) {
    assert.ok(Math.abs(light.getX(i) - (p.getX(i) / 4 + .5)) < 1e-4);
    assert.ok(Math.abs(light.getY(i) - (.5 - p.getZ(i) / 3)) < 1e-4);
  }
  assert.equal(cling([floor], { at: [9, 0, 0], normal: [0, 1, 0], w: 1, h: 1 }), undefined, 'nothing there');
});

test('M-050: a thing takes its light from the point under it; a paper tiles in metres', () => {
  const spot = lit([slab()], [1, .8, -.6])!;
  assert.ok(Math.abs(spot.uv1[0] - .75) < 1e-6 && Math.abs(spot.uv1[1] - .7) < 1e-6 && Math.abs(spot.at.y) < 1e-6);
  const uv = tiled(slab(), 2, 1).getAttribute('uv'), xs = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 2) < 1e-6);
});

test('M-050: a packed thing (the rubber duck) can be copied to its place in the flat', () => {
  const packed = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Int16Array([0, 0, 0, 32767, 0, 0, 0, 32767, 0]), 3, true));
  const at = loose(packed).translate(5.6, .36, 1.3).getAttribute('position');
  assert.ok(Math.abs(at.getX(1) - 6.6) < 1e-3 && Math.abs(at.getY(2) - 1.36) < 1e-3 && Math.abs(at.getZ(0) - 1.3) < 1e-3);
});

test('M-050: no stain of floor 3 covers a digit of the code', () => {
  for (const { room, id, at, normal, size } of MARKS()) {
    if (Math.abs(normal[1]) > .5 || !(DIGIT_ROOMS as readonly string[]).includes(room)) continue;
    for (const spot of DIGIT_SPOTS[room as typeof DIGIT_ROOMS[number]]) {
      if (spot.normal.x * normal[0] + spot.normal.z * normal[2] < .5) continue;
      const { wide, high } = STAINS[id], along = Math.abs(normal[0]) ? Math.abs(at[2] - spot.z) : Math.abs(at[0] - spot.x);
      assert.ok(along > (wide * size + DIGIT.w) / 2 || Math.abs(at[1] - spot.y) > (high * size + DIGIT.h) / 2, `${id} in ${room}`);
    }
  }
});

test('M-050: a floor put away leaves the flat as it was: every surface seen again, its material its own', () => {
  const floor = slab(), own = floor.material, coats: THREE.Material[] = [];
  const model = { surfaces: () => [{ name: 'floor_wood', mesh: floor }], relight() {}, coat() { const m = new THREE.MeshBasicMaterial(); coats.push(m); return m; } } as unknown as ApartmentModel;
  const dresser = createDresser(model, () => new THREE.Texture()), first = dresser.floor('unicorn'), second = dresser.floor('gore');
  first.swap('living', /^floor_/, { color: '#ff0000' });
  second.gone('living', /^floor_/);
  dresser.finish();
  const stand = floor.children[0] as THREE.Mesh, seen = () => [floor.layers.isEnabled(0), stand.visible];
  assert.deepEqual(seen(), [true, false]);
  dresser.wear('unicorn');
  assert.deepEqual(seen(), [false, true]);
  assert.ok(floor.layers.isEnabled(PUT_AWAY));
  dresser.wear('gore');
  assert.deepEqual(seen(), [false, false]);
  dresser.prepare();
  dresser.wear(undefined);
  assert.deepEqual(seen(), [true, false]);
  assert.equal(floor.material, own);
});

test('M-050: rats and cockroaches run, stop and run on without a jump, off the padlock and the digits', () => {
  const lock = frontPoint(containerById(PADLOCK)!), step = newStep(), last = new THREE.Vector3();
  const count = new Map(HERDS.map((herd) => [`${herd.room} ${herd.kind}`, readWalks(herd).length]));
  for (const room of ['living', 'hall', 'sebi', 'gaming']) assert.ok([4, 5].includes(count.get(`${room} rat`)!));
  assert.ok(count.get('kitchen roach')! >= 90 && count.get('bath roach')! >= 45 && count.get('bath2 roach')! >= 45);
  for (const herd of HERDS) for (const one of readWalks(herd)) {
    let still = 0;
    for (let t = 0; t < 30; t += .05) {
      const { at, ahead } = walk(one, t, step);
      if (t) assert.ok(at.distanceTo(last) <= one.speed * .05 + 1e-3, `a jump in ${herd.room}`);
      if (t && at.distanceTo(last) < 1e-6) still++;
      last.copy(at);
      assert.ok(Math.abs(ahead.length() - 1) < 1e-3 && Math.abs(ahead.dot(one.normal)) < .02);
      if (herd.room === 'hall') assert.ok(Math.hypot(at.x - lock.x, at.z - lock.z) > .35);
      if (one.normal.y < .5 && (DIGIT_ROOMS as readonly string[]).includes(herd.room)) {
        for (const spot of DIGIT_SPOTS[herd.room as typeof DIGIT_ROOMS[number]]) assert.ok(Math.hypot(at.x - spot.x, at.y - spot.y, at.z - spot.z) > .3, `on the digit in ${herd.room}`);
      }
    }
    assert.ok(still > 30 && still < 580, 'it stops, and it runs');
  }
});

test('M-050: the sofa of floor 23 is solid only there, nobody arrives in it, and Sebi and the players get past', () => {
  const there = [FRONT_OPEN, SOFA.id], spots = stairPoints.arriveTop;
  assert.ok(blocked({ x: SOFA.x, z: SOFA.z }, there) && !blocked({ x: SOFA.x, z: SOFA.z }, [FRONT_OPEN]));
  for (const at of [...spots, stairPoints.top, stairPoints.middle]) assert.ok(!blocked(at, there), `${at.x}, ${at.z}`);
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 2 * RADIUS)));
  assert.ok(!blocked({ x: SOFA.x, z: 12.2 }, there), 'room to walk along its front');
  assert.ok(move({ x: SOFA.x, z: 12 }, 0, 1, there).z < SOFA.box.z, 'nobody walks into it');
  seatVisitors(there);
  try {
    const inside = { x: SOFA.box.x - RADIUS + .01, z: SOFA.box.z - RADIUS + .01, w: SOFA.box.w + 2 * RADIUS - .02, d: SOFA.box.d + 2 * RADIUS - .02 };
    for (const to of [...spots, { x: 7.8, z: 9.5 }]) {
      const path = route(stairPoints.top, to);
      assert.ok(path.length, `no way to ${to.x}, ${to.z}`);
      for (const p of path) assert.ok(p.x < inside.x || p.x > inside.x + inside.w || p.z < inside.z || p.z > inside.z + inside.d, `through the sofa at ${p.x}, ${p.z}`);
    }
  } finally { seatVisitors([]); }
});

test('M-050: a round has the sofa in its list on floor 23 only', () => {
  type Player = { character: string | null; pose: { x: number; z: number; yaw: number }; carrying?: string };
  const room = new Room('SOFA'), inside = room as unknown as { sessions: Map<string, Player>; round: { temperature: number }; red: object; leave(s: Player, creak: boolean): void; arrive(floor: number): void };
  room.join('p0', 'SOFA');
  room.pick('p0', 'alex');
  assert.equal(room.start().ok, true);
  inside.round.temperature = ACTS.horror;
  room.tick();
  const alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  alex.carrying = 'thermostat';
  alex.pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(alex, false);
  through(room);
  const seen: boolean[] = [];
  for (const floor of [1, 2, 3, TOP, TOP, HOME]) { 
    inside.arrive(floor);
    const { closed } = room.snapshot();
    seen.push(closed.includes(SOFA.id));
    assert.ok(!blocked(alex.pose, closed), `free on arrival at ${floor}`);
  }
  assert.deepEqual(seen, [false, false, false, true, true, false]);
});
