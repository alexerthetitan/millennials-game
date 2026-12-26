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
  const { raw } = await arms('alex', false);
  assert.equal(armsDown('alex', raw), raw);
  const walk = new THREE.AnimationClip('Walk', 1, []);
  assert.equal(armsDown('sebi', walk), walk);
});

test('M-138: the hand to the hat starts from hanging arms and still gets there', async () => {
  const { scene } = await load(PLAYER_MODELS.rada.phone), raw = (await load(MOVE_FILES.rada)).animations.find((it) => it.name === 'IdleHat')!;
  const hands = (clip: THREE.AnimationClip, t: number) => {
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(clip).play();
    mixer.setTime(t);
    scene.updateMatrixWorld(true);
    return ['LeftHand', 'RightHand'].map((name) => scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()).y);
  };
  const clip = armsDown('rada', raw);
  for (const t of [0, .3, clip.duration - .01]) hands(clip, t).forEach((y, side) => assert.ok(y < .97, `hand ${side} at ${t}: ${y}`));
  assert.ok(Math.abs(hands(clip, 2)[1] - hands(raw, 2)[1]) < .001, 'at the hat it is the film');
});

test('M-138: Klax looks at the floor while he stands; he does not bow, and nothing jumps', async () => {
  const { scene } = await load(PLAYER_MODELS.klax.phone), raw = (await load(MOVE_FILES.klax)).animations.find((it) => it.name === 'Idle01')!;
  const bow = (clip: THREE.AnimationClip) => {
    const mixer = new THREE.AnimationMixer(scene), at = (name: string) => scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()), all: number[] = [];
    mixer.clipAction(clip).play();
    // (Once round and over the seam.)
    for (let i = 0; i < (clip.duration + .5) * 30; i++) { mixer.setTime(i / 30); scene.updateMatrixWorld(true); const v = at('UpperChest').sub(at('Hips')); all.push(Math.atan2(v.z, v.y) * 180 / Math.PI); }
    mixer.stopAllAction();
    return { far: Math.max(...all) - Math.min(...all), jump: Math.max(...all.slice(1).map((a, i) => Math.abs(a - all[i]))) };
  };
  const was = bow(raw), now = bow(armsDown('klax', raw));
  assert.ok(was.far > 20, `the footage bows ${was.far}`);
  assert.ok(now.far < 9 && now.jump < was.jump, `${now.far} ${now.jump}, was ${was.jump}`);
});

for (const who of ['rada', 'klax', 'marica'] as const) test(`M-138: ${who} stands upright, on the feet of the footage`, async () => {
  const { scene } = await load(PLAYER_MODELS[who].phone), raw = (await load(MOVE_FILES[who])).animations.find((it) => it.name === 'Idle01')!;
  const measure = (clip: THREE.AnimationClip) => {
    const mixer = new THREE.AnimationMixer(scene), at = (name: string) => scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()), feet: THREE.Vector3[] = [];
    mixer.clipAction(clip).play();
    let ahead = 0, knees = 0;
    for (let i = 0; i < 20; i++) {
      mixer.setTime(clip.duration * i / 20);
      scene.updateMatrixWorld(true);
      feet.push(at('LeftToes'), at('RightToes'));
      ahead += (at('Neck').z - (at('LeftFoot').z + at('RightFoot').z) / 2) / 20;
      for (const s of ['Left', 'Right']) knees += at(s + 'LowerLeg').sub(at(s + 'UpperLeg')).angleTo(at(s + 'Foot').sub(at(s + 'LowerLeg'))) * 180 / Math.PI / 40;
    }
    mixer.stopAllAction();
    return { feet, ahead: Math.abs(ahead), knees };
  };
  const was = measure(raw), now = measure(armsDown(who, raw));
  assert.ok(was.ahead > .1 && was.knees > 23, `the footage leans (${was.ahead}, ${was.knees})`);
  assert.ok(now.ahead < .06 && now.knees < 18, `${now.ahead} ${now.knees}`);
  // (Marica's stride of a stance is half as long: each foot 8 cm nearer, and just as still.)
  now.feet.forEach((p, i) => { p.z += who === 'marica' ? (i % 2 ? -.08 : .08) : 0; assert.ok(p.distanceTo(was.feet[i]) < .015, `foot ${i}: ${p.distanceTo(was.feet[i])}`); });
});
