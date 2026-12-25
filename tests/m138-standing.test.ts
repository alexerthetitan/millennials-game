// M-138: Sebi and Rada stand with their arms hanging, not with their hands in the air beside their hips.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOVE_FILES, type Mover } from '../shared/characters/moves.ts';
import { armsDown } from '../shared/characters/standing.ts';
import type { Character } from '../shared/constants.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { load } from './model-file.ts';

async function arms(who: Mover, change: boolean) {
  const model = who === 'sebi' ? new URL('../shared/sebi/phone/sebi.glb', import.meta.url).href : PLAYER_MODELS[who as Character].phone;
  const { scene } = await load(model), { animations } = await load(MOVE_FILES[who]);
  const raw = animations.find((it) => it.name === 'Idle01')!, clip = change ? armsDown(who, raw) : raw, mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  let out = 0, bend = 0;
  for (let t = 0; t < clip.duration; t += .1) {
    mixer.setTime(t);
    scene.updateMatrixWorld(true);
    for (const side of ['Left', 'Right']) {
      const [a, b, c] = ['UpperArm', 'LowerArm', 'Hand'].map((part) => scene.getObjectByName(side + part)!.getWorldPosition(new THREE.Vector3()));
      const upper = b.clone().sub(a).normalize();
      out = Math.max(out, Math.asin(Math.abs(upper.x)) * 180 / Math.PI);
      bend = Math.max(bend, upper.angleTo(c.sub(b)) * 180 / Math.PI);
    }
  }
  return { raw, clip, out, bend };
}

test('M-138: standing, the arms of Sebi and Rada hang down', async () => {
  for (const who of ['sebi', 'rada'] as const) {
    const was = await arms(who, false), now = await arms(who, true);
    assert.ok(was.out > 30 && was.bend > 60, `${who}: the footage has the hands on the hips (${was.out}, ${was.bend})`);
    assert.ok(now.out < 24 && now.bend < 35, `${who}: ${now.out} ${now.bend}`);
    assert.notEqual(now.clip, now.raw);
    assert.equal(now.clip.duration, now.raw.duration);
  }
});

test('M-138: nobody else and no other clip is touched', async () => {
  const { raw } = await arms('klax', false);
  assert.equal(armsDown('klax', raw), raw);
  const walk = new THREE.AnimationClip('Walk', 1, []);
  assert.equal(armsDown('sebi', walk), walk);
});
