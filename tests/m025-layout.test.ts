// M-025 step 0 (tester): the F2 furniture layout. No layout = the flat as measured; a layout moves colliders, Sebi's
// grid and hiding spots with the pieces; parseLayout refuses junk; useLayout(undefined) restores everything.
import assert from 'node:assert/strict';
import test from 'node:test';
import { furniture, walls, type Point } from '../shared/level/apartment.ts';
import { blocked, canHide, hideSpots, spotRoom } from '../shared/level/motion.ts';
import { redSpots } from '../shared/level/red.ts';
import { route, sees } from '../server/navigation.ts';
import { centreOf, LOCKED, parseLayout, pending, placedBox, useLayout, type Layout, type LayoutPiece }
  from '../shared/level/layout.ts';

const W = Math.max(...walls.map((r) => r.x + r.w)), H = Math.max(...walls.map((r) => r.z + r.d));
const piece = (id: string) => furniture.find((p) => p.id === id)!;
const routes: [Point, Point][] = [
  [{ x: 9, z: 2 }, { x: 2, z: 2 }], [{ x: 3, z: 6 }, { x: 10, z: 5 }], [{ x: 2, z: 9 }, { x: 9.5, z: 1.5 }],
];
const eyes: [Point, Point][] = [[{ x: 9, z: 3 }, { x: 11, z: 1 }], [{ x: 2, z: 2 }, { x: 3, z: 3.5 }]];

/** Everything built from the furniture, as plain data. */
function world() {
  const grid: number[] = [];
  for (let x = 0; x < W; x += .1) for (let z = 0; z < H; z += .1) grid.push(Number(blocked({ x, z }, [])));
  return JSON.stringify({
    boxes: furniture.map((p) => [p.id, p.box, p.hidden]),
    grid: grid.join(''),
    spots: hideSpots.map((s) => [s.id, s.box]),
    rooms: [...spotRoom],
    red: redSpots.map((s) => s.box),
    routes: routes.map(([a, b]) => route(a, b)),
    sight: eyes.map(([a, b]) => sees({ x: a.x, z: a.z, yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)) }, b, [], [])),
  });
}
const baseline = world();
const lay = (pieces: LayoutPiece[]): Layout => ({ version: 1, space: '', pieces });
const at = (id: string, to: Point, rot = 0, extra: Partial<LayoutPiece> = {}): LayoutPiece =>
  ({ id, x: to.x, z: to.z, rot, from: centreOf(piece(id).box), ...extra });

test('no layout and an empty layout leave the flat exactly as measured', () => {
  useLayout(undefined);
  assert.equal(world(), baseline);
  useLayout(lay([]));
  assert.equal(world(), baseline);
  useLayout(null);
  assert.equal(world(), baseline);
});

test('a moved piece moves its collider and Sebi walks around it', () => {
  const table = piece('coffeeTable');
  const old = centreOf(table.box);
  // Into the open floor between the rug and the TV unit, in the path of a straight walk across the room.
  const to = { x: old.x, z: old.z + 1.2 };
  const a = { x: to.x - 1.2, z: to.z }, b = { x: to.x + 1.2, z: to.z };
  const straight = route(a, b);
  assert.ok(straight.length && straight.some((s) => Math.abs(s.x - to.x) < .3 && Math.abs(s.z - to.z) < .2),
    'precondition: the walk goes straight before the move');
  assert.ok(!blocked(to, []) && blocked(old, []));
  try {
    assert.equal(useLayout(lay([at('coffeeTable', to)])), true);
    assert.ok(blocked(to, []), 'new centre blocks');
    assert.ok(!blocked(old, []), 'old centre is free floor');
    const around = route(a, b);
    assert.ok(around.length, 'there is still a way');
    const box = table.box;
    assert.ok(around.every((s) => !(s.x > box.x && s.x < box.x + box.w && s.z > box.z && s.z < box.z + box.d)),
      'no route step inside the moved table');
    assert.ok(around.every((s) => !blocked(s, [])), 'every route step is free floor');
    assert.ok(around.length > straight.length, `the way round is longer (${around.length} > ${straight.length})`);
  } finally { useLayout(undefined); }
  assert.equal(world(), baseline);
});

test('a hidden bed is no hiding spot and no collider', () => {
  const bed = piece('andreiBed');
  const c = centreOf(bed.box);
  const edge = { x: c.x, z: bed.box.z - .3 };
  assert.ok(blocked(c, []) && hideSpots.some((s) => s.id === 'andreiBed') && canHide(edge, 'andreiBed'));
  try {
    useLayout(lay([at('andreiBed', c, 0, { hidden: true })]));
    assert.equal(bed.hidden, true);
    assert.ok(!blocked(c, []), 'no collider');
    assert.ok(!hideSpots.some((s) => s.id === 'andreiBed'), 'not a hiding spot');
    assert.equal(canHide(edge, 'andreiBed'), false);
  } finally { useLayout(undefined); }
  assert.equal(world(), baseline);
});

test('a moved bed hides you at its new place; its hiding box is the moved box', () => {
  const bed = piece('gamingBed');
  const old = { ...bed.box };
  const to = { x: centreOf(old).x + .3, z: centreOf(old).z - 1.0 };
  try {
    useLayout(lay([at('gamingBed', to)]));
    const spot = hideSpots.find((s) => s.id === 'gamingBed')!;
    assert.equal(spot.box, bed.box, 'the hiding spot is the furniture box itself');
    const c = centreOf(spot.box);
    assert.ok(Math.abs(c.x - to.x) < 1e-5 && Math.abs(c.z - to.z) < 1e-5, JSON.stringify(c));
    assert.equal(spotRoom.get('gamingBed'), 'gaming');
    assert.ok(canHide({ x: to.x, z: bed.box.z - .3 }, 'gamingBed'), 'next to the moved bed');
    // A point 0.69 m south of the old bed's edge would reach the old box (if it is free floor), not the new one.
    const south = { x: centreOf(old).x, z: old.z + old.d + .3 };
    if (!blocked(south, [])) assert.equal(canHide(south, 'gamingBed'), false, 'not from the old place');
  } finally { useLayout(undefined); }
  assert.equal(world(), baseline);
});

test('rotation footprint: 90° swaps w and d, 15° grows, 180° keeps', () => {
  const box = { x: 1, z: 2, w: 2, d: 1 };
  const to = { x: 5, z: 5 };
  const r90 = placedBox(box, to, 90);
  assert.ok(Math.abs(r90.w - 1) < 1e-6 && Math.abs(r90.d - 2) < 1e-6);
  assert.deepEqual(centreOf(r90), to);
  const r15 = placedBox(box, to, 15);
  assert.ok(r15.w > 2 && r15.d > 1, JSON.stringify(r15));
  const r180 = placedBox(box, to, 180);
  assert.ok(Math.abs(r180.w - 2) < 1e-6 && Math.abs(r180.d - 1) < 1e-6);
  // Applied: the sofa turned 90° has a deep footprint.
  const sofa = piece('livingSofa'), w = sofa.box.w, d = sofa.box.d;
  try {
    useLayout(lay([at('livingSofa', centreOf(sofa.box), 90)]));
    assert.ok(Math.abs(sofa.box.w - d) < 1e-5 && Math.abs(sofa.box.d - w) < 1e-5);
  } finally { useLayout(undefined); }
  assert.ok(Math.abs(sofa.box.w - w) < 1e-9);
});

test('parseLayout refuses junk, out-of-range, locked and duplicate pieces', () => {
  for (const junk of [null, undefined, 1, 'x', [], {}, { version: 2, pieces: [] }, { version: 1 }, { version: 1, pieces: {} }]) {
    assert.equal(parseLayout(junk), undefined, JSON.stringify(junk));
  }
  const ok = { id: 'coffeeTable', x: 9, z: 3, rot: 15, from: { x: 9.5, z: 2.6 } };
  const parsed = parseLayout({ version: 1, pieces: [
    ok,
    { ...ok, id: 'coffeeTable', x: 1 }, // duplicate
    { ...ok, id: 'fridge', x: 25 }, // out of range
    { ...ok, id: 'kitchenTable', z: -3 },
    { ...ok, id: 'bathtub', from: { x: 1, z: 99 } },
    { ...ok, id: 'sebiDresser' }, { ...ok, id: 'thermostat' }, { ...ok, id: 'sebiNightstand' }, { ...ok, id: 'sebiShelf' },
    { ...ok, id: 'bad id!' }, { ...ok, id: '' }, { ...ok, id: 'x'.repeat(81) }, { ...ok, id: 5 },
    { ...ok, id: 'fridge', x: NaN }, { ...ok, id: 'fridge', rot: 'a' }, { ...ok, id: 'fridge', from: null },
    { ...ok, id: 'fridge', x: Infinity }, 7, null,
    { ...ok, id: 'sebiBed', rot: -90, hidden: 'yes' },
  ] });
  assert.ok(parsed);
  assert.deepEqual(parsed.pieces.map((p) => p.id), ['coffeeTable', 'sebiBed']);
  assert.equal(parsed.pieces[0].x, 9);
  assert.equal(parsed.pieces[1].rot, 270, 'rot normalised to 0..360');
  assert.equal(parsed.pieces[1].hidden, undefined, 'hidden only when true');
  for (const id of LOCKED) assert.ok(!parsed.pieces.some((p) => p.id === id));
});

test('useLayout ignores locked pieces even if they reach it unparsed', () => {
  const dresser = piece('sebiDresser'), before = { ...dresser.box };
  try {
    useLayout(lay([at('sebiDresser', { x: 2, z: 2 }, 0, { hidden: true })]));
    assert.deepEqual(dresser.box, before);
    assert.equal(dresser.hidden, false);
  } finally { useLayout(undefined); }
});

test('pending(): a move already baked in (centre at the target, not at from) is skipped', () => {
  const move: LayoutPiece = { id: 'p', x: 5, z: 5, rot: 0, from: { x: 3, z: 3 } };
  assert.equal(pending(move, { x: 3, z: 3 }), true, 'still at from: apply');
  assert.equal(pending(move, { x: 5.02, z: 5 }), false, 'already at the target: skip');
  assert.equal(pending(move, { x: 4, z: 4 }), true, 'elsewhere: apply');
  assert.equal(pending({ ...move, from: { x: 5, z: 5 } }, { x: 5, z: 5 }), true, 'turned in place: apply');
  // In useLayout: a piece whose measured centre already is the target and differs from `from` keeps its box (no turn).
  const fridge = piece('fridge'), box = { ...fridge.box }, c = centreOf(box);
  try {
    useLayout(lay([{ id: 'fridge', x: c.x, z: c.z, rot: 90, from: { x: c.x - 1, z: c.z } }]));
    assert.deepEqual(fridge.box, box);
  } finally { useLayout(undefined); }
});

test('useLayout(undefined) after a busy layout restores everything exactly; the same layout twice is a no-op', () => {
  const busy = lay([
    at('livingSofa', { x: 10, z: 1.8 }, 15), at('kitchenTable', { x: 10.5, z: 6.5 }, 90),
    at('sebiBed', centreOf(piece('sebiBed').box), 0, { hidden: true }), at('gamingWardrobe', { x: 2.5, z: 10 }, 45),
  ]);
  assert.equal(useLayout(busy), true);
  assert.notEqual(world(), baseline);
  assert.equal(useLayout(JSON.parse(JSON.stringify(busy))), false, 'same layout again: no rebuild');
  // The red-room copy of Sebi's bed follows the real one.
  assert.equal(useLayout(lay([at('sebiBed', { x: 3, z: 2.5 })])), true);
  assert.ok(Math.abs(redSpots[0].box.z - piece('sebiBed').box.z) < 1e-9);
  assert.equal(useLayout(undefined), true);
  assert.equal(world(), baseline);
});

// Reviewer finding 1 (lead): nobody is left inside a piece a layout puts on top of them.
test('layout: a piece moved onto a spawn or onto a player pushes them to the nearest free floor', async () => {
  const { Room } = await import('../server/room.ts');
  const { spawns } = await import('../shared/level/apartment.ts');
  const { freeNear } = await import('../shared/level/motion.ts');
  const table = piece('coffeeTable');
  const from = centreOf(table.box);
  const onSpawn: Layout = { version: 1, space: '', pieces: [{ id: 'coffeeTable', x: spawns[0].x, z: spawns[0].z, rot: 0, from }] };
  useLayout(onSpawn);
  try {
    assert.ok(blocked(spawns[0], []), 'the spawn is under the table');
    const free = freeNear(spawns[0], []);
    assert.ok(!blocked(free, []) && Math.hypot(free.x - spawns[0].x, free.z - spawns[0].z) < .6);
    const room = new Room('CODE', undefined, { ejects: false });
    room.join('a', 'CODE');
    room.pick('a', 'alex');
    room.navigate('select');
    room.navigate(1);
    const alex = room.snapshot().players[0];
    assert.ok(!blocked(alex, []), 'alex starts on free floor');
    // Mid-round: the table moves onto him; relayout() steps him out.
    useLayout({ version: 1, space: '', pieces: [{ id: 'coffeeTable', x: alex.x, z: alex.z, rot: 0, from }] });
    assert.ok(blocked(room.snapshot().players[0], []));
    room.relayout();
    assert.ok(!blocked(room.snapshot().players[0], []), 'alex is out of the table');
  } finally {
    useLayout(undefined);
  }
});
