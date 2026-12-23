// M-067: the new body motion: the packed clips, and the rules that say which one plays.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { HANDS, MOVE_FILES, relaxHands, withMoves, type Mover } from '../shared/characters/moves.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { actTicks } from '../shared/players/acts.ts';
import { chooseGait, createHabit, doing, isChased, pace, RUN_FROM, type Gait } from '../shared/players/moves.ts';
import type { Player, SebiSnapshot, Snapshot } from '../shared/protocol.ts';

const FINGER = /(Index|Middle|Ring|Little|Thumb)(Proximal|Intermediate|Distal)\./;
async function clips(who: Mover) {
  const bytes = readFileSync(new URL(MOVE_FILES[who]));
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer, '');
  return { gltf, all: new Map(gltf.animations.map((clip) => [clip.name, clip])) };
}
const player = (more: Partial<Player> = {}): Player => ({ character: 'alex', connected: true, x: 0, z: 0, yaw: 0, ...more });

test('M-067: every body has its clips, small files, fingers only where the clip moves them', async () => {
  const everybody = ['Idle01', 'Walk', 'Sprint', 'MxArgue1', 'MxPoint1', 'MxNo', 'MxShrug', 'MxDisappointed', 'WalkCarry', 'Happy', 'Scared', 'IdleArms', 'PullVictim',
    'SlipFallGetUp', 'PickUp', 'PickFromFloor', 'PutDown', 'Pour', 'Throw', 'OpenChest', 'FixKneeling', 'Interact', HANDS];
  const his = ['Idle01', 'IdleWatch', 'Search', 'Possessed', 'PossessedIdle', 'Scratch', 'WalkCarry', 'SlipFallGetUp', ...['Klax', 'Alex', 'Rada', 'Marica'].map((name) => `Pull_${name}`), HANDS];
  for (const who of [...CHARACTERS, 'sebi'] as const) {
    const { all } = await clips(who);
    for (const name of who === 'sebi' ? his : [...everybody, ...who === 'rada' ? ['IdleHat'] : []]) assert.ok(all.has(name), `${who} ${name}`);
    // The ear and the hammer are M-072's.
    assert.ok(![...all.keys()].some((name) => /^Ear|Hammer/.test(name)), who);
    for (const [name, clip] of all) {
      const fingers = clip.tracks.filter((track) => FINGER.test(track.name)).length;
      assert.equal(fingers, [HANDS, 'PickUp', 'Throw', 'Interact', 'Sprint'].includes(name) ? 30 : 0, `${who} ${name}`);
      if (name !== HANDS) assert.ok(clip.tracks.some((track) => track.name === 'Hips.position') && clip.tracks.filter((track) => track.name.endsWith('.quaternion')).length >= 22, `${who} ${name}`);
    }
    assert.ok(statSync(new URL(MOVE_FILES[who])).size < 5e5, who);
  }
  assert.deepEqual([...(await clips('adita')).all.keys()].sort(), ['CrawlStairs', 'LiftScene', 'MxArgue1', 'MxTalk2']);
  assert.deepEqual([...(await clips('granny')).all.keys()].sort(), ['Run', 'SlamDoor', 'Walk']);
});

test('M-067: a new clip takes the old one\'s place, and fingers stay closed under a clip without any', async () => {
  const { gltf, all } = await clips('klax'), old = [new THREE.AnimationClip('Idle01', 1, []), new THREE.AnimationClip('Run', 1, [])];
  const both = withMoves(old, gltf.animations);
  assert.equal(both.filter((clip) => clip.name === 'Idle01').length, 1);
  assert.equal(both.find((clip) => clip.name === 'Idle01'), all.get('Idle01'));
  assert.equal(both.find((clip) => clip.name === 'Run'), old[1]);
  const bones: Record<string, THREE.Object3D> = {};
  gltf.scene.traverse((o) => { bones[o.name] = o; });
  relaxHands(bones, gltf.animations);
  const finger = bones.LeftIndexIntermediate, closed = finger.quaternion.clone();
  assert.ok(closed.angleTo(new THREE.Quaternion()) > .02);
  const mixer = new THREE.AnimationMixer(gltf.scene), idle = mixer.clipAction(all.get('Idle01')!).play(), take = mixer.clipAction(all.get('PickUp')!);
  mixer.update(.3);
  assert.ok(finger.quaternion.angleTo(closed) < 1e-3);
  take.reset().play();
  take.time = .4; idle.setEffectiveWeight(0);
  mixer.update(0);
  assert.ok(finger.quaternion.angleTo(closed) > .02);
  take.stop(); idle.setEffectiveWeight(1);
  mixer.update(.1);
  assert.ok(finger.quaternion.angleTo(closed) < 1e-3);
});

test('M-067: a chased player sprints, one with something big in the arms walks slowly, as far as that clip goes', () => {
  const most = .65 * 1.4;
  assert.equal(chooseGait(2, 0, 'Walk', false, true), 'Sprint');
  assert.equal(chooseGait(1.2, 0, 'Walk', false, true), 'Walk');
  assert.equal(chooseGait(2, 0, 'Sprint'), 'Run', 'he has given up');
  assert.equal(chooseGait(RUN_FROM - .08, 0, 'Sprint', false, true), 'Sprint');
  assert.equal(chooseGait(.6, 0, 'Idle', false, false, most), 'WalkCarry');
  assert.equal(chooseGait(1.4, 0, 'WalkCarry', false, false, most), 'Walk');
  assert.equal(chooseGait(.6, 0, 'Idle'), 'Walk');
  let gait: Gait = 'Walk', changes = 0;
  for (let i = 0; i < 40; i++) { const next = chooseGait(most - .06 + (i % 2 ? .05 : -.05), 0, gait, false, false, most); if (next !== gait) changes++; gait = next; }
  assert.ok(changes <= 1);
  for (let v = .1; v < 3; v += .1) { const { scale } = pace([[1, .65]], v, 1.4); assert.ok(scale >= .7 && scale <= 1.4); }
});

test('M-067: who is chased', () => {
  const sebi = (more: Partial<SebiSnapshot>) => ({ state: 'Routine', target: null, seen: [], ...more }) as unknown as SebiSnapshot;
  assert.equal(isChased(player(), undefined), false);
  assert.equal(isChased(player(), sebi({})), false);
  assert.equal(isChased(player(), sebi({ state: 'EjectPlayer', target: 'alex' })), true);
  assert.equal(isChased(player({ held: 'ear' }), sebi({ state: 'EjectPlayer', target: 'alex' })), false);
  assert.equal(isChased(player(), sebi({ state: 'EjectPlayer', target: 'rada' })), false);
  assert.equal(isChased(player(), sebi({ cycle: { phase: 'hunt', left: 9 }, seen: ['alex'] })), true);
  assert.equal(isChased(player({ hidden: 'bed' }), sebi({ cycle: { phase: 'hunt', left: 9 }, seen: ['alex'] })), false);
});

test('M-067: a habit after 8 seconds of standing, then every 20 to 40, and gone with the first step', () => {
  const habit = createHabit(4, () => .5), on: number[] = [];
  let was = false;
  for (let t = 0; t < 80; t += .05) { const now = habit(t, true); if (now && !was) on.push(t); was = now; }
  assert.ok(Math.abs(on[0] - 8) < .1 && Math.abs(on[1] - 42) < .2 && on.length === 3, String(on));
  assert.equal(habit(80, false), false);
  assert.equal(habit(80.1, true), false);
  assert.equal(habit(88.2, true), true);
});

test('M-067: the hands\' clip from the snapshot, then the dance for a success, only before 16 °C', () => {
  const at = (tick: number, more: Partial<Player> = {}, act = 1) => doing(player({ act: { do: 'put', tick: 100, won: true }, ...more }), { phase: 'playing', tick, act } as Snapshot).act;
  assert.equal(at(100)?.clip, 'PutDown');
  assert.equal(at(110)?.t, .75);
  assert.equal(at(140)?.clip, 'Happy');
  assert.equal(at(140, {}, 3), undefined);
  assert.equal(at(100 + actTicks('put', true)), undefined);
  for (const more of [{ held: 'ear' }, { carrying: 'clothes' }, { connected: false }] as Partial<Player>[]) assert.equal(at(100, more), undefined);
  const kneeling = doing(player({ valve: .4, kneel: true }), { phase: 'playing', tick: 9, act: 1 } as Snapshot);
  assert.deepEqual([kneeling.act?.clip, kneeling.reach, kneeling.mood], ['FixKneeling', false, 'still']);
  assert.equal(doing(player({ valve: .4 }), { phase: 'playing', tick: 9, act: 1 } as Snapshot).reach, true);
});

test('M-067: scared only from 16 °C on, standing free, with him hunting close by', () => {
  const scared = (more: Partial<Player> = {}, far = 3, act = 3, phase = 'hunt') => doing(player(more), { phase: 'playing', tick: 1, act, sebi: { state: 'Hunt', x: far, z: 0, seen: [], target: null, cycle: { phase, left: 5 } } } as unknown as Snapshot).scared;
  assert.equal(scared(), true);
  assert.equal(scared({}, 7), false);
  assert.equal(scared({}, 3, 2), false);
  assert.equal(scared({}, 3, 3, 'calm'), false);
  for (const more of [{ hidden: 'bed' }, { carrying: 'thermostat' }, { held: 'ear' }] as Partial<Player>[]) assert.equal(scared(more), false);
});
