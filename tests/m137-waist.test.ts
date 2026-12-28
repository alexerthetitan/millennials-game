// M-137: the trousers under the shirt (shared/characters/waist.ts), on every character's real model.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DEEPER, deeperVertex } from '../shared/characters/waist.ts';
import { MOVE_FILES } from '../shared/characters/moves.ts';
import { dress } from '../shared/characters/person.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { outfit } from '../shared/players/parts.ts';
import { load } from './model-file.ts';

const SEBI = ['tv', 'phone'].map((p) => new URL(`../shared/sebi/${p}/sebi.glb`, import.meta.url).href);
const meshes = (model: THREE.Object3D) => { const out: THREE.SkinnedMesh[] = []; model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) out.push(o as THREE.SkinnedMesh); }); return out; };
/** Trousers, jeans and shorts by their names in the files. */
const LEGS = /Trousers|Jeans|Shorts/;

test('M-137: every character\'s trousers are drawn deeper at the waist and not at the feet; nothing else is, and no point moves', async () => {
  const files: [string, string][] = [...CHARACTERS.flatMap((who) => (['tv', 'phone'] as const).map((p): [string, string] => [who, PLAYER_MODELS[who][p]])), ...SEBI.map((url): [string, string] => ['sebi', url])];
  for (const [who, url] of files) {
    const { scene } = await load(url);
    outfit(scene);
    const before = new Map(meshes(scene).map((m) => [m, [m.geometry.attributes.position, m.geometry.index!.count] as const]));
    dress(scene);
    let legs = 0;
    for (const mesh of meshes(scene)) {
      const at = `${who} ${mesh.name}`, deeper = mesh.geometry.attributes.deeper, [position, count] = before.get(mesh)!;
      assert.equal(mesh.geometry.attributes.position, position, at);
      assert.equal(mesh.geometry.index!.count, count, at);
      assert.equal(!!deeper, !!(mesh.material as THREE.Material).userData.deeper, `${at}: the shader reads it only where it is`);
      // At rest the arms are straight out: nothing out there is a waist.
      if (deeper) {
        const v = new THREE.Vector3();
        const hips = mesh.skeleton.bones.find((b) => b.name === 'Hips')!.getWorldPosition(new THREE.Vector3());
        for (let i = 0; i < deeper.count; i++) if (deeper.getX(i) > 0) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
          assert.ok(Math.abs(v.x) < .3, `${at}: an arm`);
          // From behind, the white tee came out over the trousers.
          if (who === 'marica') assert.ok(v.z > hips.z, `${at}: only in front`);
        }
      }
      const what = (mesh.material as THREE.Material).userData.deeper;
      if (/_(Tee|Shirt|Jacket)/.test(mesh.name)) assert.equal(what, 'inside', at);
      if (!LEGS.test(mesh.name)) { assert.ok(!deeper || what === 'inside' || /^Marica_Rest|^Sebi_Legs/.test(mesh.name), at); continue; }
      assert.equal(what, 'all', at);
      legs++;
      const all = Array.from(deeper.array);
      assert.ok(Math.max(...all) > DEEPER.by * .99, `${at}: the waist`);
      assert.equal(Math.min(...all), 0, `${at}: the legs`);
    }
    assert.ok(legs, who);
  }
});

test('M-137: three.js still has the two places in its shader where the depth goes in', () => {
  for (const what of ['all', 'inside'] as const) {
    const from = THREE.ShaderLib.standard.vertexShader, to = deeperVertex(from, what);
    assert.match(to, /attribute float deeper;/);
    assert.match(to, /gl_Position\.z = deeperAt\.z/);
    // The normal is made before the place is.
    assert.ok(from.indexOf('#include <defaultnormal_vertex>') >= 0 && from.indexOf('#include <defaultnormal_vertex>') < from.indexOf('#include <project_vertex>'));
  }
});

test('M-137: getting up from the back it lets go; in every other move it holds', async () => {
  for (const [who, model, moves] of [['klax', PLAYER_MODELS.klax.phone, MOVE_FILES.klax], ['sebi', SEBI[1], MOVE_FILES.sebi]] as const) {
    const { scene, animations: own } = await load(model);
    const animations = [...own, ...(await load(moves)).animations];
    outfit(scene);
    const light = dress(scene), mixer = new THREE.AnimationMixer(scene), rest: [THREE.Object3D, THREE.Vector3, THREE.Quaternion][] = [];
    // What the phones' shader is given at each drawing.
    const trousers = meshes(scene).find((m) => LEGS.test(m.name))!.material as THREE.Material;
    const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    trousers.onBeforeCompile(shader as never, undefined as never);
    assert.match(shader.vertexShader, /uniform float tucked;/);
    scene.traverse((o) => { if ((o as THREE.Bone).isBone) rest.push([o, o.position.clone(), o.quaternion.clone()]); });
    const at = (clip: THREE.AnimationClip, time: number) => {
      for (const [o, p, q] of rest) { o.position.copy(p); o.quaternion.copy(q); }
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
      mixer.setTime(time);
      scene.updateMatrixWorld(true);
      assert.equal(shader.uniforms.tucked.value, light.tucked!());
      return light.tucked!();
    };
    const clip = (name: string) => animations.find((c) => c.name === name)!;
    for (const [name, time] of [['GetUpBack', 1.17], ['GetUpBack', 1.83], ['SlipFallGetUp', 3.92]] as const) assert.ok(at(clip(name), time) < .05, `${who} ${name} ${time}`);
    // The thigh comes up in the kick: no hole at the hip.
    if (who === 'klax') assert.ok(at(clip('RaceKick'), .25) < .05, 'RaceKick');
    // (M-131's two dives and M-164's clips out of the window fold as far as a fall does, its kick, as the dance's, leans back with one thigh up. Mx…: talking, of which the game takes the upper body only.)
    for (const c of animations) if (!/^(Hand|Mx|GetUpBack|SlipFallGetUp|DoorDive|RaceDive|RaceKick|DanceCalusKick|Balcony)/.test(c.name)) for (let t = 0; t < c.duration; t += .1) assert.ok(at(c, t) > .9, `${who} ${c.name} ${t.toFixed(1)}`);
  }
});
