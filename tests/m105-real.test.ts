// M-105: the real-looking animals and wrong things: their files, which pose an animal wears, how a wrong thing burns to ash, the
// chair that is gone from the desk while it hangs from the ceiling. (The curtain over the two feet: m080-curtains.)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { BURNS, createFire } from '../shared/burn.ts';
import { HZ, LAST } from '../shared/constants.ts';
import { ANOMALIES, TOP } from '../shared/level/stairs.ts';
import type { ApartmentModel } from '../shared/level/model.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { createReal, FILES, poseAt, poseCount, poses, unpack, type File } from '../shared/real/models.ts';
import { createWrong } from '../shared/wrong.ts';

const read = (href: string) => JSON.parse(readFileSync(new URL(href), 'utf8')) as File;
const area = (g: THREE.BufferGeometry, first: number, count: number) => {
  const p = g.getAttribute('position'), [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  let sum = 0;
  for (let i = first; i < first + count; i += 3) sum += new THREE.Triangle(a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2)).getArea();
  return sum;
};

test('Every thing has a file for each screen, the phone\'s lighter than the TV\'s', () => {
  for (const [id, files] of Object.entries(FILES)) {
    const [tv, phone] = (['tv', 'phone'] as const).map((screen, i) => {
      const file = read(files[i]);
      assert.deepEqual(Object.keys(file).filter((key) => key === 'tv' || key === 'phone'), [screen], id);
      if (file.bones) return JSON.stringify(file[screen]).length;
      return Object.values(file[screen]!).reduce((sum, packed) => {
        const g = unpack(packed);
        g.computeBoundingBox();
        assert.ok(g.boundingBox!.getSize(new THREE.Vector3()).length() < 3 && !g.boundingBox!.isEmpty(), `${id}: a size in metres`);
        return sum + g.index!.count;
      }, 0);
    });
    assert.ok(phone <= tv, id);
  }
});

test('M-185: no point of an animal faces nowhere: one such, in a lamp, took the whole picture from the TV', () => {
  for (const kind of ['rat', 'ratface', 'roach'] as const) for (const [i, screen] of (['tv', 'phone'] as const).entries()) {
    const file = read(FILES[kind][i]);
    for (const gait of ['walk', 'run'] as const) for (const g of poses(kind, { bones: file.bones!, mesh: file[screen] as never }, gait)) {
      const n = g.getAttribute('normal').array;
      let none = 0;
      for (let k = 0; k < n.length; k += 3) if (!n[k] && !n[k + 1] && !n[k + 2]) none++;
      assert.equal(none, 0, `${kind} ${screen} ${gait}`);
    }
  }
});

test('An animal steps by the ground it covers and rests by the clock, in shapes of its own size', () => {
  for (const kind of ['rat', 'roach'] as const) {
    const file = read(FILES[kind][1]), data = { bones: file.bones!, mesh: file.phone } as unknown as Parameters<typeof poses>[1];
    for (const gait of ['walk', 'run'] as const) {
      if (kind === 'roach' && gait === 'run') continue;
      const made = poses(kind, data, gait), long = kind === 'rat' ? [.1, .5] : [.02, .12];
      assert.equal(made.length, poseCount(kind, gait));
      for (const g of made) {
        g.computeBoundingBox();
        const { min, max } = g.boundingBox!, z = max.z - min.z;
        assert.ok(z > long[0] && z < long[1] && min.y > -.02, `${kind} ${gait}: ${z.toFixed(3)} m long, foot at ${min.y.toFixed(3)}`);
      }
    }
    const moving = new Set<number>(), resting = new Set<number>();
    for (let i = 0; i < 400; i++) { moving.add(poseAt(kind, { moving: true, gone: i * .001, time: 0 })); resting.add(poseAt(kind, { moving: false, gone: .3, time: i * .01 })); }
    assert.ok([...moving].every((p) => p < 8) && moving.size === 8, `${kind}: a stride`);
    assert.ok([...resting].every((p) => p >= 8 && p < poseCount(kind, 'walk')) && resting.size === poseCount(kind, 'walk') - 8, `${kind}: a rest`);
  }
});

test('A thing burns away from where the fire takes hold, whole at first, all gone at the end', () => {
  assert.equal(BURNS, LAST.breakTicks / HZ);
  const thing = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(.6, 1.9, .05), new THREE.MeshBasicMaterial());
  thing.add(box);
  thing.position.set(4, 1, 7);
  const fire = createFire(true), ash = fire.ash(thing, [.5, 0, .5]), [body, burnt, rim] = ash.group.children as THREE.Mesh[];
  assert.ok(!ash.group.visible && body.geometry.drawRange.count === 3, 'something to compile before it burns');
  let steps = 0;
  while (!ash.work(.1)) steps++;
  assert.ok(steps < 5000);
  const drawn = (m: THREE.Mesh) => m.visible ? m.geometry.drawRange.count : 0, full = area(box.geometry.toNonIndexed(), 0, 36);
  ash.burn(0);
  assert.ok(drawn(body) > 0 && Math.abs(area(body.geometry, 0, drawn(body)) - full) < full * .02, 'whole');
  let last = drawn(body), glowed = false;
  for (let t = .1; t <= BURNS; t += .1) { ash.burn(t); assert.ok(drawn(body) <= last); last = drawn(body); glowed ||= drawn(rim) > 0 && drawn(burnt) > 0; }
  assert.ok(glowed, 'an edge that glows, char behind it');
  assert.equal(drawn(body) + drawn(rim) + drawn(burnt), 0, 'gone');
  ash.burn(.7);
  const p = body.geometry.getAttribute('position');
  let low = 0, high = 0;
  for (let i = 0; i < drawn(body); i++) if (p.getY(i) < 1) low++; else high++;
  assert.ok(high > low * 1.5, 'from the foot up');
  ash.rest();
  assert.ok(!ash.ready && !ash.group.visible && body.geometry.drawRange.count === 3);
  fire.dispose();
});

test('Floor 23: the chair hangs from the ceiling and is gone from the desk until it has burnt', (t) => {
  // Its two small drawings need a page; the models do not come without Image.
  const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }), page = globalThis as { document?: unknown };
  page.document = { createElement: () => ({ getContext: () => pen }) };
  t.after(() => { delete page.document; });
  const root = new THREE.Group(), node = new THREE.Group(), seat = new THREE.Mesh(new THREE.BoxGeometry(.5, 1, .5).translate(4.1, .5, 11.4), new THREE.MeshBasicMaterial());
  node.userData.furniture = 'gamingChair';
  // Floor 1's cloth over it, put away by its owner.
  const cloth = new THREE.Mesh(seat.geometry, new THREE.MeshBasicMaterial());
  cloth.visible = false;
  seat.add(cloth);
  root.add(node.add(seat));
  const wrong = createWrong({ root } as unknown as ApartmentModel, true, createReal(true), () => new THREE.Texture(), new THREE.Texture());
  const at = (floor: number, odd: string[], find?: { id: string; tick: number }) => ({ stairs: { floor, odd, find } }) as unknown as Snapshot;
  const see = (state: Snapshot, time: number) => { wrong.update(state, time); wrong.show(undefined); };
  const fires = () => wrong.group.children[0].children.filter((it) => it.type === 'Group' && it.visible), all = ANOMALIES.map(({ id }) => id);
  /** Frames until every fire is made and was drawn once. */
  const settle = (state: Snapshot, time: number) => { for (let i = 0; i < 400; i++) { see(state, time); for (const it of fires()) it.children.forEach((mesh) => (mesh as THREE.Mesh & { onAfterRender: () => void }).onAfterRender()); } };
  see(at(3, []), 0);
  assert.ok(seat.visible);
  see(at(TOP, all), 1);
  assert.ok(!seat.visible);
  settle(at(TOP, all), 1.5);
  assert.equal(fires().length, 0);
  const find = { id: 'chair', tick: 2 * HZ }, rest = ANOMALIES.map(({ id }) => id).filter((id) => id !== 'chair');
  see(at(TOP, rest, find), 2.5);
  assert.ok(!seat.visible, 'burning');
  // Another one is found meanwhile: both burn on.
  see(at(TOP, rest.slice(1), { id: rest[0], tick: 3 * HZ }), 3.1);
  assert.ok(!seat.visible);
  see(at(TOP, rest.slice(1), { id: rest[0], tick: 3 * HZ }), 2 + BURNS + .05);
  assert.ok(seat.visible, 'back at the desk');
  // Two in one tick: the snapshot names one, both burn.
  settle(at(TOP, all), 9);
  see(at(TOP, all.filter((id) => id !== 'chair' && id !== 'tub'), { id: 'tub', tick: 10 * HZ }), 10.1);
  assert.equal(fires().length, 2);
  see(at(TOP, all.filter((id) => id !== 'chair' && id !== 'tub'), { id: 'tub', tick: 10 * HZ }), 10.2 + BURNS);
  assert.equal(fires().length, 0);
  see(at(TOP, all), 20);
  assert.ok(!seat.visible);
  wrong.bare();
  assert.ok(seat.visible, 'for the reflections');
  see(at(TOP, all), 20.1);
  see(at(3, []), 10);
  assert.ok(seat.visible && !cloth.visible, 'the cloth of another floor stays put away');
  // A page that comes while the chair burns: it hangs there until its fire is made, then burns.
  const late = at(TOP, all.filter((id) => id !== 'chair'), { id: 'chair', tick: 30 * HZ });
  see(late, 31);
  settle(late, 31.2);
  assert.ok(fires().length === 1 && !seat.visible);
  see(late, 31.3 + BURNS);
  assert.ok(seat.visible);
  for (const a of ANOMALIES) {
    const g = wrong.shape(a);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    assert.ok(a.x > min.x - .1 && a.x < max.x + .1 && a.z > min.z - .1 && a.z < max.z + .1 && a.y > min.y - .1 && a.y < max.y + .1, `${a.id}: its outline is where it is aimed at`);
  }
  wrong.dispose();
});
