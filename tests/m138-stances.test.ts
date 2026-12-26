// M-138: the other stances (Idle02, IdleF01, the folded arms, Sebi's watch) stand on the feet of Idle01, upright, so nothing slides as they fade.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { load } from './model-file.ts';
import { MOVE_FILES, withMoves } from '../shared/characters/moves.ts';
import { armsDown } from '../shared/characters/standing.ts';
import { onFloor, undersides } from '../shared/characters/grounded.ts';
import { likeIdle } from '../shared/characters/stances.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { groundSpeeds } from '../shared/sebi/body.ts';

const SEBI = new URL('../shared/sebi/phone/sebi.glb', import.meta.url).href;
for (const who of ['klax', 'alex', 'rada', 'marica', 'sebi'] as const) test(`M-138: ${who} keeps the feet where they are when the stance changes`, async () => {
  const { scene, animations } = await load(who === 'sebi' ? SEBI : PLAYER_MODELS[who].phone), fresh = (await load(MOVE_FILES[who])).animations.map((clip) => armsDown(who, clip));
  const bones: Record<string, THREE.Object3D> = {}, clips = withMoves(animations, fresh), idle = clips.find((clip) => clip.name === 'Idle01')!;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { bones[o.name] = o; });
  const at = (name: string) => bones[name].getWorldPosition(new THREE.Vector3());
  for (const [name, how] of who === 'sebi' ? [['IdleWatch', 'whole']] as const : [['Idle02', 'body'], ['IdleF01', 'body'], ['IdleArms', 'whole']] as const) {
    const raw = clips.find((clip) => clip.name === name)!, clip = likeIdle(bones, idle, raw, how);
    assert.notEqual(clip, raw);
    assert.equal(likeIdle(bones, idle, raw, how), clip, 'made once');
    assert.ok(clip.tracks.every((track) => [...track.values].every(Number.isFinite)));
    // In over a quarter of a second, as the rigs fade.
    const mixer = new THREE.AnimationMixer(scene), from = mixer.clipAction(idle).play(), to = mixer.clipAction(clip).play(), feet: THREE.Vector3[][] = [];
    let lean = 0;
    for (let i = 0; i <= 30; i++) {
      const k = Math.min(1, i / 8);
      from.setEffectiveWeight(1 - k); to.setEffectiveWeight(k);
      mixer.update(i ? 1 / 30 : 0);
      scene.updateMatrixWorld(true);
      feet.push([at('LeftToes'), at('RightToes')]);
      if (k === 1) { const trunk = at('UpperChest').sub(at('Hips')); lean = Math.max(lean, Math.abs(Math.atan2(trunk.z, trunk.y) * 180 / Math.PI)); }
    }
    mixer.stopAllAction();
    const slide = Math.max(...feet.flatMap((pair) => pair.map((p, side) => p.distanceTo(feet[0][side]))));
    // (Marica may have a heel up in Idle01, and folded arms come from a stance in stride.)
    assert.ok(slide < .06, `${name}: ${slide}`);
    assert.ok(lean < 8, `${name} leans ${lean}`);
  }
});

for (const who of ['klax', 'alex', 'rada', 'marica'] as const) test(`M-138: ${who} talks with the hands on the feet they stand on`, async () => {
  const { scene, animations } = await load(PLAYER_MODELS[who].phone), fresh = (await load(MOVE_FILES[who])).animations.map((clip) => armsDown(who, clip));
  const bones: Record<string, THREE.Object3D> = {}, clips = withMoves(animations, fresh), idle = clips.find((clip) => clip.name === 'Idle01')!;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { bones[o.name] = o; });
  const at = (name: string) => bones[name].getWorldPosition(new THREE.Vector3());
  const gestures = ['MxPoint1', 'MxShrug', 'MxDisappointed'].map((name) => clips.find((clip) => clip.name === name)!), made = gestures.map((raw) => likeIdle(bones, idle, raw, 'feet'));
  const run = (clip: THREE.AnimationClip) => {
    const mixer = new THREE.AnimationMixer(scene), out: { feet: THREE.Vector3[]; knees: number[]; chest: THREE.Quaternion; hand: THREE.Vector3 }[] = [];
    mixer.clipAction(clip).play();
    for (let i = 0; i < clip.duration * 30 - 1; i++) {
      mixer.setTime(i / 30);
      scene.updateMatrixWorld(true);
      out.push({ feet: [at('LeftToes'), at('RightToes')], chest: bones.UpperChest.getWorldQuaternion(new THREE.Quaternion()), hand: at('RightHand').sub(at('Hips')),
        knees: ['Left', 'Right'].map((side) => at(side + 'LowerLeg').sub(at(side + 'UpperLeg')).angleTo(at(side + 'Foot').sub(at(side + 'LowerLeg'))) * 180 / Math.PI) });
    }
    mixer.stopAllAction();
    return out;
  };
  const stands = run(idle);
  for (const [n, clip] of made.entries()) {
    const now = run(clip), was = run(gestures[n]), { name } = clip;
    for (const [i, one] of now.entries()) {
      for (const k of [0, 1]) {
        assert.ok(one.feet[k].distanceTo(now[0].feet[k]) < .005, `${name}: a foot moves`);
        assert.ok(Math.min(...stands.map((it) => it.feet[k].distanceTo(one.feet[k]))) < .02, `${name}: a foot is not where they stand`);
        assert.ok(one.knees[k] > 7, `${name}: a knee snaps straight`);
        if (i) assert.ok(Math.abs(one.knees[k] - now[i - 1].knees[k]) < 4, `${name}: a knee jumps`);
      }
      assert.ok(one.chest.angleTo(was[i].chest) < .01 && one.hand.distanceTo(was[i].hand) < .005, `${name}: the gesture itself is as it was`);
    }
  }
});

test('M-138: Sebi walks and turns with a foot on the floor, his hips and his pace as they were filmed', async () => {
  const { scene, animations } = await load(SEBI), bones: Record<string, THREE.Object3D> = {}, meshes: THREE.SkinnedMesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { bones[o.name] = o; if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  const rest = Object.values(bones).map((bone) => [bone, bone.position.clone(), bone.quaternion.clone()] as const), under = undersides(scene), p = new THREE.Vector3();
  const again = () => { for (const [bone, at, turn] of rest) { bone.position.copy(at); bone.quaternion.copy(turn); } scene.updateMatrixWorld(true); };
  assert.equal(new Set(under.map(([bone]) => bone.name)).size, 4);
  for (const name of ['Walk', 'TurnLeft', 'TurnRight']) {
    again();
    const raw = animations.find((clip) => clip.name === name)!, clip = onFloor(bones, under, raw);
    assert.notEqual(clip, raw);
    assert.equal(onFloor(bones, under, raw), clip, 'made once');
    const run = (it: THREE.AnimationClip) => {
      again();
      const mixer = new THREE.AnimationMixer(scene), action = mixer.clipAction(it).play(), out: { low: number; hips: THREE.Vector3; toes: number[]; knees: number[] }[] = [];
      for (let i = 0; i <= 60; i++) {
        action.time = it.duration * (i % 60) / 60;
        mixer.update(0);
        scene.updateMatrixWorld(true);
        const at = (bone: string) => bones[bone].getWorldPosition(new THREE.Vector3());
        out.push({ low: Math.min(...under.map(([bone, q]) => bone.localToWorld(p.copy(q)).y)), hips: at('Hips'), toes: ['Left', 'Right'].map((side) => at(side + 'Toes').z),
          knees: ['Left', 'Right'].map((side) => at(side + 'LowerLeg').sub(at(side + 'UpperLeg')).angleTo(at(side + 'Foot').sub(at(side + 'LowerLeg'))) * 180 / Math.PI) });
      }
      const speed = groundSpeeds(scene, mixer, bones, [['it', action]], [action]).get('it')!;
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      return { out, speed };
    };
    const was = run(raw), now = run(clip), lows = now.out.map((it) => it.low);
    assert.ok(Math.max(...was.out.map((it) => it.low)) > .04, 'the clip as it is packed: in the air');
    assert.ok(Math.max(...lows) < .022 && lows.filter((low) => low > .012).length <= 8, `${name}: ${Math.max(...lows)}`);
    assert.ok(Math.min(...lows) > -.012, `${name} through the floor: ${Math.min(...lows)}`);
    // Where the hips are, how far ahead and behind a foot goes, and how fast that carries him: the film's.
    assert.ok(now.out.every((it, i) => it.hips.distanceTo(was.out[i].hips) < 1e-4 && it.toes.every((z, k) => Math.abs(z - was.out[i].toes[k]) < .03)), name);
    assert.ok(Math.abs(now.speed - was.speed) < .05, `${name}: ${was.speed} ${now.speed}`);
    // No knee that snaps straight (degrees in a picture of the clip, at 60 to a step and a step).
    assert.ok(Math.max(...now.out.slice(1).flatMap((it, i) => it.knees.map((bend, k) => Math.abs(bend - now.out[i].knees[k])))) < 11, `${name}: knee`);
  }
  const run = animations.find((clip) => clip.name === 'Run')!;
  assert.equal(onFloor(bones, under, run), run, 'a run leaves the floor');
});
