// M-080, step 1: two more hiding places, behind the shower curtain and behind Sebi's curtain by the balcony door.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { route } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { CHECK, HIDE } from '../shared/constants.ts';
import { createCurtains } from '../shared/curtains.ts';
import { BALCONY, furniture, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { onCamera } from '../shared/level/cameras.ts';
import { checkSpot, nookOf, toNook } from '../shared/level/hiding.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, canHide, distanceTo, exitSpot, hideSpots, RADIUS, spotRoom, standSpot, targetsInView } from '../shared/level/motion.ts';
import { TOP } from '../shared/level/stairs.ts';
import { placeShut } from '../shared/level/places.ts';

const CURTAINS = ['bathCurtain', 'sebiCurtain'] as const, box = (id: string) => hideSpots.find((s) => s.id === id)!.box;
const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
type Seat = { character: string | null; pose: { x: number; z: number; yaw: number }; hidden?: string };
function round() {
  const room = new Room('ABCD');
  for (const [s, c] of [['a', 'alex'], ['b', 'rada']] as const) { room.join(s, 'ABCD'); room.pick(s, c); }
  room.start();
  const inner = room as unknown as { sessions: Map<string, Seat>; found(spot: string): Seat[] }, seat = (c: string) => [...inner.sessions.values()].find((s) => s.character === c)!;
  return { room, inner, seat };
}
const FROM: Record<string, Point> = { bathCurtain: { x: 5.9, z: 2.1 }, sebiCurtain: { x: 1.6, z: 2.7 } };

test('USE at the curtain hides, USE again brings them out on free floor of the same room; one player, then the rest', () => {
  for (const id of CURTAINS) {
    const { room, seat } = round(), at = FROM[id], b = box(id), yaw = facing(at, { x: b.x + b.w / 2, z: b.z + b.d / 2 });
    Object.assign(seat('alex').pose, at, { yaw }); Object.assign(seat('rada').pose, at);
    room.use('a', { kind: 'hide', yaw });
    assert.equal(seat('alex').hidden, id);
    room.hide('b', id);
    assert.equal(seat('rada').hidden, undefined);
    assert.deepEqual(placeShut(id, room.snapshot().players, room.snapshot().rests, room.snapshot().tick), { by: 'alex' });
    room.use('a', { kind: 'hide', yaw });
    assert.equal(seat('alex').hidden, undefined);
    assert.ok(!blocked(seat('alex').pose, room.snapshot().closed) && roomAt(seat('alex').pose) === spotRoom.get(id));
    room.hide('b', id);
    assert.equal(seat('rada').hidden, undefined);
    assert.equal(room.snapshot().rests?.[id], room.snapshot().tick + HIDE.restTicks);
  }
});

test('the tub is the water at its taps and the hiding place at its curtain, both within reach', () => {
  const first = (x: number, look: Point) => { const t = targetsInView({ x, z: 2.05 }, facing({ x, z: 2.05 }, look))[0]; return `${t?.kind}:${t?.id}`; };
  assert.equal(first(5.25, { x: 5.05, z: 1.45 }), 'tap:bathtub');
  assert.equal(first(5.8, { x: 5.05, z: 1.45 }), 'tap:bathtub');
  assert.equal(first(5.8, { x: 6.1, z: 1.45 }), 'hide:bathCurtain');
  assert.equal(first(6.3, { x: 6.2, z: 1.45 }), 'hide:bathCurtain');
  const { room, seat } = round(), at = { x: 5.25, z: 2.05 }, yaw = facing(at, { x: 5.05, z: 1.45 });
  Object.assign(seat('alex').pose, at, { yaw });
  room.use('a', { kind: 'tap', id: 'bathtub', yaw });
  assert.ok(room.snapshot().water.includes('bathtub'));
});

test('nobody comes out inside furniture, whatever stands before the curtain', () => {
  for (const id of CURTAINS) for (const other of [checkSpot(id, landmarks.patrol[spotRoom.get(id)!]), FROM[id]]) for (const closed of [[], [BALCONY]]) {
    const out = exitSpot(id, FROM[id], [other], closed);
    assert.ok(!blocked(out, closed) && roomAt(out) === spotRoom.get(id) && onCamera(spotRoom.get(id)!, out), `${id} ${JSON.stringify(out)}`);
    assert.ok(Math.hypot(out.x - other.x, out.z - other.z) >= 2 * RADIUS - 1e-6);
    if (id === 'sebiCurtain') assert.ok(out.x > 1, 'not onto the balcony');
  }
});

test('the balcony curtain: not from the balcony, and whoever is behind it does not hold the door', () => {
  for (let x = .3; x < .86; x += .05) for (let z = 1.6; z < 3; z += .05) assert.ok(!canHide({ x, z }, 'sebiCurtain'), `${x} ${z}`);
  const { room, seat } = round();
  Object.assign(seat('alex').pose, FROM.sebiCurtain);
  room.hide('a', 'sebiCurtain');
  assert.equal(seat('alex').hidden, 'sebiCurtain');
  Object.assign(seat('rada').pose, { x: 1.75, z: 1.95 });
  const shut = () => room.snapshot().closed.includes(BALCONY), was = shut();
  room.interact('b', 'door', BALCONY);
  assert.equal(shut(), !was);
  assert.equal(seat('alex').hidden, 'sebiCurtain');
});

test('Sebi finds whoever does not hold their breath, and stands before the gap', () => {
  assert.ok(CHECK.holdTicks > 0);
  for (const id of CURTAINS) {
    const { room, inner, seat } = round();
    Object.assign(seat('alex').pose, FROM[id]);
    room.hide('a', id);
    (seat('alex') as Seat & { slipped?: boolean }).slipped = true;
    assert.deepEqual(inner.found(id).map((p) => p.character), ['alex']);
    assert.equal(seat('alex').hidden, undefined);
  }
  for (const id of [...CURTAINS, 'gamingWardrobe', 'builtInWardrobe']) {
    const nook = nookOf(id)!;
    for (const from of [landmarks.patrol.hall, landmarks.patrol[spotRoom.get(id)!]]) {
      const at = checkSpot(id, from), local = toNook(nook, at);
      assert.ok(Math.abs(local.side - nook.side) < .01 && local.out > nook.out + .5, id);
      assert.ok(!blocked(at, []) && distanceTo(at, box(id)) <= HIDE.reach + 1e-6, id);
    }
  }
  assert.deepEqual(checkSpot('sebiBed', landmarks.patrol.sebi), standSpot('sebiBed', landmarks.patrol.sebi));
});

test('a tub moved with F2 takes its hiding place along; a tub taken away has none', () => {
  const tub = furniture.find((p) => p.id === 'bathtub')!, was = { x: tub.box.x + tub.box.w / 2, z: tub.box.z + tub.box.d / 2 }, before = nookOf('bathCurtain')!;
  const piece = { id: 'bathtub', x: was.x, z: was.z + .2, rot: 0, from: was };
  try {
    useLayout({ pieces: [piece] } as never);
    const now = nookOf('bathCurtain')!;
    assert.ok(Math.abs(now.z - before.z - .2) < 1e-6 && Math.abs(now.x - before.x) < 1e-6);
    assert.ok(!blocked(checkSpot('bathCurtain', landmarks.patrol.bath), []));
    useLayout({ pieces: [{ ...piece, hidden: true }] } as never);
    assert.equal(hideSpots.some((s) => s.id === 'bathCurtain'), false);
  } finally { useLayout(null); }
  assert.ok(hideSpots.some((s) => s.id === 'bathCurtain'));
});

test('a turned tub that cuts the floor before the gap off: he still walks up to it', () => {
  const tub = furniture.find((p) => p.id === 'bathtub')!.box, was = { x: tub.x + tub.w / 2, z: tub.z + tub.d / 2 };
  try {
    useLayout({ pieces: [{ id: 'bathtub', x: 5.16 + tub.d / 2, z: 1.21 + tub.w / 2, rot: 90, from: was }] } as never);
    const sebi = (round().room as unknown as { sebi: { pose: Point; path: Point[]; walkToSpot(c: object): void } }).sebi;
    Object.assign(sebi.pose, landmarks.patrol.hall);
    assert.equal(route(sebi.pose, checkSpot('bathCurtain', sebi.pose)).length, 0);
    sebi.walkToSpot({ spot: 'bathCurtain', ticks: 0, queue: [] });
    assert.ok(sebi.path.length > 0);
  } finally { useLayout(null); }
});

// Step 2: the curtains on every screen.
const flat = () => {
  const root = new THREE.Group(), tub = new THREE.Group(), box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 6, 6, 6), new THREE.MeshBasicMaterial());
    mesh.name = name;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  root.add(tub);
  return { root, bath: box('bath__bathtub_curtain', .7, 1.6, .02, 6.315, 1.17, 1.77, tub), sebi: box('sebi__decor__curtain_south', .08, 2.3, .5, 1.066, 1.15, 2.63, root) };
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < .005, `${a}, not ${b}`);
const width = (mesh: THREE.Mesh, axis: 'x' | 'z') => { mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox!; return { size: b.max[axis] - b.min[axis], max: b.max[axis] }; };
const state = (hidden?: string, held?: string) => ({ players: [{ character: 'rada', connected: true, hidden, held }] }) as never;

test('draws the shower curtain from its east edge, pushes the other out, and puts both back', () => {
  const { root, bath, sebi } = flat(), curtains = createCurtains(root);
  curtains.update(state(), 0);
  near(width(bath, 'x').size, .7);
  curtains.update(state('bathCurtain'), 100);
  curtains.update(state('bathCurtain'), 1000);
  near(width(bath, 'x').size, .7 * 2.42);
  near(width(bath, 'x').max, .35);
  near(width(sebi, 'x').max, .04);
  curtains.update(state('sebiCurtain'), 1100);
  curtains.update(state('sebiCurtain'), 2000);
  near(width(bath, 'x').size, .7);
  assert.ok(width(sebi, 'x').max > .2);
  // At the body, not up at the rod.
  const p = sebi.geometry.getAttribute('position'), at = (y: number) => Math.max(...Array.from({ length: p.count }, (_, i) => i).filter((i) => Math.abs(p.getY(i) - y) < .01).map((i) => p.getX(i)));
  assert.ok(at(0) > .2 && at(1.15) < .06, `${at(0)} at the body, ${at(1.15)} at the rod`);
  // Found: torn back at once.
  curtains.update(state(undefined, 'ear'), 2050);
  curtains.update(state(undefined, 'ear'), 2200);
  near(width(sebi, 'x').max, .04);
});

// M-105: floor 23's two feet.
test('stands out over the two feet of floor 23 until they are found, whoever hides there meanwhile', () => {
  const { root, sebi } = flat(), curtains = createCurtains(root), on = (floor: number, odd: string[], hidden?: string) => ({ ...state(hidden) as object, stairs: { floor, odd } }) as never;
  const out = () => width(sebi, 'x').max > .2;
  curtains.update(on(3, ['feet']), 0);
  assert.ok(!out(), 'no other floor');
  curtains.update(on(TOP, ['feet', 'cake']), 100);
  assert.ok(out());
  curtains.update(on(TOP, ['feet'], 'sebiCurtain'), 200);
  curtains.update(on(TOP, ['feet'], 'sebiCurtain'), 1000);
  assert.ok(out());
  curtains.update(on(TOP, ['feet']), 1100);
  curtains.update(on(TOP, ['feet']), 1900);
  assert.ok(out());
  curtains.update(on(TOP, []), 2000);
  curtains.update(on(TOP, []), 2900);
  near(width(sebi, 'x').max, .04);
});

test('leaves the own phone\'s curtain hanging, and takes it away while the eye is behind it', () => {
  const { root, bath } = flat(), curtains = createCurtains(root);
  curtains.update(state(), 0, 'bathCurtain');
  curtains.update(state('bathCurtain'), 900, 'bathCurtain');
  near(width(bath, 'x').size, .7);
  curtains.inside('bathCurtain');
  assert.equal(bath.visible, false);
  curtains.inside(undefined);
  assert.equal(bath.visible, true);
});
