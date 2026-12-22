// M-043: the ten objects of the red room, each with its real and its wrong look, all built at load. A draw only shows
// and hides them; an object that is not drawn is exactly the real room's mesh.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { ApartmentModel } from '../shared/level/model.ts';
import { clues, drawClues } from '../shared/level/red.ts';
import { createRedRoom } from '../shared/redroom.ts';

const ctx = new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 10 }) : () => {}, set: () => true });

/** Sebi's room as the TV has it: the pagoda, a shelf below it, the clock and the leaves merged into one mesh. */
function flat() {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  const list = [box(.08, .13, .08, 4.718, 1.735, 1.17), box(.14, .038, .57, 4.718, 1.62, 1.335), box(.1, .1, .1, 3.878, .56, .645), box(.4, .5, .4, 1.25, .7, 3.977)];
  const merged = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    merged.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list.flatMap((g) => [...g.getAttribute(name).array])), size));
  }
  const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial());
  const root = new THREE.Group();
  root.add(mesh);
  return { mesh, model: { root, leaves: new Map(), shapes: new Map(), byRoom: new Map([['sebi', [mesh]]]), thermostat: [], paintDoor() {} } as unknown as ApartmentModel };
}

for (const phone of [true, false]) {
  test(`M-043 (${phone ? 'phone' : 'TV'}): a draw shows five wrong looks, the rest is the real room; nothing is made mid-round`, () => {
    Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
    const { mesh, model } = flat();
    const before = mesh.geometry.getAttribute('position').count;
    const red = createRedRoom(model, phone);
    assert.equal(mesh.geometry.getAttribute('position').count, before, 'the real room is not cut');
    assert.equal(mesh.geometry.index, null);
    const nodes: THREE.Object3D[] = [];
    red.holder.traverse((node) => nodes.push(node));
    const state = (drawn: string[]) => ({ act: 3, players: [], red: { thermostat: 'ice' as const, drawn, found: [], opened: true } });
    const shown = (drawn: string[]) => { red.update(state(drawn), undefined, 0); return new Set(nodes.filter((n) => n.visible)); };
    const real = shown([]);
    let last: string[] = [];
    const ids = clues.map((c) => c.id);
    for (const id of ids) {
      const now = shown([id]);
      assert.ok([...now].some((n) => !real.has(n)), `${id} has a wrong look`);
      // These replace the real object; the others lie over it.
      assert.equal([...real].some((n) => !now.has(n)), ['sign', 'clock', 'pagoda', 'plant'].includes(id), `${id}: the real one`);
    }
    for (let round = 0; round < 10; round++) {
      last = drawClues(last);
      const wrong = [...shown(last)].filter((n) => !real.has(n)), each = last.map((id) => [...shown([id])].filter((n) => !real.has(n)));
      assert.deepEqual(new Set(wrong), new Set(each.flat()));
    }
    assert.deepEqual(shown([]), real, 'back to the real room');
    const after: THREE.Object3D[] = [];
    red.holder.traverse((node) => after.push(node));
    assert.equal(after.length, nodes.length);
    assert.equal(model.byRoom.get('sebi')!.length, 2, 'LIVE LAUGH LOVE hangs in the real room too');
    red.dispose();
  });
}
