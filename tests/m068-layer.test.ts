// M-068: Sebi's head and feet over his clips: whom he follows, the steps, and the layer on his own skeleton.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { Snapshot } from '../shared/protocol.ts';
import { HUNT } from '../shared/constants.ts';
import { sees } from '../server/navigation.ts';
import { LANDING, onStairs, STEP, stairHeight, stairPoints, stepHeight } from '../shared/level/apartment.ts';
import type { SlapPose } from '../shared/players/slapping.ts';
import { followed, wholeBody } from '../shared/sebi/actor.ts';
import { createSebiLayer, SEBI_LAYER } from '../shared/sebi/layer.ts';

const at = (character: string, x: number, z: number, more = {}) => ({ character, x, z, yaw: 0, connected: true, ...more });
// Sebi in the living room, looking to -z.
const state = (players: object[], more = {}) => ({ act: 1, dark: [], closed: [], sebi: { x: 8.75, z: 3.5, yaw: 0 }, players, ...more }) as unknown as Snapshot;
const who = (...args: Parameters<typeof followed>) => followed(...args)?.character;

test('he follows the nearest player in his room, and the one he holds before all', () => {
  assert.equal(who(state([at('rada', 8.75, 1.5), at('klax', 8.75, 2.5)])), 'klax');
  assert.equal(who(state([at('rada', 8.75, 1.5, { held: 'lecture' }), at('klax', 8.75, 2.5)])), 'rada');
  assert.equal(who(state([at('klax', 8.75, 2.5, { hidden: 'sofa' })])), undefined);
  assert.equal(who(state([at('klax', 8.75, 2.5, { ghost: true })])), undefined);
  assert.equal(who(state([at('klax', 8.75, 7.5)])), undefined, 'the kitchen is another room');
  // Two at the same distance: he stays with the one he has.
  assert.equal(who(state([at('rada', 8.2, 2.6), at('klax', 9.2, 2.5)]), 'klax'), 'klax');
});
test('in the dark only close by, or by their torch; in act 3 exactly whom the server sees', () => {
  const far = [at('klax', 8.75, 1.2)];
  assert.equal(who(state(far, { dark: ['living'] })), undefined);
  assert.equal(who(state([at('klax', 8.75, 1.2, { torch: true })], { dark: ['living'] })), 'klax');
  const behind = [at('klax', 8.75, 4.4)];
  assert.equal(who(state(behind)), 'klax');
  assert.equal(who(state(behind, { act: 3 })), undefined);
  assert.equal(who(state(far, { act: 3 })), 'klax');
  // Act 3, every room dark: the same answer as the server's own rule, for anywhere in the flat.
  let seen = 0;
  for (let i = 0; i < 4000; i++) {
    const near = (n: number) => 1 + (i * n * .618034) % 1 * 11, player = at('klax', near(1), near(7.3), { torch: i % 2 > 0 });
    const sebi = { x: near(3.1), z: near(5.7), yaw: i % 63 / 10 }, closed = i % 3 ? ['living', 'kitchen'] : [];
    if (onStairs(sebi) !== onStairs(player)) continue;
    const sight = sees(sebi, player, closed, [], HUNT.sight); seen += +sight;
    assert.equal(!!who(state([player], { act: 3, dark: ['living', 'hall', 'kitchen'], sebi, closed })), sight);
  }
  assert.ok(seen > 40, `${seen}`);
});
test('never through a wall or tall furniture, in any act', () => {
  const hall = { sebi: { x: 6.8, z: 7, yaw: -2.4 } }, player = [at('klax', 7.5, 7.8)];
  assert.equal(who(state(player, { ...hall, act: 1 })), undefined);
  assert.equal(who(state(player, { ...hall, act: 3 })), undefined);
});
test('the steps go the way of the slope, up one flight and down the other', () => {
  const east = LANDING.x + LANDING.w;
  for (const [z, way] of [[stairPoints.above.z, 1], [stairPoints.below.z, -1]] as const) {
    assert.equal(Math.abs(stepHeight({ x: east - .1, z })), 0);
    for (let x = east + .01; x < east + STEP.run * STEP.count; x += .05) {
      const step = stepHeight({ x, z });
      assert.equal(Math.sign(step), way);
      assert.ok(Math.abs(step - stairHeight({ x, z })) < STEP.rise + .04, `${x} ${step}`);
    }
  }
});

/** A plain body: hips at .9, legs with a slightly bent knee, facing +z. */
function body() {
  const model = new THREE.Group(), bones: Record<string, THREE.Bone> = {};
  const bone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const b = bones[name] = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); return b;
  };
  const hips = bone('Hips', model, 0, .9, 0);
  bone('Head', bone('Neck', bone('UpperChest', hips, 0, .4, 0), 0, .2, 0), 0, .1, 0);
  for (const [side, x] of [['Left', .1], ['Right', -.1]] as const) {
    bone(side + 'Toes', bone(side + 'Foot', bone(side + 'LowerLeg', bone(side + 'UpperLeg', hips, x, 0, 0), 0, -.42, .04), 0, -.42, -.04), 0, -.05, .1);
    bone(side + 'Eye', bones.Head, x / 3, .08, .08);
  }
  const world = new THREE.Group(); world.add(model);
  return { world, model, bones };
}
const run = (layer: ReturnType<typeof createSebiLayer>, seconds: number, more = {}) => {
  for (let i = 0; i < seconds * 60; i++) { layer.restore(); layer.keep(); layer.update(1 / 60, { speed: 0, attention: 1, look: true, feet: true, ...more }); }
};
const ahead = (bone: THREE.Object3D) => new THREE.Vector3(0, 0, 1).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));

/** The chest, neck and head are the rig's to put back: here before every frame. */
function looking(seconds: number, target: THREE.Vector3 | undefined, more = {}) {
  const { world, model, bones } = body(), layer = createSebiLayer(model, bones, () => 0);
  for (let i = 0; i < seconds * 60; i++) {
    for (const name of ['UpperChest', 'Neck', 'Head']) bones[name].quaternion.identity();
    run(layer, 1 / 60, { target, ...more });
  }
  world.updateMatrixWorld(true);
  return { bones, model, layer };
}
test('the head turns to a player, never past the shoulder, and not to one behind him', () => {
  const side = ahead(looking(2, new THREE.Vector3(3, 1.55, 3)).bones.Head);
  assert.ok(Math.abs(Math.atan2(side.x, side.z) - Math.PI / 4 * .92) < .05, 'most of the way, the eyes do the rest');
  const wide = ahead(looking(2, new THREE.Vector3(3, 1.55, -.6)).bones.Head);
  assert.ok(Math.atan2(wide.x, wide.z) < 1.3);
  const back = ahead(looking(2, new THREE.Vector3(.2, 1.55, -3)).bones.Head);
  assert.ok(Math.abs(Math.atan2(back.x, back.z)) < .01);
  const off = ahead(looking(2, new THREE.Vector3(3, 1.55, 3), { look: false }).bones.Head);
  assert.ok(Math.abs(off.x) < 1e-6);
});
test('feet: nothing moves on a flat floor; on two steps each foot stands on its own', () => {
  const flat = body(), still = createSebiLayer(flat.model, flat.bones, () => 0);
  run(still, 1);
  for (const name of ['LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot']) assert.ok(flat.bones[name].quaternion.angleTo(new THREE.Quaternion()) < 1e-4, name);
  assert.ok(Math.abs(flat.model.position.y) < 1e-6);
  const { world, model, bones } = body(), layer = createSebiLayer(model, bones, (x) => x > 0 ? .17 : 0);
  const p = new THREE.Vector3(), sole = bones.LeftToes.getWorldPosition(p).y;
  run(layer, 2); world.updateMatrixWorld(true);
  assert.ok(Math.abs(bones.LeftToes.getWorldPosition(p).y - sole - .17) < .01, `left ${p.y - sole}`);
  assert.ok(Math.abs(bones.RightToes.getWorldPosition(p).y - sole) < .01, `right ${p.y - sole}`);
  // A clip takes the whole body: the clip's own pose again.
  run(layer, .5, { look: false, feet: false });
  assert.ok(bones.LeftUpperLeg.quaternion.angleTo(new THREE.Quaternion()) < 1e-6 && Math.abs(model.position.y) < 1e-9);
});
test('a jump into a scene lets go in the same frame, and both switches off touch nothing', () => {
  const { world, model, bones } = body(), layer = createSebiLayer(model, bones, (x) => x > 0 ? .17 : 0);
  run(layer, 1);
  world.position.y = 2.6;
  layer.restore(); layer.keep(); layer.update(1 / 60, { speed: 0, attention: 1, look: false, feet: false, jumped: true });
  assert.ok(bones.LeftUpperLeg.quaternion.angleTo(new THREE.Quaternion()) < 1e-6);
  world.position.y = 0;
  Object.assign(SEBI_LAYER, { look: false, feet: false });
  run(layer, 1, { target: new THREE.Vector3(3, 1.5, 3) });
  Object.assign(SEBI_LAYER, { look: true, feet: true });
  assert.ok(Object.values(bones).every((bone) => bone.quaternion.angleTo(new THREE.Quaternion()) < 1e-6) && model.position.y === 0);
});

test('a slow page: one long frame or ten a second on the steps throws neither his feet nor his body', () => {
  for (const [fps, hitch] of [[60, .1], [10, .1], [14, 1 / 14]]) {
    const { world, model, bones } = body(), layer = createSebiLayer(model, bones, (x) => Math.floor(x / .28) * .17), p = new THREE.Vector3();
    const sole = bones.LeftToes.getWorldPosition(p).y;
    for (let i = 0, x = 0; i < fps * 4; i++) {
      const dt = i % 97 === 50 ? hitch : 1 / fps;
      x += dt; world.position.set(x, x / .28 * .17, 0);
      layer.restore(); layer.keep(); layer.update(dt, { speed: 1, attention: 1, look: true, feet: true });
      world.updateMatrixWorld(true);
      assert.ok(Math.abs(model.position.y) < .35, `${fps} fps: body ${model.position.y}`);
      for (const name of ['LeftToes', 'RightToes']) assert.ok(Math.abs(bones[name].getWorldPosition(p).y - sole - world.position.y) < .4, `${fps} fps: ${name} ${p.y - world.position.y}`);
    }
  }
});
test('a planted foot stays where it stands while his body goes on', () => {
  // The clip: the left foot goes back under him as fast as he walks, the right one is in the air.
  const { world, model, bones } = body(), layer = createSebiLayer(model, bones, () => 0), p = new THREE.Vector3();
  const drift = (on: boolean) => {
    SEBI_LAYER.feet = on; let from = NaN, most = 0;
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      world.position.set(0, 0, t * .5); layer.restore();
      bones.LeftUpperLeg.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (t - .5) * .35);
      bones.RightUpperLeg.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.6);
      layer.keep(); layer.update(1 / 60, { speed: .5, attention: 1, look: true, feet: true, jumped: !i });
      world.updateMatrixWorld(true);
      const z = bones.LeftToes.getWorldPosition(p).z;
      if (i === 25) from = z; if (i > 25 && i < 45) most = Math.max(most, Math.abs(z - from));
    }
    SEBI_LAYER.feet = true; return most;
  };
  const off = drift(false), on = drift(true);
  assert.ok(off > .03 && on < off / 3, `off ${off} on ${on}`);
});
test('the eyes go where the head has not got to, a half attention turns less, and a body that snaps round keeps the look', () => {
  const target = new THREE.Vector3(3, 1.55, 3), yaw = (v: THREE.Vector3) => Math.atan2(v.x, v.z);
  const full = looking(2, target).bones, half = looking(2, target, { attention: .6 }).bones, first = looking(.15, target).bones;
  assert.ok(yaw(ahead(half.Head)) < yaw(ahead(full.Head)) * .7);
  assert.ok(yaw(ahead(first.LeftEye)) - yaw(ahead(first.Head)) > .1, 'the eyes are there first');
  const { world, model, bones } = body(), layer = createSebiLayer(model, bones, () => 0), ahead8 = new THREE.Vector3(0, 1.55, 8);
  const frame = (dt = 1 / 60) => { for (const name of ['UpperChest', 'Neck', 'Head']) bones[name].quaternion.identity(); run(layer, dt, { target: ahead8 }); world.updateMatrixWorld(true); };
  for (let i = 0; i < 120; i++) frame();
  const before = yaw(ahead(bones.Head)); world.rotation.y = 1; frame();
  assert.ok(Math.abs(yaw(ahead(bones.Head)) - before) < .25, `${before} ${yaw(ahead(bones.Head))}`);
});
test('his feet let go for a whole-body clip, also under a slap that is laid over it', () => {
  const walk = { whole: true } as SlapPose, slap = {} as SlapPose;
  assert.deepEqual([undefined, slap, walk, { ...slap, over: walk }, { ...walk, over: slap }].map((pose) => wholeBody(pose)), [false, false, true, true, true]);
});
