// M-040 step A2: acts 1-2 show the bake as it is through AgX; act 3 (and ?look=old) keep the old picture. Only numbers
// change between them.
import { viewSheets } from '../shared/level/view.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { rooms } from '../shared/level/apartment.ts';
import { createKeyLight, KEYS } from '../shared/level/keylight.ts';
import { AMBIENT, dayFog, EXPOSURE, fill, FOG, HORROR_LOOK, roomLight, setLook, setOldLook, TONE } from '../shared/level/look.ts';
import { tone, useTone } from '../shared/level/tone.ts';
import { createWorld, DAY_GAIN, DAYLIGHT } from '../shared/world.ts';

const white = new THREE.Color(1, 1, 1);

test('acts 1-2: every room as baked, lit or switched off; act 3 the old horror look; the same uniforms', () => {
  const before = roomLight('sebi');
  setLook(false, ['sebi']);
  assert.equal(TONE.value, 1);
  for (const { id } of rooms) {
    assert.equal(roomLight(id).curve.value, 1, id);
    assert.ok(roomLight(id).tint.value.equals(white), id);
  }
  setLook(true, []);
  assert.equal(TONE.value, 0);
  assert.equal(roomLight('sebi'), before);
  for (const { id } of rooms) assert.equal(roomLight(id).curve.value, HORROR_LOOK.curve, id);
  setLook(false, []);
});

test('the fill light, the key and the fog follow the act; act 3 has the numbers it had', () => {
  setLook(false, []);
  assert.deepEqual([...dayFog('phone')], [...FOG.none]);
  assert.ok(fill().environment < AMBIENT.environment);
  const key = createKeyLight(new THREE.Scene(), true);
  key.locate(new THREE.Group());
  key.aim('living');
  assert.ok(Math.abs(key.light.intensity - KEYS.living.intensity * fill().key) < 1e-9);
  setLook(true, []);
  assert.equal(fill().sky, AMBIENT.sky);
  assert.equal(fill().sun, AMBIENT.sun);
  assert.equal(fill().key, 1);
  setLook(false, []);
});

test('phones: no warm pool on top of the bake, and it comes back with the old picture', () => {
  const scene = new THREE.Scene(), key = createKeyLight(scene, true);
  key.locate(new THREE.Group());
  const lit = () => scene.children.filter((c) => c.name.startsWith('key-pool-') && c.visible).length;
  key.pools([], false);
  assert.equal(lit(), 0);
  setOldLook(true);
  key.pools([], false);
  assert.equal(lit(), rooms.length);
  setOldLook(false);
});

test('tone mapping: one shader for both, the sign of the exposure picks', () => {
  const renderer = { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1 } as unknown as THREE.WebGLRenderer;
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  try {
    useTone(renderer, 'none');
    assert.equal(renderer.toneMapping, THREE.CustomToneMapping);
    assert.equal(renderer.toneMappingExposure, EXPOSURE);
    assert.match(THREE.ShaderChunk.tonemapping_pars_fragment, /toneMappingExposure > 0\.0 \) return AgXToneMapping\( color \);\s+return color;/);
    // A second page start (a restored context) finds the chunk already changed.
    useTone(renderer, 'aces');
    assert.match(THREE.ShaderChunk.tonemapping_pars_fragment, /return ACESFilmicToneMapping\( - color \);/);
    setLook(true, []);
    tone(renderer);
    assert.ok(renderer.toneMappingExposure < 0);
  } finally {
    THREE.ShaderChunk.tonemapping_pars_fragment = chunk;
    setLook(false, []);
  }
});

// The world's little signs are drawn on canvases: a stand-in page, as in tests/m025-fog.test.ts.
const pen = new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 1 }) : () => pen, set: () => true }) as never;
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => pen, style: {}, append() {}, addEventListener() {}, setAttribute() {} }), body: { append() {} } };

test('world: no haze and the reference sky in act 1 on both pages', () => {
  for (const security of [true, false]) {
    const w = createWorld(security);
    w.setSkyGain(3.4);
    w.view({ x: 9, z: 2 }, 0);
    const fog = w.scene.fog as THREE.Fog;
    assert.deepEqual([fog.near, fog.far], [...FOG.none]);
    assert.ok(new THREE.Color(DAYLIGHT).multiplyScalar(DAY_GAIN).r < 2.4, 'under the bloom threshold: no veil over the room');
  }
});

test('the window view: one sheet a window, on the outer face, seen from inside', () => {
  const box = (x: number) => new THREE.Box3(new THREE.Vector3(x, .9, 1), new THREE.Vector3(x + .1, 2.3, 3));
  const mesh = viewSheets([box(0), box(10)], 5, new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld();
  const hit = (x: number, dx: number) => new THREE.Raycaster(new THREE.Vector3(x, 1.6, 2), new THREE.Vector3(dx, 0, 0)).intersectObject(mesh)[0]?.point.x;
  assert.ok(Math.abs(hit(5, -1) - 0) < 1e-6);
  assert.ok(Math.abs(hit(5, 1) - 10.1) < 1e-6);
  assert.equal(hit(-5, 1) > 5, true, 'from outside the near sheet is not drawn');
});
