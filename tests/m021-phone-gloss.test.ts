import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { phoneGloss } from '../shared/level/model.ts';
import { PHONE_PROBE_SIZE, PHONE_PROBE_TOOLS, phoneReflect, probeBox } from '../shared/level/probes.ts';

const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);

test('phone PBR-lite: mirrors mostly reflect, dark metal gets a sheen, gloss adds a little, matte nothing', () => {
  const mirror = phoneGloss(standard({ color: 0xe8eaea, metalness: 1, roughness: .02 }))!;
  assert.equal(mirror.combine, THREE.MixOperation);
  assert.ok(mirror.reflectivity >= .8 && mirror.blur < .5, 'sharp mirror');
  const darkMetal = phoneGloss(standard({ color: 0x202020, metalness: 1, roughness: .3 }))!;
  assert.ok(darkMetal.combine === THREE.MixOperation && darkMetal.reflectivity < .5);
  const lacquer = phoneGloss(standard({ color: 0x8a2020, roughness: .1 }))!;
  assert.equal(lacquer.combine, THREE.AddOperation);
  assert.ok(lacquer.fresnel === 1 && lacquer.reflectivity > .15 && lacquer.reflectivity <= .6, 'grazing strength');
  assert.ok(mirror.fresnel === 0 && darkMetal.fresnel === 0, 'metal reflects flat');
  const satin = phoneGloss(standard({ color: 0x8a2020, roughness: .4 }))!;
  assert.ok(satin.reflectivity < lacquer.reflectivity && satin.blur > lacquer.blur, 'rougher: weaker and blurrier');
  assert.equal(phoneGloss(standard({ color: 0x808080, roughness: .8 })), undefined);
  const photos = standard({ color: 0xf0f0f0, metalness: 1, roughness: .3, map: new THREE.Texture() });
  assert.equal(phoneGloss(photos)?.combine, THREE.AddOperation, 'a printed metal (fridge photos) reflects like lacquer');
  const tiles = standard({ color: 0xe0e0dc, roughness: .2, map: new THREE.Texture() });
  tiles.userData.pbr_kind = 'tile';
  const painted = standard({ color: 0xf0f0f0, metalness: 1, roughness: .3, map: new THREE.Texture() });
  painted.userData.pbr_kind = 'tile';
  assert.equal(phoneGloss(tiles)?.combine, THREE.AddOperation, 'generated detail sets still gloss');
  assert.ok(phoneGloss(painted)?.combine === THREE.AddOperation, 'a mapped metal reflects like lacquer, not a mirror');
});

test('phone reflections patch the real MeshBasic shader: per-fragment, box-projected, mip-blurred', () => {
  const lib = THREE.ShaderLib.basic;
  const shader = { uniforms: THREE.UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader,
    fragmentShader: lib.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  phoneReflect(shader, probeBox('bath2'), 2, 1);
  assert.match(shader.vertexShader, /#ifdef USE_ENVMAP\s+vProbeNormal = [^;]+;\s+vProbeWorld = /, 'only with an envMap');
  // Matte parts of the phone GLB have no normals (pack.mjs): their face normal comes from derivatives, never from objectNormal.
  assert.doesNotMatch(shader.vertexShader, /objectNormal \)/);
  assert.match(shader.fragmentShader, /cross\( dFdx\( vProbeWorld \), dFdy\( vProbeWorld \) \)/);
  assert.match(shader.fragmentShader, /probeView = normalize\( vProbeWorld - cameraPosition \)/);
  assert.match(shader.fragmentShader, /reflectVec = probeParallax\( reflect\( probeView, probeN \) \)/);
  assert.match(shader.fragmentShader, /textureCube\( envMap, envMapRotation \* reflectVec, probeBlur \) : vec4\( 0\.0 \);\s+vec4 envColor = envRaw \* probeFres;/);
  // Clamped: 1 - |dot| can round below 0 for unit vectors, and pow() of a negative base is NaN (black planes).
  assert.match(shader.fragmentShader, /0\.04 \+ 0\.96 \* pow\( max\( 1\.0 - abs\( dot\( probeView, probeN \) \), 0\.0 \), 5\.0 \)/);
  assert.doesNotMatch(shader.fragmentShader, /#include <envmap_fragment>/);
  assert.equal(shader.uniforms.probeBlur.value, 2);
});

test('phone probes: small mipmapped sRGB cubes, one per room and state, no PMREM', () => {
  assert.equal(PHONE_PROBE_TOOLS.pmrem, undefined);
  const target = PHONE_PROBE_TOOLS.cubeTarget(PHONE_PROBE_SIZE);
  assert.ok(PHONE_PROBE_SIZE <= 64 && target.texture.generateMipmaps);
  assert.equal(target.texture.colorSpace, THREE.SRGBColorSpace);
  assert.equal(target.texture.minFilter, THREE.LinearMipmapLinearFilter);
  target.dispose();
});
