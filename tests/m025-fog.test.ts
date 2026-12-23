// M-025 step 5: fog on every page from creation (look.ts FOG and HAZE, world.ts fogFor). Acts 1–2: a low haze in the
// colour of the room being drawn (TV feed) or the eye's room (phone); act 3: black and close (phone as M-024, the TV
// gentler), red in the red room on a phone; a ghost spectator on a phone has none. The fog object never changes
// (identity or type), so nothing recompiles.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Room } from '../server/room.ts';
import { RED, roomAt, rooms, type RoomId } from '../shared/level/apartment.ts';
import { FOG, HAZE, LOOK, setOldLook } from '../shared/level/look.ts';
import { createWorld, NIGHT } from '../shared/world.ts';

// M-040: these are the rules of the old picture, still there with ?look=old. The new one's: tests/m040-look.test.ts.
setOldLook(true);

const ids = rooms.map((r) => r.id) as RoomId[];
const largest = (id: RoomId) => rooms.find((r) => r.id === id)!.areas.reduce((a, b) => (a.w * a.d >= b.w * b.d ? a : b));
const middle = (id: RoomId) => { const a = largest(id); return { x: a.x + a.w / 2, z: a.z + a.d / 2 }; };
const hex = (c: string) => new THREE.Color(c).getHex();
const RED_FOG = hex('#16040a');

function world(security: boolean, attach = true) {
  const ctx = new Proxy({}, { get: (_t, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
  const w = createWorld(security);
  if (attach) {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    root.updateMatrixWorld(true);
    const model = { root, leaves: new Map(), shapes: new Map(), byRoom: new Map(), lightmaps: [], mirrors: [],
      thermostat: [], surfaces: () => [], coat: () => new THREE.MeshBasicMaterial(), relight() {}, setDark() {}, setWindows() {}, showView: () => false, paintDoor() {}, dispose() {} };
    w.attach(model as never);
  }
  return w;
}
function snapshot(act: number, dark: string[] = []) {
  const room = new Room('FOGT');
  return { ...room.snapshot(), act, dark } as ReturnType<Room['snapshot']>;
}
function fogOf(w: ReturnType<typeof createWorld>) {
  const fog = w.scene.fog;
  assert.ok(fog instanceof THREE.Fog, 'linear THREE.Fog');
  return fog;
}
function expect(fog: THREE.Fog, [near, far]: readonly number[], colour: number, what: string) {
  assert.equal(fog.near, near, `${what}: near`);
  assert.equal(fog.far, far, `${what}: far`);
  assert.equal(fog.color.getHex(), colour, `${what}: colour #${fog.color.getHexString()} vs #${colour.toString(16)}`);
}

test('look.ts: every room has a haze and a tint; the numbers are sane', () => {
  for (const id of ids) {
    assert.doesNotThrow(() => new THREE.Color(HAZE[id]), id);
    assert.match(LOOK[id].tint, /^#[0-9a-f]{6}$/i, id);
  }
  for (const page of [FOG.phone, FOG.tv]) {
    for (const [near, far] of [page.day, page.horror]) assert.ok(near > 0 && far > near, `${near}..${far}`);
    assert.ok(page.horror[1] < page.day[1], 'act 3 is closer than the day haze');
  }
  assert.ok(FOG.tv.horror[1] > FOG.phone.horror[1], 'the TV\'s act 3 is gentler than the phone\'s');
  assert.deepEqual([...FOG.phone.horror], [1.2, 8.5], 'the phone\'s act 3 stays M-024\'s');
  assert.ok(FOG.none[0] >= 50, 'none is far away');
});

test('fog exists from creation on both pages (before a model and before the first snapshot)', () => {
  for (const security of [true, false]) {
    const w = world(security, false);
    expect(fogOf(w), (security ? FOG.tv : FOG.phone).day, hex(NIGHT), security ? 'TV' : 'phone');
  }
});

test('TV: showRoom(id) sets the room\'s haze and the day numbers; act 3 black and the gentler horror numbers', () => {
  const w = world(true);
  const fog = fogOf(w);
  w.update(snapshot(1) as never);
  for (const id of ids) { w.showRoom(id); expect(fog, FOG.tv.day, hex(HAZE[id]), `act 1 ${id}`); }
  w.update(snapshot(1, ['sebi']) as never);
  w.showRoom('sebi');
  expect(fog, FOG.tv.day, hex(NIGHT), 'a switched-off room sinks into the dark (lead, after the step 5 review)');
  w.update(snapshot(3) as never);
  for (const id of ids) { w.showRoom(id); expect(fog, FOG.tv.horror, hex(NIGHT), `act 3 ${id}`); }
  w.showRoom(RED.door);
  expect(fog, FOG.tv.horror, hex(NIGHT), 'act 3, the red camera');
  w.update(snapshot(1) as never);
  w.showRoom('kitchen');
  expect(fog, FOG.tv.day, hex(HAZE.kitchen), 'back to act 1');
  assert.equal(w.scene.fog, fog, 'same fog object');
});

test('phone: view(eye) sets the eye\'s room haze; act 3 black, red in the red room; outside the flat the hall', () => {
  const w = world(false);
  const fog = fogOf(w);
  w.update(snapshot(1) as never);
  for (const id of ids) {
    assert.equal(roomAt(middle(id)), id, `${id}: the test eye is in the room`);
    w.view(middle(id), 0);
    expect(fog, FOG.phone.day, hex(HAZE[id]), `act 1 ${id}`);
  }
  w.view({ x: -20, z: -20 }, 0);
  expect(fog, FOG.phone.day, hex(HAZE.hall), 'outside every room roomAt() falls back to the hall');
  w.update(snapshot(3) as never);
  for (const id of ids) { w.view(middle(id), 0); expect(fog, FOG.phone.horror, hex(NIGHT), `act 3 ${id}`); }
  const sebi = middle('sebi');
  w.view({ x: sebi.x + RED.dx, z: sebi.z }, 0);
  expect(fog, FOG.phone.horror, RED_FOG, 'act 3, inside the red room');
  w.view(middle('hall'), 0);
  expect(fog, FOG.phone.horror, hex(NIGHT), 'back out of the red room');
  assert.equal(w.scene.fog, fog, 'same fog object');
});

test('phone: the flip itself (update to act 3 without a new view) already gives the horror fog', () => {
  const w = world(false);
  const fog = fogOf(w);
  w.update(snapshot(1) as never);
  w.view(middle('living'), 0);
  w.update(snapshot(3) as never);
  expect(fog, FOG.phone.horror, hex(NIGHT), 'right after the flip');
  w.update(snapshot(1) as never);
  expect(fog, FOG.phone.day, hex(HAZE.living), 'back to act 1 keeps the eye\'s room haze');
});

test('phone: a ghost spectator has no fog, in any act and any room; back from it the fog returns', () => {
  const w = world(false);
  const fog = fogOf(w);
  w.update(snapshot(1) as never);
  w.view(middle('kitchen'), 0);
  w.setSpectator(true);
  assert.deepEqual([fog.near, fog.far], [...FOG.none], 'act 1');
  for (const id of ids) { w.view(middle(id), 0); assert.deepEqual([fog.near, fog.far], [...FOG.none], `act 1 ${id}`); }
  for (const id of ids) { w.showRoom(id); assert.deepEqual([fog.near, fog.far], [...FOG.none], `act 1 camera ${id}`); }
  w.update(snapshot(3) as never);
  assert.deepEqual([fog.near, fog.far], [...FOG.none], 'act 3');
  for (const id of ids) { w.showRoom(id); assert.deepEqual([fog.near, fog.far], [...FOG.none], `act 3 camera ${id}`); }
  w.view(middle('living'), 0);
  assert.deepEqual([fog.near, fog.far], [...FOG.none], 'act 3 eye');
  w.setSpectator(false);
  expect(fog, FOG.phone.horror, hex(NIGHT), 'alive again in act 3');
  assert.equal(w.scene.fog, fog, 'same fog object');
});

test('the fog never changes identity or type (no recompile) through acts, rooms, switches and spectating', () => {
  for (const security of [true, false]) {
    const w = world(security);
    const fog = fogOf(w);
    const steps: (() => void)[] = [
      () => w.update(snapshot(1) as never), () => w.showRoom('living'), () => w.view(middle('sebi'), 0),
      () => w.update(snapshot(1, ['living', 'hall']) as never), () => w.update(snapshot(3) as never),
      () => w.showRoom(RED.door), () => w.view({ x: middle('sebi').x + RED.dx, z: middle('sebi').z }, 0),
      () => w.setSpectator(true), () => w.setSpectator(false), () => w.update(snapshot(1) as never),
    ];
    for (const [i, step] of steps.entries()) {
      step();
      assert.equal(w.scene.fog, fog, `${security ? 'TV' : 'phone'} step ${i}: same object`);
      assert.equal(Object.getPrototypeOf(w.scene.fog), THREE.Fog.prototype, `step ${i}: still linear Fog`);
    }
  }
});
