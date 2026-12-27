// M-149: the flat's surfaces: which kind each is, the switches, the pictures made in the page, and the phones' shader.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { doors, rooms } from '../shared/level/apartment.ts';
import { torchPatch } from '../shared/level/model.ts';
import { lampOf, sheetOf, skinOf, SURFACE, surfacePatch, surfaces, WEAR, WORN, wornMap } from '../shared/level/surfaces.ts';
import { probeBox } from '../shared/level/probes.ts';
import { file } from './model-file.ts';

const made = (name: string, map = '', kind?: string, more: THREE.MeshStandardMaterialParameters = {}) => {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, ...more }); m.name = name; m.map = new THREE.Texture(); m.map.name = map;
  if (kind) m.userData.pbr_kind = kind; return m;
};

test('M-149: each surface has its kind; pictures, glass, metal and plants stay as they are', () => {
  const kind = (...of: Parameters<typeof made>) => skinOf(made(...of))?.kind;
  assert.equal(kind('paint_living', 'white_plaster_02_diff_2k'), 'plaster');
  assert.equal(kind('floor_rectangular_parquet', 'rectangular_parquet_diff_2k'), 'planks');
  assert.equal(kind('floor_dark_wooden_planks', 'dark_wooden_planks_diff_2k'), 'planks');
  assert.equal(kind('floor_grey_marble', 'floor_grey_marble', 'ceramic'), 'tile');
  assert.equal(kind('tiles_wall_7x7', 'wall_tiles_7x7', 'ceramic'), 'tile');
  assert.equal(kind('door_oak', 'oak_veneer_01_diff_2k'), 'wood');
  assert.equal(kind('liv_sofa_fabric', 'rough_linen_diff_1k'), 'cloth');
  assert.equal(kind('liv_chair_leather', 'fabric_leather_02_diff_1k'), 'leather');
  assert.equal(kind('liv_black_plastic', 'plastic_matte_diff', 'plastic_matte'), 'plain');
  for (const name of ['liv_leaf_painting', 'liv_shelf_prints', 'sebi_scroll_1', 'gaming_print', 'liv_mirror', 'sebi_thermostat_lcd', 'potted_plant_04', 'kit_fridge_magnets']) assert.equal(kind(name), undefined, name);
  assert.equal(kind('liv_steel', 'metal_brushed_diff', 'metal_brushed', { metalness: 1 }), undefined);
  assert.equal(kind('door_frosted', 'glass_diff', 'glass', { transparent: true }), undefined);
});

test('M-149: every painted wall and every floor of the packed flat gets a skin', () => {
  const names = file(new URL('../shared/apartment/tv/apartment.glb', import.meta.url).href).json.materials.map((m) => m.name).filter((name) => /^(paint|floor|tiles)_/.test(name));
  assert.ok(names.length > 12);
  for (const name of names) assert.ok(skinOf(made(name)), name);
});

test('M-149: each part can be switched off alone', () => {
  surfaces('none'); assert.ok(Object.values(SURFACE).every((it) => it.value === 0));
  surfaces('wear'); assert.equal(SURFACE.wear.value, 1); assert.equal(SURFACE.grain.value, 0);
  surfaces('all'); assert.ok(Object.values(SURFACE).every((it) => it.value === 1));
});

test('M-149: the pictures repeat without a seam and are neither light nor dark on the whole', () => {
  for (const kind of ['plaster', 'cloth', 'planks'] as const) {
    const { data, width } = sheetOf(kind, 256).image as { data: Uint8Array; width: number };
    let sum = 0, seam = 0, inside = 0;
    for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) sum += data[(y * width + x) * 4 + 2]!;
    for (let y = 0; y < width; y++) { const at = (x: number) => data[(y * width + x) * 4 + 3]!; seam += Math.abs(at(width - 1) - at(0)); inside += Math.abs(at(99) - at(100)); }
    assert.ok(Math.abs(sum / width / width - 127.5) < 2, kind);
    assert.ok(seam < inside * 2 + width, kind);
  }
});

test('M-149: the worn places: dust at the walls, marks at the doors, the whole flat inside the picture', () => {
  const { data } = wornMap().image as { data: Uint8Array }, at = (x: number, z: number) => { const i = (Math.floor(z / WORN.metres * WORN.size) * WORN.size + Math.floor(x / WORN.metres * WORN.size)) * 4; return [data[i]!, data[i + 1]!, data[i + 2]!]; };
  for (const { areas } of rooms) for (const a of areas) assert.ok(a.x + a.w < WORN.metres && a.z + a.d < WORN.metres);
  for (const { box } of doors) assert.ok(at(box.x + box.w / 2, box.z + box.d / 2)[2]! > 200);
  const { min, max } = probeBox('living'), middle = at((min.x + max.x) / 2, (min.z + max.z) / 2);
  assert.ok(at(min.x + .02, 2.5)[0]! > 180 && middle[0]! < 60);
});

test('M-149: the phones\' shader takes the patch, and the old grain is back when it is off', () => {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  torchPatch(shader, 'living', 0, undefined, .1);
  surfacePatch(shader, made('paint_living'), lampOf(probeBox('living')));
  assert.match(shader.fragmentShader, /surfaceTorch \* \( torch \*/);
  assert.equal(shader.uniforms.weave!.value, 0);
  // pow() of a negative number is undefined on phones (everything below a hand's height); an unbent surface must keep its light exactly.
  assert.doesNotMatch(shader.fragmentShader.slice(shader.fragmentShader.indexOf('surfaceHome =')).split('surfaceWear );')[0]!, /pow\(/);
  const add = String(WEAR.bend).replace('.', '\\.');
  assert.match(shader.fragmentShader, new RegExp(`max\\( dot\\( surfaceBent, surfaceTo \\), 0\\.0 \\) \\+ ${add} \\) / \\( max\\( dot\\( surfaceN, surfaceTo \\), 0\\.0 \\) \\+ ${add} \\)`));
  // Xer, 27 Dec: less grime by day than under the torch.
  assert.ok(WEAR.day < .5); assert.match(shader.fragmentShader, /surfaceDay = mix\( 1\.0, 0\.\d+, newLook \)/);
  surfaces('none'); assert.equal(shader.uniforms.weave!.value, .1); surfaces('all');
  assert.throws(() => surfacePatch({ uniforms: { weave: { value: 0 } }, vertexShader: '', fragmentShader: '' } as unknown as THREE.WebGLProgramParametersWithUniforms, made('paint_living'), new THREE.Vector3()), /torchPatch/);
});

test('M-149: dark corners lie in the room’s own corners, not in the middle of a wall with a corner behind it', () => {
  const data = wornMap().image.data!, area = rooms.find((r) => r.id === 'living')!.areas[0]!;
  const near = (x: number, z: number) => data[(Math.floor(z / WORN.metres * WORN.size) * WORN.size + Math.floor(x / WORN.metres * WORN.size)) * 4 + 1]! / 255;
  assert.ok(near(area.x + .02, area.z + .06) > .7);
  for (let z = area.z + 1; z < area.z + area.d - 1; z += .1) assert.ok(near(area.x + .02, z) < .1, `at ${z}`);
});
