// M-071: the final players' packed files, what outfit() makes of their parts, their blink, and the driver on their bones.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CHARACTERS, type Character } from '../shared/constants.ts';
import { blink, createFace } from '../shared/players/face.ts';
import { PLAYER_MODELS, type PlayerProfile } from '../shared/players/models.ts';
import { isInside, outfit } from '../shared/players/parts.ts';
import { CLIPS } from '../shared/players/rig.ts';
import { SLAP_CLIP } from '../shared/players/slap/table.ts';
import { CATCH_FILES, readClips, SLAP_FILES } from '../shared/players/slaps.ts';
import { CLOTH, createDriver } from '../shared/sebi/driver.ts';

const TRIANGLES: Record<Character, Record<PlayerProfile, number>> = {
  klax: { tv: 78_022, phone: 41_732 }, alex: { tv: 63_462, phone: 33_799 }, marica: { tv: 72_193, phone: 36_889 }, rada: { tv: 73_682, phone: 38_633 },
};
const HANDS = ['Open', 'Grip', 'Fist', 'Pinch', 'Press'].flatMap((name) => [`Hand${name}_L`, `Hand${name}_R`]);
const FINGER = /(Index|Middle|Ring|Little|Thumb)(Proximal|Intermediate|Distal)$/;
interface Json {
  accessors: { count: number }[]; animations: { name: string }[]; skins: { joints: number[] }[]; materials: { name: string }[];
  meshes: { primitives: { indices: number; material?: number; targets?: unknown[] }[]; extras?: { targetNames?: string[] } }[];
  extensionsUsed: string[]; extensionsRequired: string[];
}
const file = (url: string) => {
  const bytes = readFileSync(new URL(url)), length = bytes.readUInt32LE(12);
  return { bytes, length, json: JSON.parse(bytes.toString('utf8', 20, 20 + length)) as Json };
};
/** The model without its pictures (Node has nothing to draw them with); its materials keep their names. */
async function load(url: string) {
  const { bytes, length, json } = file(url), bare = json as Json & Record<string, unknown>;
  delete bare.images; delete bare.textures;
  bare.materials = (json.materials ?? []).map(({ name }) => ({ name }));
  for (const key of ['extensionsUsed', 'extensionsRequired'] as const) json[key] = json[key].filter((name) => name !== 'KHR_texture_basisu');
  const body = Buffer.from(JSON.stringify(json)), text = Buffer.concat([body, Buffer.alloc(-body.length & 3, ' ')]);
  const out = Buffer.concat([bytes.subarray(0, 20), text, bytes.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(text.length, 12);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer, '');
}

test('M-071: the packed players are whole: every triangle and shape, the clips the game plays, a hand of 15 fingers', () => {
  for (const who of CHARACTERS) for (const profile of ['tv', 'phone'] as const) {
    const { json } = file(PLAYER_MODELS[who][profile]), at = `${who} ${profile}`;
    assert.equal(json.meshes.flatMap((m) => m.primitives).reduce((sum, p) => sum + json.accessors[p.indices].count / 3, 0), TRIANGLES[who][profile], at);
    assert.deepEqual(json.animations.map((a) => a.name).sort(), [...CLIPS, ...HANDS].sort(), at);
    for (const mesh of json.meshes) for (const p of mesh.primitives) assert.equal(p.targets?.length ?? 0, mesh.extras?.targetNames?.length ?? 0, at);
    const names = new Set(json.meshes.flatMap((m) => m.extras?.targetNames ?? []));
    for (const name of ['viseme_A', 'viseme_H', 'blink_L', 'blink_R', 'up_L', 'sh_R6', 'el_L2', 'hip_R4', 'knee_L0', 'sp_tr']) assert.ok(names.has(name), `${at} ${name}`);
    // The dearer physical material is out (M-070).
    assert.ok(!json.extensionsUsed.includes('KHR_materials_specular'), at);
  }
});

test('M-071: hair is soft, eyes and mouth cast nothing, no two meshes share a material, and the pose folds the clothes', async () => {
  for (const who of CHARACTERS) {
    const { scene: model } = await load(PLAYER_MODELS[who].phone), settle = createDriver(model), face = createFace(model, 1);
    outfit(model);
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    const named = (part: RegExp) => meshes.filter((m) => part.test((m.material as THREE.Material).name));
    assert.equal(new Set(meshes.map((m) => m.material)).size, meshes.length, who);
    const hair = named(/Hair/);
    assert.equal(hair.length, who === 'rada' ? 4 : 2, 'each hair twice: its inside, then its outside');
    for (const twin of hair.filter((m) => m.userData.twin)) {
      const inside = hair.find((m) => !m.userData.twin && m.geometry === twin.geometry)!;
      assert.ok(inside.id < twin.id && (inside.material as THREE.Material).side === THREE.BackSide && (twin.material as THREE.Material).side === THREE.FrontSide);
    }
    for (const { material } of hair as { material: THREE.Material }[]) assert.deepEqual([material.transparent, material.alphaTest, material.depthWrite], [true, .04, true]);
    assert.equal(meshes.filter((m) => isInside(m) && !m.userData.twin).length, 2, `${who}: the eyes and the mouth`);
    for (const mesh of meshes) assert.equal(mesh.castShadow, !isInside(mesh));

    const value = (name: string) => meshes.flatMap((m) => m.morphTargetDictionary?.[name] === undefined ? [] : [m.morphTargetInfluences![m.morphTargetDictionary[name]]]);
    settle();
    model.traverse((o) => { if (o.name === 'LeftLowerArm') o.rotateX(-1.4); });
    settle();
    const cloth = () => ['el_L0', 'el_L1', 'el_L2'].map((n) => Math.max(...value(n)));
    assert.ok(Math.max(...cloth()) > .5, `${who}: a bent elbow has its shape`);
    // The face's code leaves the clothes alone, and the clothes' the face.
    const before = cloth();
    let shut = 0;
    for (let t = 0; t < 12; t += 1 / 60) { face(t, 1 / 60, 'D'); shut = Math.max(shut, ...value('blink_L')); }
    assert.deepEqual(cloth(), before);
    assert.ok(shut > .7 && Math.min(...value('viseme_D')) > .99, who);
    settle();
    for (const mesh of meshes) for (const [name, i] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      if (!CLOTH.test(name) && !/^(blink|viseme)_/.test(name)) assert.equal(mesh.morphTargetInfluences![i], 0, `${who} ${name}`);
    }
  }
});

test('M-071: a blink every few seconds, shut only for a moment, and not everybody at once', () => {
  const times = (seed: number) => {
    const out: number[] = [];
    for (let t = 0, was = 0; t < 120; t += 1 / 120) { const v = blink(t, seed); assert.ok(v >= 0 && v <= 1); if (v && !was) out.push(t); was = v; }
    return out;
  };
  const one = times(1), two = times(8);
  assert.ok(one.length >= 28 && one.length <= 31, String(one.length));
  assert.ok(one.filter((t) => two.some((u) => Math.abs(t - u) < .2)).length < one.length / 3);
});

test('M-071: the slaps leave the fingers to the new hands, and the hand that slaps is open', async () => {
  // Where the hand's own clip comes to rest: the players' (all four the same hand) and Sebi's.
  const palm = async (url: string) => readClips((await load(url)).animations).get('HandOpen_R')!, theirs = Object.fromEntries(await Promise.all(CHARACTERS.map(async (who) => [who, await palm(PLAYER_MODELS[who].phone)] as const)));
  const his = await palm(new URL('../shared/sebi/phone/sebi.glb', import.meta.url).href);
  for (const [url, slaps] of [...CHARACTERS.map((who) => [SLAP_FILES[who], true] as const), ...Object.entries(CATCH_FILES).map(([who, it]) => [it, who === 'sebi'] as const)]) {
    const clips = readClips((await load(url)).animations);
    for (const [name, clip] of clips) {
      const fingers = clip.filter((track) => FINGER.test(track.bone)), open = slaps && !name.endsWith('Hit');
      assert.equal(fingers.length, open ? 15 : 0, `${url} ${name}`);
      for (const track of fingers) {
        assert.ok(track.bone.startsWith('Right') && track.what === 'quaternion');
        const [a, b] = [Array.from(track.at(0)), Array.from(track.at(SLAP_CLIP.hit))];
        const rest = (url.includes('/sebi/') ? his : theirs[CHARACTERS.find((who) => url.includes(who))!]).find((it) => it.bone === track.bone && it.what === 'quaternion')!.at(99);
        assert.ok(Math.abs(a.reduce((sum, v, i) => sum + v * rest[i], 0)) > .9999, `${name} ${track.bone} is the open palm's`);
        assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-3), `${name} ${track.bone} holds still`);
      }
    }
  }
});
