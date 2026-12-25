// M-040 part B: the measured light people and doors stand in, and the shaders that use it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createStanding, lightAt, nine } from '../shared/characters/light.ts';
import { points } from '../shared/characters/light-data.ts';
import { dress, personShader, personVertex, soakedShader } from '../shared/characters/person.ts';
import { PARTS, soakedPart } from '../shared/sebi/rig.ts';
import { TONE } from '../shared/level/look.ts';
import { aimProbes, probeBox } from '../shared/level/probes.ts';
import { rooms } from '../shared/level/apartment.ts';

const level = (light: THREE.Vector3[]) => light[0].x + light[0].y + light[0].z;

test('M-040: every room has measured light; a lamp switched off takes its light away', () => {
  const rest = nine(), lamp = nine();
  for (const { id } of rooms) {
    const spot = points.find((p) => p.room === id);
    assert.ok(spot, id);
    assert.ok(lightAt(id, spot.x, spot.z, false, rest, lamp), id);
    const lit = level(rest) + level(lamp);
    assert.ok(lit > .05, `${id} is lit: ${lit}`);
    lightAt(id, spot.x, spot.z, true, rest, lamp);
    assert.ok(level(rest) + level(lamp) < lit * .97, `${id} without its lamp (by a window the day stays)`);
  }
  assert.equal(lightAt('stairs', 0, 0, false, rest, lamp), false, 'nobody measured the stairs');
});

test('M-040: the light changes without a jump along a walk, and eases through a doorway', () => {
  const rest = nine(), lamp = nine(), spots = points.filter((p) => p.room === 'living');
  const [a, b] = [spots[0], spots[spots.length - 1]];
  let last = NaN;
  for (let i = 0; i <= 200; i++) {
    lightAt('living', a.x + (b.x - a.x) * i / 200, a.z + (b.z - a.z) * i / 200, false, rest, lamp);
    const now = level(rest) + level(lamp);
    if (i) assert.ok(Math.abs(now - last) < .08, `step ${i}: ${last} to ${now}`);
    last = now;
  }
  const standing = createStanding(), hall = points.find((p) => p.room === 'hall')!;
  standing.at('living', a.x, a.z, false, 0);
  const before = level(standing.rest) + level(standing.lamp);
  standing.at('hall', hall.x, hall.z, true, 1 / 60);
  const next = level(standing.rest) + level(standing.lamp);
  for (let i = 0; i < 120; i++) standing.at('hall', hall.x, hall.z, true, 1 / 60);
  const after = level(standing.rest) + level(standing.lamp);
  assert.ok(Math.abs(next - before) < Math.abs(after - before) * .5, 'one frame does not do it');
});

test('M-040: the person shaders fit the chunks of this three, and mix everything new by the look', () => {
  const lib = THREE.ShaderLib.standard, fragment = personShader(lib.fragmentShader), vertex = personVertex(lib.vertexShader);
  assert.match(vertex, /shadowNormalBias \* mix\( 1\.0, 0\.200, newLook \)/);
  assert.match(fragment, /texture2D\( map, vMapUv, newLook \* -1\.500 \)/);
  assert.match(fragment, /irradiance = mix\( irradiance, onBody \* PI, newLook \)/);
  assert.match(fragment, /roughnessFactor = mix\( roughnessFactor, bodyRough, newLook \)/);
  assert.equal(fragment.split('float keySeen').length, 2);
});

test('M-040: dress() gives every mesh of a model one light and lets shadows fall on it', () => {
  const model = new THREE.Group(), skin = new THREE.MeshStandardMaterial(), a = new THREE.Mesh(undefined, skin), b = new THREE.Mesh(undefined, skin);
  model.add(a, b);
  const light = dress(model);
  assert.equal(model.userData.light, light);
  assert.equal(a.material, b.material);
  assert.ok(a.receiveShadow && b.receiveShadow);
});

test('M-040: the hall reflects from its mirror in acts 1-2 and from its middle in act 3, in every material at once', () => {
  const was = TONE.value;
  try {
    TONE.value = 1;
    const { position } = probeBox('hall'), fresh = position.toArray();
    TONE.value = 0;
    aimProbes();
    assert.notDeepEqual(position.toArray(), fresh);
    assert.equal(probeBox('hall').position, position, 'one vector for all');
  } finally { TONE.value = was; aimProbes(); }
});

test('M-033: the possessed layer fits the person shader, does nothing at WET 0, and leaves his face without blood', () => {
  const base = personShader(THREE.ShaderLib.standard.fragmentShader);
  const hands = soakedShader(base, { channel: 'g', skin: true, eyes: false }), head = soakedShader(base, { skin: true, eyes: true });
  assert.match(hands, /float bloodOn = wet \* texture2D\( bloodMap, vMapUv \)\.g;/);
  assert.match(head, /float bloodOn = 0\.0;/);
  for (const shader of [hands, head]) {
    assert.match(shader, /dampOn = wet \*/);
    assert.match(shader, /if \( wet \* torch > 0\.0 \)/);
    assert.equal(shader.split('uniform float wet;').length, 2);
    assert.ok(shader.indexOf('float bloodOn') < shader.indexOf('mix( roughnessFactor, 0.340, dampOn )'));
  }
});

test('M-033 with M-070: blood on the clothes, hands and forearms of the final Sebi, wet eyes, none on face, mouth or lashes', () => {
  const worn = Object.fromEntries(Object.keys(PARTS).map((name) => [name, soakedPart(name)]));
  assert.deepEqual(worn, {
    M12_Linen_Body: { channel: 'r', skin: false, eyes: false }, Hands_B: { channel: 'g', skin: true, eyes: false }, M13_Hands_Tripo: { channel: 'b', skin: true, eyes: false },
    SV3_Head: { channel: undefined, skin: true, eyes: false }, SV3_Face: { channel: undefined, skin: true, eyes: false }, SV2_Eye: { channel: undefined, skin: false, eyes: true },
    SV3_Mouth: undefined, SV2_Short: undefined,
  });
  assert.equal(soakedPart('nobody'), undefined);
  // The eyeballs' own: wet, no blood, no damp, and their glow is kept.
  const eyes = soakedShader(personShader(THREE.ShaderLib.standard.fragmentShader), soakedPart('SV2_Eye')!);
  assert.match(eyes, /eyeOn = wet \*/);
  assert.match(eyes, /float bloodOn = 0\.0;/);
  assert.doesNotMatch(eyes, /totalEmissiveRadiance \*= 1\.0 - 0\.85/);
  // The wall's lift of the skin is not on its blood.
  const base = personShader(THREE.ShaderLib.standard.fragmentShader);
  assert.match(soakedShader(base, soakedPart('Hands_B')!), /\* diffuse \* unlit, bloodOn/);
  assert.match(soakedShader(base, soakedPart('M12_Linen_Body')!), /\* diffuse, bloodOn/);
  // M-113: the torch lights his own colours.
  assert.match(soakedShader(base, soakedPart('Hands_B')!), /torchHere \* diffuseColor\.rgb \* torchOnHim/);
});
