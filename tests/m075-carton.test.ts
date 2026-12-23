// M-075: the taped carton on the balcony: what the server says of it, when its sound plays, and how it opens and shuts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { Items } from '../server/items.ts';
import { cues } from '../shared/cues.ts';
import { createCarton, flapAt, inSight, TIMES } from '../shared/carton.ts';
import { CARTON, pageSlot, slotIn, containerById } from '../shared/level/items.ts';
import { ro } from '../shared/strings.ro.ts';
import type { ApartmentModel, PieceSkin } from '../shared/level/model.ts';
import type { Snapshot } from '../shared/protocol.ts';

/** A stack as model.ts hands it over: the modelled top carton, and the stack's card and tape. */
function stack() {
  const mesh = (w: number, h: number, d: number, x: number, y: number, z: number, name: string) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.setAttribute('uv1', g.attributes.uv.clone());
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name }));
    m.position.set(x, y, z);
    return m;
  };
  const piece = new THREE.Group(), top = mesh(.36, .33, .48, .49, .967, 4.002, 'cardboard_box_01');
  const parts = [mesh(.6, .8, 1, .5, .4, 4.27, 'sebi_cardboard'), mesh(.05, .001, 1, .5, .801, 4.27, 'sebi_packing_tape')];
  piece.add(top, ...parts);
  piece.updateMatrixWorld(true);
  const model = { surfaces: () => parts.map((m) => ({ name: m.material.name, mesh: m })), coat: () => new THREE.MeshBasicMaterial(), relight() {} } as unknown as ApartmentModel;
  const skin: PieceSkin = { id: CARTON, material: top.material, uv1: [.5, .5], box: new THREE.Box3().setFromObject(top), top };
  return { model, skin, top, piece };
}
const view = { open: false, untaped: false, now: 0, snap: false, dark: false, horror: false, note: true };
const seen = (group: THREE.Object3D) => { let n = 0; group.traverse((o) => { if (o.visible && ((o as THREE.Sprite).isSprite || (o as THREE.Mesh).isMesh)) n++; }); return n; };

test('the tape is off for good once somebody opens the carton, and only that piece has any', () => {
  const items = new Items(() => 0);
  assert.equal(items.view(0).untaped, undefined);
  items.toggle('sebiDresser', 10, false);
  assert.equal(items.view(10).untaped, undefined);
  items.toggle(CARTON, 20, false);
  assert.equal(items.view(20).untaped, true);
  assert.ok(items.view(20).open.includes(CARTON), 'open at once: nobody waits for the picture');
  items.toggle(CARTON, 200, false);
  assert.equal(items.view(200).untaped, true);
});

test('the tape is heard once; shutting and opening again sound like a cupboard', () => {
  const items = new Items(() => 0);
  const snap = (tick: number) => ({ phase: 'playing', tick, act: 1, players: [], closed: [], windows: [], water: [], clothes: [], items: items.view(tick) }) as unknown as Snapshot;
  const step = (tick: number) => { const before = snap(tick - 1); items.toggle(CARTON, tick, false); return cues(before, snap(tick)).map((c) => c.name); };
  assert.deepEqual(step(100), ['boxOpen']);
  assert.deepEqual(step(300), ['cupboardClose']);
  assert.deepEqual(step(500), ['cupboardOpen']);
});

test('the flaps: one after another, all still in time, shut again flat', () => {
  const starts = [0, 1, 2, 3].map((i) => { for (let t = 0; t < 2; t += .01) if (flapAt('first', i, t) > .1) return t; return Infinity; });
  assert.ok(starts[2] < starts[3] && starts[3] < starts[0] && starts[0] < starts[1], starts.join());
  for (let i = 0; i < 4; i++) {
    assert.ok(Math.abs(flapAt('first', i, 1.3) - 1) < .06, 'first, 1.3 s');
    assert.ok(Math.abs(flapAt('again', i, .5) - 1) < .04, 'again, .5 s');
    assert.equal(flapAt('shut', i, 0), 1);
    assert.equal(flapAt('shut', i, .35), 0);
    // Shut while it was half open: from there, no jump.
    assert.equal(flapAt('shut', i, 0, .4), .4);
    // No jump where the clip ends either.
    for (const way of ['first', 'again'] as const) assert.ok(Math.abs(flapAt(way, i, TIMES[way].end - 1e-6) - 1) < .005, way);
  }
  assert.ok(!inSight('first', .3) && inSight('first', .4), 'hidden until the flaps move');
  assert.ok(!inSight('shut', .3));
});

test('it opens, shuts and opens again; a late page sees it as it ended', () => {
  const { model, skin, top, piece } = stack(), carton = createCarton(model, skin)!;
  assert.ok(!piece.children.includes(top), 'the modelled carton is gone');
  const plank = new THREE.Object3D(), bucket = new THREE.Object3D();
  carton.update({ ...view, snap: true });
  assert.deepEqual(carton.flaps, [0, 0, 0, 0]);
  assert.ok(!carton.place('scandura', plank));
  const shut = seen(carton.group), still = shut + 1;
  assert.equal(shut, 2, 'at rest its card is one mesh, the tape another (the note needs a page)');
  // Its box: no wider than the old one, a little under its top.
  carton.group.updateMatrixWorld(true);
  const size = new THREE.Box3();
  carton.group.children[0].traverse((o) => { if (o instanceof THREE.Mesh && o.visible) size.expandByObject(o); });
  assert.ok(size.max.y < 1.16 && size.min.x > .28 && size.max.x < .7, JSON.stringify(size));
  let most = 0;
  for (let ms = 0; ms <= 2500; ms += 16) { carton.update({ ...view, open: true, untaped: true, now: 1000 + ms }); most = Math.max(most, seen(carton.group)); }
  assert.ok(most > still + 20 && most <= still + 54, 'dust and crumbs: ' + (most - still));
  assert.equal(seen(carton.group), still, 'and none left');
  assert.deepEqual(carton.flaps, [1, 1, 1, 1]);
  assert.ok(carton.place('scandura', plank) && carton.place('galeata', bucket));
  const at = plank.position.clone();
  // Shut and open again: no dust.
  for (let ms = 0; ms <= 400; ms += 16) carton.update({ ...view, untaped: true, now: 5000 + ms });
  assert.deepEqual(carton.flaps, [0, 0, 0, 0]);
  assert.equal(seen(carton.group), shut, 'no paper in a shut box');
  assert.ok(!carton.place('galeata', bucket));
  for (let ms = 0; ms <= 700; ms += 16) { carton.update({ ...view, open: true, untaped: true, now: 6000 + ms }); assert.ok(seen(carton.group) <= still + 4, 'no dust'); }
  assert.equal(seen(carton.group), still);
  assert.deepEqual(carton.flaps, [1, 1, 1, 1]);
  // Opened again before it had shut: the things stay in sight.
  carton.update({ ...view, untaped: true, now: 7000 });
  carton.update({ ...view, untaped: true, now: 7100 });
  for (let ms = 0; ms <= 700; ms += 16) { carton.update({ ...view, open: true, untaped: true, now: 7110 + ms }); assert.ok(carton.place('galeata', bucket)); }
  // A page that came late: the same picture at once.
  const late = createCarton(...Object.values((({ model: m, skin: s }) => ({ m, s }))(stack())) as [ApartmentModel, PieceSkin])!, other = new THREE.Object3D();
  late.update({ ...view, open: true, untaped: true, now: 50, snap: true });
  assert.deepEqual(late.flaps, [1, 1, 1, 1]);
  assert.ok(late.place('scandura', other) && other.position.distanceTo(at) < .01);
  assert.equal(seen(late.group), still);
  // A new round: taped and shut.
  carton.update({ ...view, now: 9000, snap: true });
  assert.deepEqual(carton.flaps, [0, 0, 0, 0]);
});

test('a page or any other thing in it stands inside the picture; without the modelled carton the old lid stays', () => {
  const { model, skin } = stack(), carton = createCarton(model, skin)!, o = new THREE.Object3D();
  carton.update({ ...view, open: true, untaped: true, snap: true });
  for (const put of [() => carton.placePage(o), () => carton.place('cheie', o)]) {
    assert.ok(put());
    assert.ok(skin.box.clone().expandByScalar(.15).containsPoint(o.position));
  }
  const c = containerById(CARTON)!;
  assert.ok(Math.hypot(pageSlot(c).x - o.position.x, pageSlot(c).z - o.position.z) < .6 && slotIn(c, 0, 2).y > .8, 'near where USE aims');
  assert.equal(createCarton(model, { ...skin, top: undefined }), undefined);
});

test('the words on it, and its sound', () => {
  assert.deepEqual(ro.boxNote, ['NU UMBLA', '(Sebi)']);
  assert.ok(readFileSync('shared/audio/sfx/boxOpen.m4a').length > 10_000);
});
