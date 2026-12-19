// M-025 step 3: one shadow-casting key light, moved to the room being drawn (shared/level/keylight.ts). Every room
// gets a key (under its lamp node, else the middle of its largest area); a dark room, no room or the horror act only
// set numbers (intensity 0, the phone catcher's opacity 0); the light never stops casting (no recompile).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Room } from '../server/room.ts';
import { RED, rooms, WALL_HEIGHT, type RoomId } from '../shared/level/apartment.ts';
import { createKeyLight, KEYS, SHADOW } from '../shared/level/keylight.ts';
import { createWorld } from '../shared/world.ts';

const ids = rooms.map((r) => r.id) as RoomId[];
const largest = (id: RoomId) => rooms.find((r) => r.id === id)!.areas.reduce((a, b) => (a.w * a.d >= b.w * b.d ? a : b));
const middle = (id: RoomId) => { const a = largest(id); return { x: a.x + a.w / 2, z: a.z + a.d / 2 }; };
const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} vs ${b}`);

/** A fake model root: a small lamp box (named like the GLB node) hanging in the middle of each room that has one. */
function lampRoot(offset = { x: .3, z: -.2 }, bottom = 2.3) {
  const root = new THREE.Group();
  for (const id of ids) {
    const name = KEYS[id].lamp;
    if (!name) continue;
    const at = middle(id);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.4, .2, .4), new THREE.MeshBasicMaterial());
    lamp.name = name;
    lamp.position.set(at.x + offset.x, bottom + .1, at.z + offset.z);
    root.add(lamp);
  }
  root.updateMatrixWorld(true);
  return root;
}

test('every room has a key with a sane colour, intensity and cone', () => {
  assert.deepEqual(Object.keys(KEYS).sort(), [...ids].sort());
  for (const id of ids) {
    const k = KEYS[id];
    assert.ok(k.intensity > 0 && k.angle > 20 && k.angle < 90, id);
    assert.doesNotThrow(() => new THREE.Color(k.colour), id);
  }
});

test('createKeyLight: one casting SpotLight in the scene; the phone gets a catcher, the TV none', () => {
  for (const phone of [false, true]) {
    const scene = new THREE.Scene();
    const key = createKeyLight(scene, phone);
    assert.ok(key.light instanceof THREE.SpotLight);
    assert.equal(key.light.parent, scene);
    assert.equal(key.light.target.parent, scene, 'the target is in the scene (its matrix updates)');
    assert.equal(key.light.castShadow, true);
    assert.equal(key.light.shadow.mapSize.x, SHADOW.size);
    assert.equal(key.light.intensity, 0, 'dark until aimed');
    assert.equal(scene.children.filter((c) => (c as THREE.Light).isLight).length, 1, 'one light');
    if (phone) {
      assert.ok(key.catcher && key.catcher.parent === scene && key.catcher.receiveShadow);
      assert.ok(key.catcher.material instanceof THREE.ShadowMaterial);
      assert.equal(key.catcher.material.opacity, 0);
    } else assert.equal(key.catcher, undefined);
  }
});

test('locate() without lamp nodes: every room\'s key hangs over its largest area\'s middle, pointing down', () => {
  const key = createKeyLight(new THREE.Scene(), false);
  key.locate(new THREE.Group());
  for (const id of ids) {
    key.aim(id);
    const at = middle(id);
    close(key.light.position.x, at.x, `${id} x`);
    close(key.light.position.z, at.z, `${id} z`);
    close(key.light.position.y, WALL_HEIGHT - .2, `${id} y`);
    assert.deepEqual(key.light.target.position.toArray(), [at.x, 0, at.z], `${id} aims straight down`);
    close(key.light.intensity, KEYS[id].intensity, `${id} intensity`);
    close(key.light.angle, THREE.MathUtils.degToRad(KEYS[id].angle), `${id} cone`);
    assert.equal(key.light.color.getHex(), new THREE.Color(KEYS[id].colour).getHex(), `${id} colour`);
    // The matrices are current right away (the TV renders feeds back to back without a scene update).
    close(key.light.matrixWorld.elements[12], at.x, `${id} matrix x`);
    close(key.light.target.matrixWorld.elements[14], at.z, `${id} target matrix z`);
  }
});

test('locate() with lamp nodes: the key hangs just under the lamp; rooms without a lamp node fall back', () => {
  const key = createKeyLight(new THREE.Scene(), false);
  key.locate(lampRoot());
  for (const id of ids) {
    key.aim(id);
    const at = middle(id);
    if (KEYS[id].lamp) {
      close(key.light.position.x, at.x + .3, `${id} x`);
      close(key.light.position.z, at.z - .2, `${id} z`);
      close(key.light.position.y, Math.min(2.3 - .08, WALL_HEIGHT - .2), `${id} y under the lamp`);
    } else {
      close(key.light.position.x, at.x, `${id} x (no lamp)`);
      close(key.light.position.y, WALL_HEIGHT - .2, `${id} y (no lamp)`);
    }
  }
  // A lamp hung higher than the ceiling margin is clamped under the ceiling.
  const high = createKeyLight(new THREE.Scene(), false);
  high.locate(lampRoot(undefined, WALL_HEIGHT));
  high.aim('living');
  close(high.light.position.y, WALL_HEIGHT - .2, 'clamped');
});

test('aim(): a dark room, no room or on=false: intensity 0 and catcher 0; the light keeps casting', () => {
  const scene = new THREE.Scene();
  const key = createKeyLight(scene, true);
  key.locate(new THREE.Group());
  const catcher = key.catcher!;
  const states: [RoomId | undefined, boolean, boolean][] = [];
  for (const id of ids) states.push([id, true, true], [id, false, false]);
  states.push([undefined, true, false], [undefined, false, false]);
  for (const [id, on, lit] of states) {
    key.aim(id, on);
    assert.equal(key.light.castShadow, true, `${id} ${on}: still casting`);
    assert.equal(key.light.parent, scene, `${id} ${on}: still in the scene`);
    if (lit) {
      close(key.light.intensity, KEYS[id!].intensity, `${id} lit`);
      close(catcher.material.opacity, SHADOW.catcher, `${id} catcher shows`);
    } else {
      assert.equal(key.light.intensity, 0, `${id} ${on}: dark`);
      assert.equal(catcher.material.opacity, 0, `${id} ${on}: catcher hidden`);
    }
    // Lead (review finding 2): off, no shadow map renders and no catcher draws (neither is in a program key).
    assert.equal(catcher.visible, lit, 'the catcher draws only while its room is lit');
    assert.equal(key.light.shadow.autoUpdate, lit, 'the shadow map renders only while its room is lit');
  }
  // The dev scale: 0 darkens a lit room, 1 restores it.
  key.scale = 0;
  key.aim('sebi');
  assert.equal(key.light.intensity, 0);
  key.scale = 1;
  key.aim('sebi');
  close(key.light.intensity, KEYS.sebi.intensity, 'scale 1');
});

test('the phone catcher lies just over the floor and covers the aimed room only', () => {
  const key = createKeyLight(new THREE.Scene(), true);
  key.locate(new THREE.Group());
  const c = key.catcher!;
  for (const room of rooms) {
    key.aim(room.id);
    assert.ok(c.position.y > 0 && c.position.y < .05, `y ${c.position.y}`);
    const box = new THREE.Box3().setFromObject(c);
    for (const a of room.areas) {
      assert.ok(box.min.x <= a.x + 1e-6 && box.max.x >= a.x + a.w - 1e-6, `${room.id} x`);
      assert.ok(box.min.z <= a.z + 1e-6 && box.max.z >= a.z + a.d - 1e-6, `${room.id} z`);
    }
    const x0 = Math.min(...room.areas.map((a) => a.x)), x1 = Math.max(...room.areas.map((a) => a.x + a.w));
    assert.ok(box.min.x >= x0 - 1e-6 && box.max.x <= x1 + 1e-6, `${room.id}: no further than its own floor`);
  }
});

test('caster(): every mesh under an object casts; receiver() makes every mesh receive', () => {
  const key = createKeyLight(new THREE.Scene(), false);
  const group = new THREE.Group();
  const a = new THREE.Mesh(), b = new THREE.Mesh(), sprite = new THREE.Sprite();
  group.add(a, sprite);
  a.add(b);
  key.caster(group);
  assert.equal(a.castShadow && b.castShadow, true);
  assert.equal(sprite.castShadow, false, 'name tags never cast');
  key.receiver(group);
  assert.equal(a.receiveShadow && b.receiveShadow, true);
});

function world(security: boolean) {
  const ctx = new Proxy({}, { get: (_t, k) => k === 'measureText' ? () => ({ width: 10 }) : () => {}, set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
  const w = createWorld(security);
  const root = lampRoot();
  const flat = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  root.add(flat);
  const model = { root, leaves: new Map(), shapes: new Map(), byRoom: new Map(), lightmaps: [], mirrors: [],
    thermostat: [], setDark() {}, setWindows() {}, paintDoor() {}, dispose() {} };
  w.attach(model as never);
  return { w, flat };
}
function snapshot(act: number, dark: string[]) {
  const room = new Room('KEYL');
  return { ...room.snapshot(), act, dark } as ReturnType<Room['snapshot']>;
}

test('world (TV): showRoom moves the one key to each feed\'s room; dark room, act 3 and the red camera only darken it', () => {
  const { w, flat } = world(true);
  const light = w.keyLight;
  assert.equal(flat.receiveShadow, true, 'TV: the flat receives');
  w.update(snapshot(1, []) as never);
  const seen: string[] = [];
  for (const id of ['living', 'sebi'] as RoomId[]) {
    w.showRoom(id);
    const at = middle(id);
    close(light.position.x, at.x + .3, `${id} x`);
    close(light.position.z, at.z - .2, `${id} z`);
    close(light.intensity, KEYS[id].intensity, `${id} lit`);
    seen.push(light.position.toArray().join());
  }
  assert.notEqual(seen[0], seen[1], 'the light moved');
  w.update(snapshot(1, ['sebi']) as never);
  w.showRoom('sebi');
  assert.equal(light.intensity, 0, 'dark room');
  w.showRoom('living');
  close(light.intensity, KEYS.living.intensity, 'the lit room next to it');
  w.update(snapshot(3, []) as never);
  for (const id of ids) { w.showRoom(id); assert.equal(light.intensity, 0, `act 3 ${id}`); }
  w.showRoom(RED.door);
  assert.equal(light.intensity, 0, 'red room camera');
  assert.equal(light.castShadow, true);
});

test('world (phone): view() keeps the key in the eye\'s room; outside the flat and in the red room it is dark', () => {
  const { w } = world(false);
  const light = w.keyLight;
  w.update(snapshot(1, []) as never);
  for (const id of ['living', 'sebi', 'kitchen'] as RoomId[]) {
    w.view(middle(id), 0);
    close(light.intensity, KEYS[id].intensity, `${id} lit`);
    close(light.position.x, middle(id).x + .3, `${id} x`);
  }
  w.update(snapshot(1, ['kitchen']) as never);
  w.view(middle('kitchen'), 0);
  assert.equal(light.intensity, 0, 'switched off');
  w.update(snapshot(3, []) as never);
  w.view(middle('living'), 0);
  assert.equal(light.intensity, 0, 'act 3');
  const sebi = middle('sebi');
  w.view({ x: sebi.x + RED.dx, z: sebi.z }, 0);
  assert.equal(light.intensity, 0, 'red room');
  assert.equal(light.castShadow, true);
});

test('(tester-3 bug) keylight.ts locate(): a lamp node emptied by batch() (kitchen pendant) must not put the key at the origin', () => {
  const root = new THREE.Group();
  const empty = new THREE.Group();
  empty.name = KEYS.kitchen.lamp!;
  root.add(empty);
  const key = createKeyLight(new THREE.Scene(), false);
  key.locate(root);
  key.aim('kitchen');
  const a = rooms.find((r) => r.id === 'kitchen')!.areas[0];
  const p = key.light.position;
  assert.ok(p.x >= a.x && p.x <= a.x + a.w && p.z >= a.z && p.z <= a.z + a.d,
    `kitchen key at ${p.toArray()} is outside the kitchen (${a.x}..${a.x + a.w}, ${a.z}..${a.z + a.d}); ceiling ${WALL_HEIGHT}`);
});

test('(tester-3 bug) world.ts attach(): the red-room copy receives shadows like the flat (else new TV pipelines at the flip)', () => {
  const ctx = new Proxy({}, { get: (_t, k) => k === 'measureText' ? () => ({ width: 10 }) : () => {}, set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
  const w = createWorld(true);
  const root = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  root.add(bed);
  const model = { root, leaves: new Map(), shapes: new Map(), byRoom: new Map([['sebi', [bed]]]), lightmaps: [], mirrors: [],
    thermostat: [], setDark() {}, setWindows() {}, paintDoor() {}, dispose() {} };
  w.attach(model as never);
  const red = w.scene.getObjectByName('red')!;
  const copies: THREE.Mesh[] = [];
  red.traverse((m) => { if ((m as THREE.Mesh).isMesh && (m as THREE.Mesh).geometry === bed.geometry) copies.push(m as THREE.Mesh); });
  assert.equal(bed.receiveShadow, true, 'the flat receives');
  assert.ok(copies.length > 0, 'the bed is copied into the red room');
  for (const copy of copies) assert.equal(copy.receiveShadow, bed.receiveShadow, 'the red-room copy receives too');
});
