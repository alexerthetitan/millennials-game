// M-106: what the pages make of the server's ticks: the film's moment, the jaw, the lids, the sounds; and the head's loose pieces in both models.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EYE_HEIGHT, GRANNY_TIMES as T, HZ } from '../shared/constants.ts';
import type { Adverts } from '../shared/granny/act.ts';
import { eyesAt, FILM, jawAt, hersOf, momentOf, momentsOf, movedSince, musicAt, strokesOf, throatAt, veilAt } from '../shared/granny/attack.ts';
import { beatsOf } from '../shared/granny/beats.ts';
import { sinkAt } from '../shared/granny/grapple.ts';
import { createHead } from '../shared/granny/head.ts';
import type { GrannyView } from '../shared/protocol.ts';

const her = (granny: Partial<GrannyView>): Adverts => ({ kind: 'adverts', tv: 'adverts', since: 0, breaks: 1, takes: [0, 0, 0], signal: 1, aerial: { angle: 0 }, key: { pull: 0 }, film: { from: 0, at: 0 }, granny: { act: 'hold', since: 100, x: 8, z: 3, yaw: 0, look: 0, ...granny } });
/** The whole attack as a page sees it, 60 times a second, held for `ticks`. */
function* seen(ticks: number) {
  const out = 100 + ticks;
  for (let tick = 100; tick < out + T.upTicks; tick += HZ / 60) {
    const p = tick < out ? her({ grip: { who: 'rada', out } }) : her({ act: tick < out + T.throwTicks ? 'throw' : 'slam', since: out, out: [{ who: 'rada', since: out }] });
    yield { tick, m: momentOf(p, tick / HZ, 'rada')! };
  }
}

test('the film runs forward, without a jump, however long she holds them', () => {
  for (const ticks of T.hold) {
    let last: number = FILM.grab, eye = EYE_HEIGHT;
    for (const { tick, m } of seen(ticks)) {
      assert.ok(m, `a moment at ${tick}`);
      assert.ok(m.t >= last - 1e-9 && m.t - last < .05, `from ${last} to ${m.t}`);
      last = m.t;
      const look = throatAt(m, tick / HZ, EYE_HEIGHT, sinkAt(m.t), false);
      assert.ok(Math.abs(look.y - eye) < .16, `the eye goes from ${eye.toFixed(2)} to ${look.y.toFixed(2)} at ${m.t.toFixed(2)}`);
      eye = look.y;
      for (const k of ['shut', 'lid', 'veil'] as const) assert.ok(look[k] >= 0 && look[k] <= 1, k);
      assert.ok(Math.abs(jawAt(m).x) < .05);
      const { shut } = eyesAt(m);
      assert.ok(shut >= 0 && shut <= 1);
    }
    assert.ok(last > FILM.up - .05);
    assert.ok(Math.abs(eye - EYE_HEIGHT) < .02, 'on their feet again');
  }
});
test('they see when they fly, the lids are down before it, and open again at the end', () => {
  const at = (t: number) => throatAt({ who: 'rada', t, early: t, late: t, extra: 0, key: 1 }, t, EYE_HEIGHT, .2, false);
  assert.ok(at(3.32).lid > .9);
  assert.ok(at(3.8).lid < .3);
  assert.ok(at(5.55).lid > .9);
  assert.equal(at(FILM.up).lid, 0);
});
test('calm: nothing rolls or shakes, no lids; evenly dark', () => {
  for (const { tick, m } of seen(T.hold[0])) {
    const { roll, aside, along, lid, shut, lens } = throatAt(m, tick / HZ, EYE_HEIGHT, 0, true);
    assert.deepEqual([roll, aside, along, lid, shut, lens], [0, 0, 0, 0, 0, 0]);
  }
});
test('moved out of the way: black at the tick they are moved, and not one before', () => {
  const p = her({ out: [{ who: 'klax', since: 200, dark: true }] });
  assert.equal(movedSince(p, 'rada', 11), undefined);
  assert.equal(veilAt(0), 0);
  assert.equal(veilAt(movedSince(p, 'klax', (200 + T.dark[0]) / HZ)!), 1);
  assert.equal(veilAt(T.dark[1] / HZ), 0);
  assert.equal(hersOf(p, 11), undefined, 'nobody throws them');
});
test('a longer way: more strokes of the jaw, and as many sounds of teeth', () => {
  assert.deepEqual(strokesOf(0), [...FILM.strokes]);
  const extra = (T.hold[1] - T.hold[0]) / HZ, list = strokesOf(extra);
  assert.ok(list.length > FILM.strokes.length + 4);
  list.forEach((at, i) => { if (i) assert.ok(at - list[i - 1] > .15 && at - list[i - 1] < .45); });
  assert.equal(beatsOf(extra).filter((b) => b.own?.startsWith('teeth')).length, list.length);
  assert.equal(new Set(beatsOf(extra).map((b) => b.id)).size, beatsOf(extra).length);
});
test('the music: from when she gets up, lower in the hold, gone at the slam', () => {
  const at = (act: GrannyView['act'], shut = false) => musicAt(her({ act }), shut);
  assert.equal(at('sit'), 0);
  assert.equal(at('stand'), at('chase'));
  assert.ok(at('hold') > 0 && at('hold') < at('chase'));
  assert.ok(at('slam') > 0, 'the door is not shut yet');
  assert.equal(at('slam', true), 0);
  assert.equal(at('back'), 0);
});
test('the next one already: the first still flies and gets up on their own screen; she looks at the second', () => {
  const p = her({ since: 212, grip: { who: 'alex', out: 280 }, out: [{ who: 'rada', since: 200 }] }), s = 213 / HZ;
  assert.deepEqual(momentsOf(p, s).map((m) => m.who), ['alex', 'rada']);
  assert.equal(hersOf(p, s)!.who, 'alex');
  assert.ok(Math.abs(momentOf(p, s, 'rada')!.t - (FILM.out + 13 / HZ)) < 1e-9);
  // Still after them: the throw is over for her, not for whom she threw.
  const after = her({ act: 'chase', since: 205, out: [{ who: 'rada', since: 200 }] });
  assert.ok(hersOf(after, 206 / HZ)!.left! < 1);
  assert.equal(hersOf(after, 211 / HZ), undefined);
  assert.ok(momentOf(after, 211 / HZ, 'rada'));
});
for (const file of ['tv', 'phone']) test(`${file}: jaw, eyes and lids are found on the head, move, and go back`, async () => {
  (globalThis as { self?: unknown }).self ??= globalThis;
  const bytes = readFileSync(new URL(`../shared/granny/${file}/granny.glb`, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.setKTX2Loader({ load: (_: string, ok: (t: THREE.Texture) => void) => ok(new THREE.CompressedTexture([], 1, 1)) } as never);
  const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer, '');
  const mesh = scene.getObjectByName('Bunica_HeadPossessed') as THREE.SkinnedMesh, start = performance.now(), head = createHead(mesh, new THREE.MeshBasicMaterial());
  console.log(`${file}: ${(performance.now() - start).toFixed(0)} ms`);
  assert.equal(head.lids.length, 2);
  scene.updateMatrixWorld(true);
  const points = mesh.geometry.attributes.position.array as Float32Array, base = points.slice(), bone = mesh.skeleton.bones.find((b) => b.name === 'Head')!;
  const at = bone.getWorldPosition(new THREE.Vector3());
  head.set({ jaw: { x: .043, y: -.012 }, look: at.clone().add(new THREE.Vector3(.1, .1, .5)), yaw: 0, pitch: 0, shut: .5 });
  const moved = points.reduce((n, v, i) => n + Number(i % 3 === 0 && Math.abs(v - base[i]) > .001), 0);
  assert.ok(moved > 250 && moved < points.length / 3 * .6, `${moved} points move`);
  assert.ok(head.lids.every((lid) => lid.visible));
  // Over the eyes, in front of her face, a few centimetres wide.
  scene.updateMatrixWorld(true);
  for (const lid of head.lids) {
    const box = new THREE.Box3().setFromObject(lid), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()).sub(at);
    assert.ok(size.x > .01 && size.x < .05, `a lid ${size.x.toFixed(3)} m wide`);
    assert.ok(c.z > .03 && c.z < .2 && c.y > 0 && c.y < .2, `a lid at ${c.toArray().map((v) => v.toFixed(3))}`);
  }
  head.set(undefined);
  assert.ok(points.every((v, i) => Math.abs(v - base[i]) < 1e-6));
  assert.ok(head.lids.every((lid) => !lid.visible));
});
