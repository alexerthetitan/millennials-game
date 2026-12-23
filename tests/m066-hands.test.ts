// M-066: the final Adiță and Bunica as packed, their second looks, and the finger layer.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { eyesOf } from '../shared/adita/model.ts';
import { createFingers } from '../shared/characters/fingers.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { doing } from '../shared/players/moves.ts';
import { outfit } from '../shared/players/parts.ts';
import { CLOTH, createDriver } from '../shared/sebi/driver.ts';
import { file, load } from './model-file.ts';

const at = (path: string) => new URL('../shared/' + path, import.meta.url).href;
const CANDLE = 660;

test('M-066: Adiță and Bunica are whole: every triangle and shape, their clips, one cheap material', () => {
  const triangles = (path: string) => { const { json } = file(at(path)); return json.meshes.flatMap((m) => m.primitives).reduce((sum, p) => sum + json.accessors[p.indices].count / 3, 0); };
  assert.equal(triangles('adita/tv/adita.glb'), 83_926);
  assert.equal(triangles('adita/phone/adita.glb'), 46_001);
  // (With the candle's wax.)
  assert.equal(triangles('granny/tv/granny.glb') - triangles('granny/phone/granny.glb'), 74_111 - 36_379);
  assert.ok(triangles('granny/phone/granny.glb') - 36_379 < CANDLE * 10);
  for (const profile of ['tv', 'phone']) for (const path of [`adita/${profile}/adita.glb`, `granny/${profile}/granny.glb`]) {
    const { json, bytes } = file(at(path));
    assert.ok(!json.extensionsUsed.includes('KHR_materials_specular'), path);
    assert.ok(bytes.length < (profile === 'tv' ? 9e6 : 3.6e6), `${path}: ${bytes.length}`);
    for (const mesh of json.meshes) for (const p of mesh.primitives) assert.equal(p.targets?.length ?? 0, mesh.extras?.targetNames?.length ?? 0, path);
  }
  assert.deepEqual(file(at('granny/phone/granny.glb')).json.animations.map((a) => a.name).sort(), ['HandCandle_R', 'HeadTurn', 'Run', 'SitDown', 'SitIdle', 'SlamDoor', 'StandUp']);
  for (const profile of ['tv', 'phone']) for (const map of ['adita/P/scare-face', 'adita/P/scare-head', 'adita/P/scare-hands', 'granny/P/possessed-body', 'granny/P/possessed-hands'])
    assert.ok(existsSync(fileURLToPath(at(map.replace('P', profile) + '.ktx2'))), map);
});

test('M-066: Adiță has one pair of eyes at a time, his scare moves face, head and mouth, and his clothes follow him', async () => {
  const { scene: model } = await load(at('adita/phone/adita.glb')), settle = createDriver(model), eyes = eyesOf(model);
  outfit(model);
  for (const which of ['open', 'scare', 'closed'] as const) {
    eyes(which);
    assert.deepEqual(['Eyes', 'EyesScare', 'EyesClosed'].map((name) => model.getObjectByName('Adita_' + name)!.visible), ['open', 'scare', 'closed'].map((it) => it === which));
  }
  const mesh = (name: string) => model.getObjectByName(name) as THREE.Mesh;
  for (const name of ['Adita_Face', 'Adita_Head', 'Adita_Mouth']) for (const shape of ['Scare', 'MouthOpen']) assert.ok(shape in mesh(name).morphTargetDictionary!, `${name} ${shape}`);
  assert.ok(mesh('Adita_Hair').parent!.getObjectByName('Adita_Hair_outside'), 'soft hair, drawn as two');
  const top = mesh('Adita_Top'), value = (name: string) => top.morphTargetInfluences![top.morphTargetDictionary![name]];
  assert.ok(Object.keys(top.morphTargetDictionary!).every((name) => CLOTH.test(name)));
  settle();
  assert.equal(value('el_L2'), 0);
  model.getObjectByName('LeftLowerArm')!.rotateX(-2);
  settle();
  assert.ok(value('el_L2') > .5 || value('el_L1') > .5);
});

test('M-066: the finger layer turns the fingers of its hand only, fades in .15 s, and gives them back', async () => {
  const { scene: model, animations } = await load(PLAYER_MODELS.alex.phone), bones: Record<string, THREE.Object3D> = {};
  model.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o; });
  const was = new Map(Object.values(bones).map((bone) => [bone, bone.quaternion.clone()] as const)), fingers = createFingers(bones, animations);
  const moved = () => [...was].filter(([bone, q]) => bone.quaternion.angleTo(q) > 1e-3).map(([bone]) => bone.name), index = bones.RightIndexProximal;
  const turn = (dt: number, holds: Parameters<typeof fingers.lay>[1]) => { fingers.back(); assert.deepEqual(moved(), []); fingers.lay(dt, holds); return index.quaternion.angleTo(was.get(index)!); };
  const half = turn(.075, { Right: 'Grip' }), whole = turn(.075, { Right: 'Grip' });
  assert.ok(half > 0 && Math.abs(half / whole - .5) < .1, `${half} of ${whole}`);
  assert.ok(moved().length >= 14 && moved().every((name) => /^Right(Index|Middle|Ring|Little|Thumb)/.test(name)), moved().join());
  assert.ok(Math.abs(turn(5, { Right: 'Grip' }) - whole) < 1e-4, 'the pose is held');
  // From one hold to another without a jump.
  assert.ok(turn(.01, { Right: 'Pinch' }) > 0);
  turn(1, {});
  assert.deepEqual(moved(), []);
  turn(1, { Left: 'Press' });
  assert.ok(moved().every((name) => name.startsWith('Left')));
});

test('M-066: what the hands hold: the thermostat, clothes, a valve, the tape, the red door, a bottle', () => {
  const holds = (more: Partial<Player>, tick = 100) => doing({ character: 'alex', connected: true, x: 0, z: 0, yaw: 0, ...more } as Player, { phase: 'playing', tick, act: 1 } as Snapshot).holds;
  assert.deepEqual(holds({}), {});
  assert.deepEqual(holds({ carrying: 'thermostat' }), { Left: 'Grip', Right: 'Grip' });
  assert.deepEqual(holds({ carrying: 'clothes' }), { Left: 'Pinch', Right: 'Pinch' });
  assert.deepEqual(holds({ valve: .4, kneel: true }), { Left: 'Grip', Right: 'Grip' });
  assert.deepEqual(holds({ valve: .4 }), { Right: 'Press' });
  assert.deepEqual(holds({ exiting: .4 } as Partial<Player>), { Right: 'Grip' });
  assert.deepEqual(holds({ act: { do: 'pour', tick: 80 } }), { Right: 'Grip' });
  assert.deepEqual(holds({ act: { do: 'floor', tick: 99 } }), {}, 'still on the way down');
  assert.deepEqual(holds({ act: { do: 'use', tick: 95 } }), {}, 'its finger presses by itself');
});
