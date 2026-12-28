// M-138: a body that sets off in a new direction goes there head first, then chest, then hips, on feet that stay where they stand until they step.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSetOff } from '../shared/characters/setoff.ts';
import { createPlayerActor } from '../shared/players/actor.ts';
import type { PlayerRig } from '../shared/players/rig.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { createSebiLayer } from '../shared/sebi/layer.ts';
import { load } from './model-file.ts';

const FPS = 30, DEG = Math.PI / 180;
async function body(file: string) {
  const { scene: model, animations } = await load(new URL(file, import.meta.url).href), bones: Record<string, THREE.Object3D> = {}, group = new THREE.Group();
  model.rotation.y = Math.PI;
  group.add(model);
  group.updateMatrixWorld(true);
  model.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o; });
  const setoff = createSetOff(model, bones), mixer = new THREE.AnimationMixer(model);
  const [idle, walk] = ['Idle01', 'Walk'].map((name) => mixer.clipAction(animations.find((clip) => clip.name === name)!).play());
  walk.setEffectiveWeight(0);
  return { group, model, bones, setoff, mixer, idle, walk };
}
const FILES = { sebi: '../shared/sebi/phone/sebi.glb', rada: '../shared/players/phone/rada.glb' };

for (const [who, file] of Object.entries(FILES)) for (const angle of [-90, 60, 90, 180]) {
  test(`${who} sets off ${angle} degrees round`, async () => {
    const { group, bones, setoff, mixer, idle, walk } = await body(file), to = angle * DEG, length = walk.getClip().duration;
    idle.setEffectiveWeight(0); walk.setEffectiveWeight(1);
    const lifts = setoff.lifts(length, (t) => { walk.time = t; mixer.update(0); });
    assert.ok(Math.abs(lifts.left - lifts.right) > length * .25, 'the feet go up in turn');
    idle.setEffectiveWeight(1); walk.setEffectiveWeight(0);
    let was: ReturnType<typeof feet> | undefined, weight = 0, most = 0, stood = 0, down = [true, true];
    const feet = () => ['LeftToes', 'RightToes'].map((name) => bones[name].getWorldPosition(new THREE.Vector3()));
    const first = to > 0 ? 0 : 1, half: Record<string, number> = {};
    for (let i = 0; i < FPS * 1.5; i++) {
      const goes = i >= 10, yaw = goes ? to : 0;
      setoff.restore();
      if (i === 10) walk.time = setoff.lead(yaw) > 0 ? lifts.left : lifts.right;
      if (goes) { weight = Math.min(1, weight + .13); group.position.x -= Math.sin(to) * 1.4 / FPS; group.position.z -= Math.cos(to) * 1.4 / FPS; }
      walk.setEffectiveWeight(weight); idle.setEffectiveWeight(1 - weight); walk.timeScale = .6;
      mixer.update(1 / FPS);
      group.rotation.y = yaw;
      const place = group.position.clone();
      setoff.update(1 / FPS, { yaw, hips: 0, walks: goes, free: true, ease: .5 });
      assert.deepEqual(group.position, place, 'where they are is the server\'s');
      assert.equal(group.rotation.y, yaw);
      group.updateMatrixWorld(true);
      const now = feet(), { state } = setoff;
      if (was) {
        for (const [k, foot] of state.feet.entries()) if (goes && foot.down && down[k] && state.busy) { stood++; assert.ok(Math.hypot(now[k].x - was[k].x, now[k].z - was[k].z) < .02, `a standing foot slides at ${i}`); }
        // (.2 m a picture is a leg swung at 6 m/s: more is a jump.)
        for (const k of [0, 1]) assert.ok(now[k].distanceTo(was[k]) < .22, `foot ${k} jumps at ${i}: ${now[k].distanceTo(was[k])}`);
      }
      if (i === 10) assert.deepEqual(state.feet.map((foot) => foot.down), first ? [true, false] : [false, true], 'the foot on their way goes first');
      for (const part of ['head', 'chest', 'hips'] as const) if (half[part] === undefined && Math.abs(state[part]) > Math.abs(to) / 2) half[part] = i;
      most = Math.max(most, Math.abs(setoff.turn));
      was = now;
      down = state.feet.map((foot) => foot.down);
    }
    assert.ok(half.head < half.chest && half.chest < half.hips, `head, chest, hips: ${JSON.stringify(half)}`);
    assert.ok(half.hips - 10 >= 4, 'not in a picture or three');
    assert.ok(most < 560 * DEG, `the hips go round at ${most / DEG} degrees a second`);
    assert.ok(stood > 3, 'a foot stood');
    assert.ok(Math.abs(setoff.state.hips - to) < .05, 'and they get there');
  });
}

for (const angle of [-90, 45, 90, 180]) test(`Sebi, walking, goes round a corner of ${angle} degrees in more than a tenth of a second`, async () => {
  const { group, bones, setoff, mixer, idle, walk } = await body(FILES.sebi), to = angle * DEG, at: number[] = [], feet: THREE.Vector3[][] = [];
  idle.setEffectiveWeight(0); walk.setEffectiveWeight(1); walk.timeScale = .6;
  for (let i = 0; i < FPS * 3; i++) {
    // (The server's direction goes round within two of its ticks: three pictures.)
    const yaw = to * Math.min(1, Math.max(0, (i - 45) / 3));
    setoff.restore();
    group.position.x -= Math.sin(yaw) * 1.4 / FPS; group.position.z -= Math.cos(yaw) * 1.4 / FPS;
    mixer.update(1 / FPS);
    group.rotation.y = yaw;
    setoff.update(1 / FPS, { yaw, hips: 0, walks: true, free: true, ease: .5 });
    group.updateMatrixWorld(true);
    at.push(setoff.state.hips / to);
    feet.push(['LeftToes', 'RightToes'].map((name) => bones[name].getWorldPosition(new THREE.Vector3())));
    if (i > 45) for (const k of [0, 1]) assert.ok(feet[i][k].distanceTo(feet[i - 1][k]) < .22, `foot ${k} jumps at ${i}`);
  }
  const takes = (at.findIndex((x) => x > .9) - at.findIndex((x) => x > .1)) / FPS;
  assert.ok(takes >= .25 && takes < .6, `${takes} s`);
});

test('what it turned is off again before the clips play', async () => {
  const { bones, setoff } = await body(FILES.rada), before = Object.values(bones).map((bone) => bone.quaternion.toArray());
  setoff.update(1 / FPS, { yaw: 0, hips: 0, walks: false, free: true, ease: .8 });
  for (let i = 0; i < 5; i++) { setoff.restore(); setoff.update(1 / FPS, { yaw: .7, hips: 0, walks: false, free: true, ease: .8 }); }
  assert.notDeepEqual(Object.values(bones).map((bone) => bone.quaternion.toArray()), before);
  assert.ok(setoff.state.hips === 0 && setoff.state.head > .5, 'a look aside turns the head, not the feet');
  setoff.restore();
  assert.deepEqual(Object.values(bones).map((bone) => bone.quaternion.toArray()), before);
});

test('put somewhere else, they do not turn on the way', async () => {
  const { setoff } = await body(FILES.sebi);
  setoff.update(1 / FPS, { yaw: 0, hips: 0, walks: false, free: true, ease: .3 });
  setoff.update(1 / FPS, { yaw: 2, hips: 0, walks: false, free: true, ease: .3, jumped: true });
  assert.equal(setoff.state.hips, 2);
  assert.equal(setoff.busy, false);
});

test('after a paused tab the feet are under them, not where they stood before', async () => {
  const { group, bones, setoff } = await body(FILES.rada), look = { yaw: 0, hips: 0, walks: true, free: true, ease: .5 };
  setoff.update(1 / FPS, { ...look, walks: false });
  for (let i = 0; i < 3; i++) { setoff.restore(); group.position.z -= 1.4 / FPS; setoff.update(1 / FPS, look); }
  assert.ok(setoff.busy);
  setoff.restore();
  group.position.z -= 5;
  setoff.update(.1, look);
  group.updateMatrixWorld(true);
  for (const name of ['LeftToes', 'RightToes']) assert.ok(bones[name].getWorldPosition(new THREE.Vector3()).distanceTo(group.position) < .5, name);
});

test('Sebi turns away from whom he looks at: his head goes round, it does not jump', async () => {
  for (const angle of [57, 90, 143]) {
    const { group, model, bones, setoff } = await body(FILES.sebi), layer = createSebiLayer(model, bones as Record<string, THREE.Bone>, () => 0);
    const target = new THREE.Vector3(Math.sin(.93) * 2, 1.6, -Math.cos(.93) * 2), face = new THREE.Vector3(), q = new THREE.Quaternion();
    bones.Head.getWorldQuaternion(q);
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(q.clone().invert());
    let was: number | undefined, most = 0;
    for (let i = 0; i < 90; i++) {
      const yaw = i < 40 ? 0 : angle * DEG;
      layer.restore(); setoff.restore();
      group.rotation.y = yaw;
      group.updateMatrixWorld(true);
      setoff.update(1 / FPS, { yaw, hips: 0, walks: false, steps: true, free: true, ease: .35 });
      layer.update(1 / FPS, { speed: 0, target, attention: 1, look: true, feet: true, steps: setoff.busy, turned: setoff.turned, lag: setoff.lag });
      group.updateMatrixWorld(true);
      face.copy(ahead).applyQuaternion(bones.Head.getWorldQuaternion(q));
      const now = Math.atan2(-face.x, -face.z);
      if (was !== undefined && i >= 40) most = Math.max(most, Math.abs(Math.atan2(Math.sin(now - was), Math.cos(now - was))));
      was = now;
    }
    assert.ok(most < 26 * DEG, `${angle}: ${most / DEG} degrees in one picture`);
  }
});

test('a camera that draws every second frame does not show them turned in the old pose', async () => {
  const group = new THREE.Group(), root = new THREE.Group(), looks: number[] = [];
  const rig = { root, drawn: true, hammering: 0, light: { at() {}, seen: { value: 1 } }, paint() {}, dispose() {}, update: () => { looks.push(root.rotation.y); } };
  const actor = createPlayerActor('rada', group, [], () => Promise.resolve(rig as unknown as PlayerRig), () => {});
  await actor.loaded;
  const frame = (i: number, yaw: number, drawn: boolean) => {
    rig.drawn = drawn;
    group.rotation.y = yaw;
    actor.update({ character: 'rada', connected: true } as Player, { phase: 'playing' } as Snapshot, { at: { x: 0, z: 0, yaw }, dark: false, near: 1, glow: 0 }, 1000 + i * 16);
    return group.rotation.y + root.rotation.y;
  };
  frame(0, 0, true);
  frame(1, 0, true);
  assert.ok(Math.abs(frame(2, 2, false)) < 1e-9, 'turned with the place, but in the old pose');
  assert.equal(frame(3, 2, true), 2, 'the new pose, facing the new way');
  for (let i = 4; i < 40; i++) frame(i, 1, false);
  assert.equal(frame(40, 1, false), 1, 'long unseen: only where they are');
  assert.ok(looks.every((y) => y === 0), 'posed on a straight root');
});

test('a pose of the whole body is there in the first picture, also when nobody drew them in the last', async () => {
  let poses = 0;
  const rig = { root: new THREE.Group(), drawn: true, hammering: 0, light: { at() {}, seen: { value: 1 } }, paint() {}, dispose() {}, update: () => { poses++; } };
  const actor = createPlayerActor('rada', new THREE.Group(), [], () => Promise.resolve(rig as unknown as PlayerRig), () => {});
  await actor.loaded;
  const frame = (i: number, whole?: true) => actor.update({ character: 'rada', connected: true } as Player, { phase: 'playing' } as Snapshot,
    { at: { x: 0, z: 0, yaw: 0 }, dark: false, near: 1, glow: 0, ...whole ? { slap: { clip: {} as never, t: 0, weight: 1, x: 0, z: 0, turn: 0, whole } } : {} }, 1000 + i * 16);
  frame(0);
  rig.drawn = false;
  frame(1);
  assert.equal(poses, 1, 'unseen: they keep still');
  frame(2, true);
  assert.equal(poses, 2, 'held: posed at once');
  frame(3);
  assert.equal(poses, 3, 'let go: out of it at once too');
  frame(4);
  assert.equal(poses, 3, 'then still again');
});
