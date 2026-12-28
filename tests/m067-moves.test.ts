// M-067: the new body motion: the packed clips, and the rules that say which one plays.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { HANDS, MOVE_FILES, relaxHands, withMoves, type Mover } from '../shared/characters/moves.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { Room } from '../server/room.ts';
import { actTicks } from '../shared/players/acts.ts';
import { chooseGait, createHabit, doing, isChased, pace, RUN_FROM, type Gait } from '../shared/players/moves.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { createRig, type PlayerLook } from '../shared/players/rig.ts';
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
    'SlipFallGetUp', 'PickUp', 'PickFromFloor', 'PutDown', 'Pour', 'Throw', 'OpenChest', 'FixKneeling', 'Interact', 'EarWalk', 'Hammer', 'Shove', 'Reach', 'Stumble', 'Reel', 'Tug', 'PlaySax', HANDS];
  const his = ['Idle01', 'IdleWatch', 'Search', 'Possessed', 'PossessedIdle', 'Scratch', 'WalkCarry', 'SlipFallGetUp', ...['Klax', 'Alex', 'Rada', 'Marica'].flatMap((name) => [`Pull_${name}`, `Ear_${name}`]), 'Smash', 'GetUpBack', 'SlipFallBack', 'DanceCalus', 'DanceCalusKick', HANDS];
  for (const who of [...CHARACTERS, 'sebi'] as const) {
    const { all } = await clips(who);
    for (const name of who === 'sebi' ? his : [...everybody, ...who === 'rada' ? ['IdleHat'] : []]) assert.ok(all.has(name), `${who} ${name}`);
    for (const [name, clip] of all) {
      const fingers = clip.tracks.filter((track) => FINGER.test(track.name)).length;
      assert.equal(fingers, [HANDS, 'PickUp', 'Throw', 'Interact', 'Sprint', 'EarWalk', 'Hammer', 'Smash', 'WasherOpen', 'WasherSearch', 'WasherBack', 'Brush', 'BrushEnd', 'PlaySax'].includes(name) || /^(Ear_|Dance)/.test(name) ? 30 : 0, `${who} ${name}`);
      if (name !== HANDS) assert.ok(clip.tracks.some((track) => track.name === 'Hips.position') && clip.tracks.filter((track) => track.name.endsWith('.quaternion')).length >= 22, `${who} ${name}`);
    }
    assert.ok(statSync(new URL(MOVE_FILES[who])).size < 9.5e5, who);
  }
  assert.deepEqual([...(await clips('adita')).all.keys()].sort(), ['CrawlStairs', 'LiftScene', 'MxArgue1', 'MxTalk2']);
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

/** The packed model without its pictures: Node has nothing to draw them with. */
async function model(who: keyof typeof PLAYER_MODELS) {
  const bytes = readFileSync(new URL(PLAYER_MODELS[who].phone)), length = bytes.readUInt32LE(12), json = JSON.parse(bytes.toString('utf8', 20, 20 + length));
  delete json.images; delete json.textures;
  json.materials = json.materials.map(({ name }: { name: string }) => ({ name }));
  for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = json[key].filter((name: string) => name !== 'KHR_texture_basisu');
  const body = Buffer.from(JSON.stringify(json)), text = Buffer.concat([body, Buffer.alloc(-body.length & 3, ' ')]);
  const out = Buffer.concat([bytes.subarray(0, 20), text, bytes.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(text.length, 12);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer, '');
}

test('M-067: a first frame without time does not leave them in the rest pose, and a gesture done again starts again', async () => {
  const { gltf } = await clips('klax'), body = await model('klax');
  const pose = (first: number) => {
    const rig = createRig('klax', body.scene.clone(true), body.animations, gltf.animations), arm = rig.root.getObjectByName('LeftUpperArm')!, rest = arm.quaternion.clone();
    const look = (more: object): PlayerLook => ({ speed: 0, turn: 0, back: false, doing: { mood: 'still', base: 'Idle01', carry: false, reach: false, ear: false, chased: false, scared: false, ...more } }) as unknown as PlayerLook;
    let now = 1000;
    const step = (dt: number, more: object) => rig.update(dt, look(more), now += dt * 1000);
    step(first, { scared: true });
    for (let i = 0; i < 60; i++) step(1 / 60, { scared: true });
    return { arm, rest, step, state: () => rig.state };
  };
  const cold = pose(0), warm = pose(1 / 60);
  assert.equal(cold.state().weights.Scared, 1);
  assert.ok(cold.arm.quaternion.angleTo(cold.rest) > .3, 'in the rest pose');
  assert.ok(cold.arm.quaternion.angleTo(warm.arm.quaternion) < .1);
  const act = (key: string, t: number) => ({ act: { clip: 'PickUp', key, rate: 1, t } });
  const once = () => { const at: THREE.Quaternion[] = []; for (let i = 0; i < 40; i++) { warm.step(1 / 60, act(once.key, i / 60)); at.push(warm.arm.quaternion.clone()); } return at; };
  once.key = 'pick1';
  once();
  once.key = 'pick2';
  const second = once();
  assert.ok(second[39].angleTo(second[8]) > .05, 'it stands still at its end');
});

test('M-067: a new round forgets what the hands did in the last one', () => {
  const room = new Room('ABCD');
  room.join('a', 'ABCD'); room.pick('a', 'alex'); room.join('b', 'ABCD'); room.pick('b', 'rada');
  const inside = room as unknown as { phase: string; sessions: Map<string, { act?: unknown }> };
  room.start();
  for (const session of inside.sessions.values()) session.act = { do: 'open', tick: 6000 };
  inside.phase = 'lobby';
  room.start();
  assert.ok([...inside.sessions.values()].every((session) => session.act === undefined));
});

test('M-117: whoever watches the one in the red room’s bed stands quietly: next to no sway, but a breath, in all four', async () => {
  for (const who of CHARACTERS) {
    const { gltf } = await clips(who), body = await model(who);
    const sway = (base: string) => {
      const rig = createRig(who, body.scene.clone(true), body.animations, gltf.animations), at = new THREE.Vector3();
      const look = { speed: 0, turn: 0, back: false, hips: 0, doing: { mood: 'still', base, carry: false, reach: false, ear: false, chased: false, scared: false } } as unknown as PlayerLook;
      const box = { Head: new THREE.Box3(), UpperChest: new THREE.Box3(), LeftFoot: new THREE.Box3() };
      let step = 0, breath = 0;
      const first = new THREE.Quaternion();
      const last = new THREE.Vector3();
      for (let i = 0; i < 600; i++) {
        rig.update(1 / 60, look, 1000 + i * 1000 / 60);
        rig.root.updateMatrixWorld(true);
        // It has faded in by then.
        if (i < 40) continue;
        for (const [name, b] of Object.entries(box)) b.expandByPoint(rig.root.getObjectByName(name)!.getWorldPosition(at));
        rig.root.getObjectByName('UpperChest')!.getWorldPosition(at);
        // The shoulder on its chest: the breath, which the usual clip has not.
        const shoulder = rig.root.getObjectByName('LeftShoulder')!.quaternion;
        if (i === 40) first.copy(shoulder);
        breath = Math.max(breath, first.angleTo(shoulder));
        if (i > 40) step = Math.max(step, at.distanceTo(last));
        last.copy(at);
      }
      const wide = (b: THREE.Box3) => { const s = b.getSize(new THREE.Vector3()); return Math.hypot(s.x, s.z); };
      return { head: wide(box.Head), chest: wide(box.UpperChest), foot: wide(box.LeftFoot), step, breath };
    };
    const quiet = sway('Quiet'), usual = sway('Idle01'), said = `${who}: ${JSON.stringify({ quiet, usual })}`;
    if (process.env.SAY) console.log(said);
    assert.ok(quiet.chest < .012 && quiet.head < .018 && quiet.foot < .01 && quiet.step < .001, said);
    assert.ok(quiet.breath > .012 && quiet.breath < .04, `${who} does not breathe: ${said}`);
  }
});
