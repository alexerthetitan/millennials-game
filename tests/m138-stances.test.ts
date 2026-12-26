// M-138: the other stances (Idle02, IdleF01, the folded arms, Sebi's watch) stand on the feet of Idle01, upright, so nothing slides as they fade.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { load } from './model-file.ts';
import { MOVE_FILES, withMoves } from '../shared/characters/moves.ts';
import { armsDown } from '../shared/characters/standing.ts';
import { likeIdle } from '../shared/characters/stances.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';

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
