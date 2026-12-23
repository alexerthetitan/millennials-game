import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createPile, HEAP_DIM, heapOf } from '../shared/clothes/pile.ts';
import type { Clothes } from '../shared/clothes/models.ts';
import { clearSpot } from '../client/hand.ts';
import { LURE } from '../shared/constants.ts';

// M-059: Sebi's clothes on the floor: which heap a throw is, on every screen, for as long as it lies there.
const clothes = (): Clothes => ({ heaps: [0, 1, 2].map(() => new THREE.BoxGeometry()), folded: new THREE.BoxGeometry(), material: new THREE.MeshStandardMaterial() });
type Pile = ReturnType<typeof createPile>;
const shown = ({ group }: Pile, { heaps }: Clothes) => (group.children as THREE.Mesh[]).filter((m) => m.visible).map((m) => heaps.indexOf(m.geometry)).filter((i) => i >= 0);

test('M-059: three throws in a row are three different heaps', () => {
  for (let id = 1; id < 12; id++) assert.equal(new Set([id, id + 1, id + 2].map(heapOf)).size, 3);
});

test('M-059: a heap keeps its look when an older pile goes', () => {
  const all = clothes(), piles = Array.from({ length: LURE.piles }, createPile);
  for (const pile of piles) pile.dress(all, new THREE.MeshStandardMaterial());
  const lay = (ids: number[]) => piles.map((pile, i) => {
    pile.lay(ids[i] === undefined ? undefined : { id: ids[i], x: ids[i], z: 0 });
    return pile.group.visible ? shown(pile, all) : undefined;
  });
  const before = lay([1, 2, 3]);
  assert.deepEqual(before, [[1], [2], [0]], 'one heap each, all different');
  piles[0].showAll();
  assert.deepEqual(lay([2, 3]), [before[1], before[2], undefined], 'the oldest was picked up');
  assert.deepEqual(lay([2, 3, 4]), [before[1], before[2], [1]], 'and a new one thrown');
  assert.ok(piles[1].group.rotation.y === 3 * 2.4 && piles[1].group.position.x === 3);
});

test('M-059: a pile in a dark room is dim, one in a lit room is not, and it comes back with the light', () => {
  const all = clothes(), dim = all.material.clone(), [here, there] = [createPile(), createPile()];
  for (const pile of [here, there]) pile.dress(all, dim);
  const cloth = ({ group }: Pile) => (group.children as THREE.Mesh[]).filter((m) => m.visible && all.heaps.includes(m.geometry)).map((m) => m.material);
  const lay = (dark: boolean) => { here.lay({ id: 1, x: 0, z: 0 }, dark); there.lay({ id: 2, x: 4, z: 0 }); };
  lay(true);
  assert.ok(cloth(here).length === 1 && cloth(here)[0] === dim, 'the light is off here');
  assert.ok(cloth(there).length === 1 && cloth(there)[0] === all.material, 'and on there');
  lay(false);
  assert.ok(cloth(here).length === 1 && cloth(here)[0] === all.material, 'the light is back');
  assert.equal(dim.map, all.material.map, 'the same picture');
  assert.ok(HEAP_DIM.phone.off < 1 && HEAP_DIM.tv.off < HEAP_DIM.tv.horror && HEAP_DIM.phone.horror === 1);
});

test('M-059: without the files the coloured boxes stay', () => {
  const pile = createPile();
  pile.lay({ id: 5, x: 1, z: 2 });
  assert.equal(pile.group.visible, true);
  assert.equal(pile.group.children.filter((m) => m.visible).length, 4);
});

test('M-059: every page has its own files, and a phone gets the small ones', () => {
  const triangles = (profile: string, name: string) => {
    const file = new URL(`../shared/clothes/${profile}/${name}.glb`, import.meta.url);
    assert.ok(existsSync(file), `${profile} ${name}`);
    const data = readFileSync(file), json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
    return json.accessors[json.meshes[0].primitives[0].indices].count / 3;
  };
  for (const name of ['heap1', 'heap2', 'heap3', 'folded']) {
    assert.ok(triangles('phone', name) < 2700, name);
    assert.ok(triangles('tv', name) <= 6000, name);
  }
});

test('M-059: the folded clothes in the hand stay clear of the buttons', () => {
  assert.deepEqual(clearSpot(844, 390, []), { x: .2, y: -.14 }, 'nothing in the way: where the card has them');
  // As measured on the two phone layouts: USE, the bag, its small DROP.
  for (const [w, h, buttons] of [
    [844, 390, [[668, 774, 240, 345], [317, 527, 311, 356], [532, 584, 319, 347]]],
    [667, 375, [[496, 598, 229, 334], [233, 434, 300, 341], [437, 489, 306, 334]]],
  ] as [number, number, number[][]][]) {
    const { x, y } = clearSpot(w, h, buttons.map(([left, right, top, bottom]) => ({ left, right, top, bottom })));
    const px = h / 2 / Math.tan(Math.PI * 25 / 180) / .46, cx = w / 2 + x * px, cy = h / 2 - y * px, half = .037 * px;
    for (const [left, right, top, bottom] of buttons) assert.ok(cx + half <= left || cx - half >= right || cy + half <= top || cy - half >= bottom, `${w}: ${x} ${y}`);
    assert.ok(cx > w / 2 && cy > h / 2, 'low on the right');
  }
});
