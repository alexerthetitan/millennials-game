// M-025 step 1 ("ambient down"): every baked lightmap texel goes through its room's curve (look.ts). The flip to act 3
// changes uniform values only. The shader patches are checked on the real materials loadApartment builds (a tiny
// hand-made glTF with one baked wall per room, loaded in Node), run against three's own ShaderLib sources.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AMBIENT, HORROR_LOOK, LOOK, roomLight, setLook, setOldLook } from '../shared/level/look.ts';
import { loadApartment, torchPatch, TORCH, type ApartmentModel, type Sources } from '../shared/level/model.ts';
import { rooms, type RoomId } from '../shared/level/apartment.ts';

// M-040: these are the rules of the old picture, still there with ?look=old. The new one's: tests/m040-look.test.ts.
setOldLook(true);

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;

test('setLook: acts 1-2 use each room\'s curve and gain, act 3 the horror look, and back', () => {
  setLook(false);
  for (const { id } of rooms) {
    const light = roomLight(id);
    assert.equal(light.curve.value, LOOK[id].curve, id);
    const tint = new THREE.Color(LOOK[id].tint).multiplyScalar(LOOK[id].gain);
    assert.ok(light.tint.value.equals(tint), `${id} tint · gain`);
    assert.ok(LOOK[id].curve > 1 && LOOK[id].gain >= 1, `${id}: the curve darkens the bounce, the gain keeps the lit parts`);
  }
  // Lit walls (0.8) stay about as bright, corners (0.3) lose about half (the point of the step).
  const living = LOOK.living;
  assert.ok(Math.abs(.8 ** living.curve * living.gain - .8) < .06, 'a lit wall keeps its level');
  assert.ok(.3 ** living.curve * living.gain < .3 * .6, 'a bounce-only corner drops');
  const before = roomLight('living');
  setLook(true);
  assert.equal(roomLight('living'), before, 'the same uniform objects (shared by every compiled program)');
  for (const { id } of rooms) {
    assert.equal(roomLight(id).curve.value, HORROR_LOOK.curve, id);
    assert.ok(close(roomLight(id).tint.value.r, HORROR_LOOK.gain), id);
  }
  setLook(false);
  assert.equal(roomLight('bath').curve.value, LOOK.bath.curve);
  assert.equal(roomLight(undefined).curve.value, 1, 'no room: neutral, setLook never touches it');
  assert.ok(roomLight(undefined).tint.value.equals(new THREE.Color(1, 1, 1)));
  assert.ok(AMBIENT.sky < 1.95 && AMBIENT.sun < 1.65 && AMBIENT.environment < 1 && AMBIENT.horrorEnvironment <= .1,
    'fill light below the pre-M-025 values');
});

function shaderOf(lib: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) {
  return { uniforms: THREE.UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader,
    fragmentShader: lib.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
}

/** A glTF with one baked wall per room (POSITION + TEXCOORD_1) and an unbaked one, as one embedded buffer. */
function tinyGltf() {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const uvs = new Float32Array([0, 0, 1, 0, 0, 1]);
  const bytes = new Uint8Array(positions.byteLength + uvs.byteLength * 2);
  bytes.set(new Uint8Array(positions.buffer), 0);
  bytes.set(new Uint8Array(uvs.buffer), positions.byteLength);
  bytes.set(new Uint8Array(uvs.buffer), positions.byteLength + uvs.byteLength);
  const names = [...rooms.map((r) => `shell__${r.id}__walls`), 'loose__thing'];
  const gltf = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: names.map((_, i) => i) }],
    nodes: names.map((name, i) => ({ name, mesh: i })),
    meshes: names.map((name, i) => ({ name, primitives: [{ attributes: i === names.length - 1
      ? { POSITION: 0, TEXCOORD_0: 1 } : { POSITION: 0, TEXCOORD_0: 1, TEXCOORD_1: 2 }, material: 0 }] })),
    materials: [{ name: 'paint', pbrMetallicRoughness: { baseColorFactor: [.8, .8, .8, 1], metallicFactor: 0, roughnessFactor: .9 } }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
      { bufferView: 2, componentType: 5126, count: 3, type: 'VEC2' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: uvs.byteLength },
      { buffer: 0, byteOffset: positions.byteLength + uvs.byteLength, byteLength: uvs.byteLength },
    ],
    buffers: [{ byteLength: bytes.byteLength, uri: 'data:application/octet-stream;base64,' + Buffer.from(bytes).toString('base64') }],
  };
  return 'data:model/gltf+json;base64,' + Buffer.from(JSON.stringify(gltf)).toString('base64');
}

const sources: Sources = { glb: tinyGltf(), manifest: { rooms: {}, bytes: {} }, lightmap: () => undefined, transcoder: '/' };
// KTX2Loader.detectSupport only asks the renderer for compressed formats; nothing renders here.
// three's FileLoader reports progress with the browser's ProgressEvent (for the glTF's embedded buffer).
(globalThis as Record<string, unknown>).ProgressEvent ??= class extends Event {
  lengthComputable: boolean; loaded: number; total: number;
  constructor(type: string, init: { lengthComputable?: boolean; loaded?: number; total?: number } = {}) {
    super(type);
    this.lengthComputable = !!init.lengthComputable; this.loaded = init.loaded ?? 0; this.total = init.total ?? 0;
  }
};
const renderer = { extensions: { has: () => false }, capabilities: {} } as unknown as THREE.WebGLRenderer;

function materialOf(model: ApartmentModel, name: string) {
  let found: THREE.Material | undefined;
  model.root.traverse((node) => {
    if (node instanceof THREE.Mesh && (node.name === name || node.parent?.name === name)) found = node.material as THREE.Material;
  });
  // Batched (merged per room): any mesh of that room.
  if (!found) {
    const room = /^shell__([a-z0-9]+)__/.exec(name)?.[1];
    model.root.traverse((node) => {
      if (!found && node instanceof THREE.Mesh && node.name.includes(room ?? '\0')) found = node.material as THREE.Material;
    });
  }
  return found;
}

/** Every material loadApartment made, by the room whose curve its compiled shader ends up reading. */
function compiled(model: ApartmentModel, lib: 'basic' | 'standard') {
  const seen = new Map<THREE.Material, { shader: THREE.WebGLProgramParametersWithUniforms }>();
  model.root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    for (const material of [node.material].flat() as THREE.Material[]) {
      if (seen.has(material)) continue;
      const shader = shaderOf(THREE.ShaderLib[lib]);
      material.onBeforeCompile(shader, undefined as unknown as THREE.WebGLRenderer);
      seen.set(material, { shader });
    }
  });
  return seen;
}

const BASIC_LINE = 'reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;';
const STANDARD_LINE = 'vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;';
// M-033: the cap on the daylight in act 3's dark rooms goes around it (0 elsewhere: no change).
const CURVED = 'nightCap( pow( max( lightMapTexel.rgb, vec3( 0.0 ) ), vec3( lightCurve ) ) * lightTint )';

test('the source lines the curve replaces still exist in three\'s shaders (an upgrade would silently skip it)', () => {
  assert.ok(THREE.ShaderLib.basic.fragmentShader.includes(BASIC_LINE));
  assert.ok(THREE.ShaderChunk.lights_fragment_maps.includes(STANDARD_LINE));
  assert.ok(THREE.ShaderLib.standard.fragmentShader.includes('#include <lights_fragment_maps>'));
});

for (const profile of ['phone', 'tv'] as const) {
  test(`${profile === 'phone' ? 'phones (MeshBasic + torch)' : 'TV WebGL 2 (bakedOnly)'}: the built materials curve the lightmap with their room's uniforms`, async () => {
    setLook(false);
    const model = await loadApartment(profile, sources, renderer);
    const programs = compiled(model, profile === 'phone' ? 'basic' : 'standard');
    assert.ok(programs.size >= rooms.length, `one material per room at least (${programs.size})`);
    const byRoom = new Map<RoomId, THREE.WebGLProgramParametersWithUniforms>();
    for (const { id } of rooms) {
      const material = materialOf(model, `shell__${id}__walls`)!;
      assert.ok(material, id);
      const { shader } = programs.get(material)!;
      byRoom.set(id, shader);
      const fragment = shader.fragmentShader;
      assert.ok(fragment.includes('uniform float lightCurve;') && fragment.includes('uniform vec3 lightTint;'), `${id}: uniforms declared`);
      if (profile === 'phone') {
        assert.ok(fragment.includes(`reflectedLight.indirectDiffuse += ${CURVED} * lightMapIntensity * RECIPROCAL_PI;`), `${id}: curved line`);
        assert.ok(!fragment.includes(BASIC_LINE), `${id}: original line gone`);
        assert.equal(shader.uniforms.torch, TORCH, 'torch still patched in');
      } else {
        assert.ok(!fragment.includes('#include <lights_fragment_maps>'), 'chunk inlined');
        assert.ok(fragment.includes(`vec3 lightMapIrradiance = ${CURVED} * lightMapIntensity * keyShade + ( bounced(`), `${id}: curved line`);
        assert.ok(!fragment.includes(STANDARD_LINE), `${id}: original line gone`);
        assert.ok(!fragment.includes('iblIrradiance += getIBLIrradiance( geometryNormal );'), 'environment diffuse still dropped');
      }
      // The uniforms are the room's shared objects: setLook moves them without a recompile.
      assert.equal(shader.uniforms.lightCurve, roomLight(id).curve, `${id}: shared curve uniform`);
      assert.equal(shader.uniforms.lightTint, roomLight(id).tint, `${id}: shared tint uniform`);
      assert.equal(shader.uniforms.lightCap, roomLight(id).cap, `${id}: shared cap uniform`);
      // The declaration comes before the use.
      assert.ok(fragment.indexOf('uniform float lightCurve;') < fragment.indexOf('lightCurve )'), `${id}: declared before use`);
    }
    // The flip: same programs (no new onBeforeCompile), new numbers.
    const living = byRoom.get('living')!;
    assert.equal(living.uniforms.lightCurve.value, LOOK.living.curve);
    setLook(true);
    assert.equal(living.uniforms.lightCurve.value, HORROR_LOOK.curve);
    setLook(false);
    if (profile === 'phone') {
      // The unbaked part: torchPatch with no room, so the neutral pair (curve 1, white).
      const loose = materialOf(model, 'loose__thing')!;
      const { shader } = programs.get(loose)!;
      assert.equal(shader.uniforms.lightCurve.value, 1);
      assert.ok(shader.uniforms.lightTint.value.equals(new THREE.Color(1, 1, 1)));
    }
    model.dispose();
  });
}

test('torchPatch with no room: neutral uniforms (curve 1, white tint) that setLook never changes', () => {
  const shader = shaderOf(THREE.ShaderLib.basic);
  torchPatch(shader);
  assert.equal(shader.uniforms.lightCurve, roomLight(undefined).curve);
  assert.equal(shader.uniforms.lightCurve.value, 1);
  assert.ok(shader.uniforms.lightTint.value.equals(new THREE.Color(1, 1, 1)));
  assert.ok(shader.fragmentShader.includes(CURVED), 'the curve is still in the code (as pow(x, 1) · 1)');
  assert.ok(!shader.fragmentShader.includes(BASIC_LINE));
  setLook(true);
  assert.equal(shader.uniforms.lightCurve.value, 1, 'act 3 leaves the neutral pair alone');
  setLook(false);
  const sebi = shaderOf(THREE.ShaderLib.basic);
  torchPatch(sebi, 'sebi');
  assert.equal(sebi.uniforms.lightCurve.value, LOOK.sebi.curve);
});
