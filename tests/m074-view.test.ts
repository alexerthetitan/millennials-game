// M-074: the eye inside a hiding place, and the wardrobes' doors (picture only).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHideaway, LEAN, peek } from '../client/hideaway.ts';
import { ajar, CRACK, fromNook, HIDING, nookOf, toNook, WIDE } from '../shared/level/hiding.ts';
import { currentLayout, defaultBox, useLayout } from '../shared/level/layout.ts';
import { hideSpots } from '../shared/level/motion.ts';
import { createWardrobes, doorsAt } from '../shared/wardrobes.ts';

const near = (a: number, b: number, d = .02) => Math.abs(a - b) <= d;
const eyeOf = (id: string) => { const n = nookOf(id)!; return { ...fromNook(n, n.side, n.out), y: n.eye, yaw: n.turn + Math.PI }; };

test('every hiding place has an eye that looks out of it, and it follows a moved and turned piece', () => {
  for (const spot of hideSpots) assert.ok(nookOf(spot.id), spot.id);
  const bed = eyeOf('sebiBed'), red = eyeOf('redBed');
  assert.ok(near(bed.z, 2.36, .04) && near(-Math.cos(bed.yaw), 1, 1e-6), 'out of the foot of the bed');
  assert.ok(near(red.x - bed.x, 30, 1e-6) && near(red.z, bed.z, 1e-6), 'the copy is the same');
  const rack = eyeOf('builtInWardrobe');
  assert.ok(near(rack.x, 6.05, .03) && near(-Math.sin(rack.yaw), -1, 1e-6), 'out of the hall rack, to the west');
  const box = defaultBox('gamingWardrobe')!, from = { x: box.x + box.w / 2, z: box.z + box.d / 2 }, was = currentLayout();
  try {
    useLayout({ version: 1, space: '', pieces: [{ id: 'gamingWardrobe', x: 4, z: 10, rot: 90, from }] });
    const n = nookOf('gamingWardrobe')!, e = eyeOf('gamingWardrobe');
    assert.ok(near(e.z, 10) && near(e.x, 4 + n.out), 'a quarter turn: its front looks east');
    assert.ok(near(-Math.sin(e.yaw), 1, 1e-6));
    const there = toNook(n, fromNook(n, .2, .7));
    assert.ok(near(there.side, .2, 1e-9) && near(there.out, .7, 1e-9));
  } finally { useLayout(was); }
});

test('the head goes to the side that puts Sebi in the crack, no further than the wardrobe is wide', () => {
  const n = nookOf('gamingWardrobe')!;
  for (const [side, out] of [[0, 1], [.5, 1], [-.5, 1], [.8, .8], [3, .3]]) {
    const at = fromNook(n, n.side + side, n.out + out), p = peek(n, at);
    assert.ok(Math.abs(p.side) <= n.room);
    if (Math.abs(p.side) < n.room - 1e-6) assert.ok(near(p.side + (side - p.side) * n.gap / out, 0, 1e-9), 'the line to him goes through the crack');
    assert.ok(side === 0 ? near(p.turn, 0) : Math.sign(p.turn) === Math.sign(side) && Math.sign(p.side) === -Math.sign(side));
  }
});

test('the eye goes in after the server says so, looks around within its limits and comes back in under 0.8 s', () => {
  const away = createHideaway(), eyes = { x: 2.4, y: 1.53, z: 10.1, yaw: .2, pitch: -.1 }, n = nookOf('gamingWardrobe')!, seat = eyeOf('gamingWardrobe');
  let t = 1000;
  const run = (seconds: number, spot?: string, more = {}) => { let f = away.frame(t, spot, nookOf, eyes, more); for (let i = 0; i < seconds * 60; i++) f = away.frame(t += 1000 / 60, spot, nookOf, eyes, more); return f; };
  assert.deepEqual(run(.1).view, eyes);
  assert.equal(away.look(.1, 0), false, 'a free player turns');
  assert.equal(run(.2, 'gamingWardrobe').cover, 0);
  const inside = run(2, 'gamingWardrobe');
  assert.equal(inside.cover, 1);
  assert.ok(near(inside.view.x, seat.x) && near(inside.view.z, seat.z) && near(inside.view.y, seat.y) && near(Math.cos(inside.view.yaw - seat.yaw), 1));
  for (let i = 0; i < 50; i++) assert.equal(away.look(.2, .2), true);
  const left = run(2, 'gamingWardrobe'), lean = toNook(n, left.view).side - n.side;
  assert.ok(near(lean, -LEAN.side, .005) && near(left.view.yaw - seat.yaw, LEAN.turn, .01), 'clamped');
  run(.05);
  assert.ok(away.busy);
  assert.deepEqual(run(.78).view, eyes);
  assert.ok(!away.busy && HIDING.back <= .8);
  // `calm`: a cut both ways.
  assert.equal(run(.02, 'sebiBed', { calm: true }).cover, 1);
  assert.deepEqual(run(.02, undefined, { calm: true }).view, eyes);
  // Found: the crack opens before the eye is back.
  run(3, 'gamingWardrobe');
  const caught = run(.1, undefined, { held: true });
  assert.ok(near(toNook(n, caught.view).out, n.out, .02));
  assert.deepEqual(run(.5, undefined, { held: true }).view, eyes);
});

test('the doors open, close to a 5 cm crack, stop at whoever stands there, and fly open when somebody is found', () => {
  assert.equal(doorsAt('in', .45, 0), 2);
  assert.equal(doorsAt('in', 3, 0), 1);
  assert.equal(doorsAt('out', 2, 1), 0);
  assert.ok(doorsAt('found', .13, 1) === 2 && doorsAt('found', 3, 1) === 0);
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }) }) } });
  const root = new THREE.Group(), piece = new THREE.Group(), box = hideSpots.find((s) => s.id === 'gamingWardrobe')!.box, w = .5, mid = box.x + box.w / 2, z = box.z + box.d - .025;
  root.add(piece);
  for (const [name, x] of [['left', mid - w / 2 - .001], ['right', mid + w / 2 + .001]] as const) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, 2, .05).translate(x, 1.07, z));
    leaf.name = `gaming__gamingWardrobe__open_door_${name}`;
    // As the loader hands them over: one mesh per material, named after the leaf.
    leaf.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(.02, .2, .02).translate(x, 1, z)), { name: leaf.name + '_1' }));
    piece.add(leaf);
  }
  const doors = createWardrobes(root), pivots = () => piece.children[0].children.slice(0, 2).map((p) => p.rotation.y);
  const player = (more = {}) => ({ character: 'rada', x: mid, z: z + .9, yaw: 0, connected: true, ...more }) as never;
  const run = (from: number, seconds: number, players: never[], sebi?: object) => { for (let t = from; t <= from + seconds * 1000; t += 50) doors.update({ players, sebi, act: 1, dark: [] } as never, t); };
  run(0, .2, [player()]);
  assert.deepEqual(pivots().map(Math.abs), [0, 0]);
  run(250, .6, [player({ hidden: 'gamingWardrobe' })]);
  assert.ok(near(pivots()[0], -WIDE, .01) && near(pivots()[1], WIDE, .01), 'both outwards: ' + pivots());
  run(900, 2, [player({ hidden: 'gamingWardrobe' })]);
  assert.ok(near(pivots()[1], ajar(w), .001));
  assert.ok(near(2 * w * (1 - Math.cos(ajar(w))), CRACK, 1e-9));
  const sebi = { x: mid + .3, z: z + .45, yaw: 0 };
  run(2950, .5, [player({ held: 'ear' })], sebi);
  assert.ok(near(pivots()[0], -WIDE, .01) && pivots()[1] < 1, 'the leaf on his side stops at him: ' + pivots());
  doors.prepare();
  run(3500, 3, [player({ held: 'ear' })], sebi);
  assert.deepEqual(piece.children[0].children.slice(-2).map((g) => g.visible), [false, false], 'nothing of the inside is left on a screen that is not in it');
  // A dropped phone in there and somebody else goes in: the doors open for them.
  const gone = player({ hidden: 'gamingWardrobe', connected: false }), next = player({ character: 'alex', hidden: 'gamingWardrobe' });
  run(6600, 3, [gone]);
  run(9650, .5, [gone, next]);
  assert.ok(near(pivots()[1], WIDE, .01));
  run(10200, 3, [gone]);
  assert.ok(near(pivots()[1], ajar(w), .001));
  // Their own phone sees its own doors fly open, close as they stand.
  for (let t = 13250; t < 13500; t += 50) doors.update({ players: [player({ held: 'ear', z: z + .28 })], act: 1, dark: [] } as never, t, undefined, 'rada');
  assert.ok(near(pivots()[1], WIDE, .01));
  run(13500, 3, [player()]);
  assert.deepEqual(pivots().map((a) => Math.round(Math.abs(a) * 100)), [0, 0]);
});
