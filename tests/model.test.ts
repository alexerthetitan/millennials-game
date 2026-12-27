import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { glossy, glows, IBL_DIFFUSE, mirrorLike, phoneColour, roomOf, targetKeyOf } from '../shared/level/model.ts';
import { pickQuality, QUALITIES } from '../shared/quality.ts';
import { doors, rooms } from '../shared/level/apartment.ts';
import { hideSpots } from '../shared/level/motion.ts';

test('the real apartment meshes name their USE targets like the outline keys', () => {
  assert.deepEqual(targetKeyOf('door__living', {}), ['door:living:closed']);
  assert.deepEqual(targetKeyOf('door__living__glass', {}), ['door:living:closed']);
  assert.deepEqual(targetKeyOf('shell__hall__frame_kitchen_a', {}), ['door:kitchen:open']);
  assert.deepEqual(targetKeyOf('shell__living__jamb_living_head', {}), ['door:living:open']);
  assert.deepEqual(targetKeyOf('shell__hall__frame_front_a', {}), [], 'the front door never opens');
  assert.deepEqual(targetKeyOf('shell__gaming__switch', {}), ['light:gaming']);
  assert.deepEqual(targetKeyOf('shell__gaming__switch_rocker', {}), ['light:gaming']);
  assert.deepEqual(targetKeyOf('sebi__decor__thermostat', {}), ['thermostat:sebi']);
  assert.deepEqual(targetKeyOf('andrei__andreiBed', { furniture: 'andreiBed' }), ['hide:andreiBed']);
  assert.deepEqual(targetKeyOf('living__livingSofa', { furniture: 'livingSofa' }), ['sit:livingSofa']);
  assert.deepEqual(targetKeyOf('living__livingTable', { furniture: 'livingTable' }), [], 'only what USE is for keeps a shape');
  // Every gameplay target has a name the Blender side produces (tools/blender/shell.py, tools/rooms/README.md).
  for (const door of doors) assert.deepEqual(targetKeyOf(`door__${door.id}`, {}), [`door:${door.id}:closed`]);
  for (const room of rooms) assert.deepEqual(targetKeyOf(`shell__${room.id}__switch`, {}), [`light:${room.id}`]);
  for (const spot of hideSpots) assert.ok(targetKeyOf(`x__${spot.id}`, { furniture: spot.id }).includes(`hide:${spot.id}`));
});

test('TV quality: ?quality= overrides, auto starts high and steps down to medium then low', () => {
  assert.equal(pickQuality('').name, 'high');
  assert.equal(pickQuality('?quality=medium').name, 'medium');
  assert.equal(pickQuality('?quality=low&fps=1').name, 'low');
  assert.equal(pickQuality('?quality=ultra').name, 'high');
  assert.equal(QUALITIES.high.post, true, 'SSAO + bloom only on high');
  assert.equal(QUALITIES.medium.post, false);
  assert.equal(QUALITIES.high.lower, QUALITIES.medium);
  assert.equal(QUALITIES.medium.lower, QUALITIES.low);
  assert.equal(QUALITIES.low.lower, undefined);
  assert.ok(QUALITIES.low.scale < QUALITIES.medium.scale && QUALITIES.medium.scale < QUALITIES.high.scale);
  const monitor = readFileSync('host/monitor.ts', 'utf8');
  assert.match(monitor, /slow = shouldStepDown\(window_\) \? slow \+ 1 : 0;\s+const step = slow >= STEP_DOWN\.windows \? stepDown\(quality,/,
    'auto steps down after STEP_DOWN.windows slow or hitchy windows in a row (M-021)');
  assert.match(monitor, /useTone\(renderer, 'aces'\)/, 'the WebGL wall keeps ACES for act 3 (M-040: AgX before it)');
});

test('phones stay light: no post-processing, base colour + lightmap only, capped pixel ratio', () => {
  const play = readFileSync('client/play.ts', 'utf8');
  assert.match(play, /files = full \? 'tv' : 'phone'/, 'M-062: only a laptop asks for more');
  assert.match(play, /startApartment\(files/);
  assert.match(play, /ratio = full \? .*? : Math\.min\(LIGHTER\.ratios\[lighter\.step - 3\] \?\? 1\.5, devicePixelRatio\)/);
  assert.doesNotMatch(play, /createPost|UnrealBloom|EffectComposer/);
  const model = readFileSync('shared/level/model.ts', 'utf8');
  assert.match(model, /profile === 'phone'\s*\n?\s*\? new THREE\.MeshBasicMaterial/);
});

test('TV post: the full-screen passes cover the whole 3x3 grid and AO never samples across a feed seam', () => {
  const post = readFileSync('host/post.ts', 'utf8');
  const finish = post.slice(post.indexOf('function finish'));
  assert.ok(finish.indexOf('setViewport(0, 0, size.x, size.y)') < finish.indexOf('output.render'),
    'viewport reset to the whole target before the composite');
  // A bound render target draws with its own viewport/scissor: each feed must set them on the target
  // (renderer.setViewport alone left only the last feed on screen).
  const monitor = readFileSync('host/monitor.ts', 'utf8');
  assert.match(monitor, /post\.target\.viewport\.set\(x, y, w, h\)/);
  assert.match(monitor, /post\.target\.scissor\.set\(x, y, w, h\)/);
  assert.match(monitor, /renderer\.setRenderTarget\(post\.target\)/);
  assert.match(post, /inTile\(vUv \+ offset\)/);
});

test('unbaked door leaves follow the light of the rooms on both sides; phones keep alpha-tested leaves', () => {
  const model = readFileSync('shared/level/model.ts', 'utf8');
  assert.match(model, /DOOR_ROOMS\.get\(door\)!\.some\(\(room\) => !dark\.includes\(room\)\)/);
  assert.match(model, /alphaTest: sourceMaterial\.alphaTest/);
});

test('every baked mesh finds its room lightmap: extras up the tree, else the name prefix', () => {
  const root = new THREE.Group();
  const walls = new THREE.Group(); walls.name = 'shell__living__walls'; walls.userData = { room: 'living' };
  const primitive = new THREE.Mesh(); primitive.name = 'shell__living__walls_1';
  walls.add(primitive); root.add(walls);
  assert.equal(roomOf(primitive, root), 'living');
  const lamp = new THREE.Mesh(); lamp.name = 'hall__decor__wall_lamp_1'; root.add(lamp);
  assert.equal(roomOf(lamp, root), 'hall');
  const floor = new THREE.Mesh(); floor.name = 'shell__bath2__floor'; root.add(floor);
  assert.equal(roomOf(floor, root), 'bath2');
  // The extras win over the name: a decor piece named after the hall but exported inside the living room.
  const living = new THREE.Group(); living.name = 'living__decor__shelf'; living.userData = { room: 'living' };
  const odd = new THREE.Mesh(); odd.name = 'hall__piece'; living.add(odd); root.add(living);
  assert.equal(roomOf(odd, root), 'living');
  const leaf = new THREE.Mesh(); leaf.name = 'door__living'; root.add(leaf);
  assert.equal(roomOf(leaf, root), undefined, 'door leaves are not baked; they follow DOOR_LEVEL');
});

test('the pack keeps the lightmap UV and the phone copy drops what MeshBasic does not use', () => {
  const pack = readFileSync(new URL('../tools/gltf/pack.mjs', import.meta.url), 'utf8');
  assert.match(pack, /prune\(\{ keepAttributes: true, keepSolidTextures: true \}\)/);
  assert.match(pack, /setAttribute\('NORMAL', null\)/);
});

test('materials: only glossy/metal surfaces reflect on the TV, phone metal is light grey, lamps are emissive', () => {
  const plaster = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  const mirror = new THREE.MeshStandardMaterial({ roughness: .02, metalness: 1, color: '#e8eded' });
  const shade = new THREE.MeshStandardMaterial({ emissive: '#fff2dd', emissiveIntensity: .5 });
  assert.equal(glossy(plaster), false, 'matte walls take no environment light (lights off must read on the TV)');
  assert.equal(glossy(mirror), true);
  assert.ok(phoneColour(mirror).r > .4, 'a phone mirror is not black');
  const glassMirror = new THREE.MeshStandardMaterial({ roughness: .02, metalness: 0, color: '#e6ecec' });
  assert.ok(mirrorLike(glassMirror), 'a glass mirror counts as a mirror');
  const blackMetal = new THREE.MeshStandardMaterial({ roughness: .4, metalness: 1, color: '#111111' });
  assert.equal(mirrorLike(blackMetal), false, 'a black metal shelf frame stays black on the phone');
  assert.equal(phoneColour(blackMetal).getHex(), blackMetal.color.getHex());
  assert.equal(phoneColour(plaster).getHex(), plaster.color.getHex());
  assert.equal(glows(shade), true);
  assert.equal(glows(plaster), false);
});

test('baked TV surfaces drop exactly three\'s environment diffuse term (the line must exist in this three version)', () => {
  assert.ok(THREE.ShaderChunk.lights_fragment_maps.includes(IBL_DIFFUSE),
    'three changed lights_fragment_maps: lights-off would stop showing on the TV');
});
