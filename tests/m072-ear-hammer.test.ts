// M-072: the walk by the ear and the hammer: where both are drawn, on one clock, and when the blows are heard.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MOVE_FILES, type Mover } from '../shared/characters/moves.ts';
import { CHARACTERS, HZ, TICK_MS, type Character } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { doors, walls } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { ACTS, BLOWS } from '../shared/players/acts.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { over } from '../shared/players/catching.ts';
import { LOWER } from '../shared/characters/neck.ts';
import { hips } from '../shared/level/ear.ts';
import { createEarWalk, EAR_LOOP } from '../shared/players/earwalk.ts';
import { atDoor, drawnFrom, HAMMER } from '../shared/players/hammering.ts';
import { EARWALK_CLIP, earClip, readClips, type SlapClips } from '../shared/players/slaps.ts';
import type { SlapPose } from '../shared/players/slapping.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';

async function file(who: Mover) {
  const bytes = readFileSync(new URL(MOVE_FILES[who]));
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer, '');
}
/** The packed model without its pictures (Node has nothing to draw them with), with the new clips. */
async function body(who: Mover & (Character | 'sebi')) {
  const bytes = readFileSync(who === 'sebi' ? new URL('../shared/sebi/phone/sebi.glb', import.meta.url) : new URL(PLAYER_MODELS[who].phone)), length = bytes.readUInt32LE(12), json = JSON.parse(bytes.toString('utf8', 20, 20 + length));
  delete json.images; delete json.textures;
  json.materials = json.materials.map(({ name }: { name: string }) => ({ name }));
  for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = json[key]?.filter((name: string) => name !== 'KHR_texture_basisu');
  const text = Buffer.from(JSON.stringify(json)), padded = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')]), out = Buffer.concat([bytes.subarray(0, 20), padded, bytes.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(padded.length, 12);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer, '');
  return { scene, animations: (await file(who)).animations };
}
/** Free all round: outside the flat, off to -z. */
const OPEN = { x: 12.5, z: -1, yaw: 0 };
const snap = (tick: number, sebi: object, player: Partial<Player>, closed: string[] = []) =>
  ({ phase: 'playing', act: 1, tick, closed, players: [{ character: 'alex', connected: true, ...player }], sebi: { state: 'EjectPlayer', target: 'alex', ...sebi } }) as unknown as Snapshot;

test('M-072: his hand is on the ear for the whole loop, for all four, and both loop without a jump', async () => {
  const his = await body('sebi'), v = new THREE.Vector3(), h = new THREE.Vector3();
  for (const who of CHARACTERS) {
    const theirs = await body(who), mixers = [new THREE.AnimationMixer(his.scene), new THREE.AnimationMixer(theirs.scene)];
    const clips = [his.animations.find((clip) => clip.name === earClip(who))!, theirs.animations.find((clip) => clip.name === EARWALK_CLIP)!];
    mixers.forEach((mixer, i) => { assert.ok(Math.abs(clips[i].duration - EAR_LOOP) < .01); mixer.clipAction(clips[i]).play(); });
    let least = Infinity, most = 0;
    for (let t = 0; t < EAR_LOOP; t += .1) {
      mixers.forEach((mixer) => mixer.setTime(t));
      his.scene.updateMatrixWorld(true); theirs.scene.updateMatrixWorld(true);
      const gap = his.scene.getObjectByName('RightHand')!.getWorldPosition(h).distanceTo(theirs.scene.getObjectByName('Head')!.getWorldPosition(v));
      least = Math.min(least, gap); most = Math.max(most, gap);
    }
    assert.ok(least > .05 && most < .3 && most - least < .03, `${who} ${least} ${most}`);
    for (const clip of clips) for (const track of clip.tracks) {
      const size = track.getValueSize(), first = track.values.slice(0, size), last = track.values.slice(-size);
      if (size === 4) assert.ok(new THREE.Quaternion().fromArray(first).normalize().angleTo(new THREE.Quaternion().fromArray(last).normalize()) < .06, `${who} ${clip.name} ${track.name}`);
    }
    mixers.forEach((mixer) => mixer.stopAllAction());
  }
});

async function walkers() {
  const have = new Map<string, SlapClips>();
  for (const who of ['sebi', 'alex'] as const) have.set(who, readClips((await file(who)).animations));
  return createEarWalk((who, name) => have.get(who)?.get(name));
}

test('M-072: on open floor both come onto one place and one yaw in 0.3 s, and are let go as softly', async () => {
  const walk = await walkers();
  let z = OPEN.z, now = 0, was: { x: number; z: number } | undefined;
  const at = (held: boolean) => {
    const you = { ...OPEN, z: z + .6 }, state = snap(Math.round(now / TICK_MS), { ...OPEN, z }, { ...you, ...(held ? { held: 'ear' as const } : {}) });
    const pose = walk(state, now, () => ({ ...you }) as never);
    now += 1000 / 60; z -= 1.4 / 60;
    if (pose) {
      const drawn = { x: you.x + pose.caught!.x, z: you.z + pose.caught!.z };
      if (was) assert.ok(Math.hypot(drawn.x - was.x, drawn.z - was.z) < .1, 'a jump');
      was = drawn;
      assert.equal(pose.sebi.t, pose.caught!.t);
      return { pose, off: Math.hypot(drawn.x - OPEN.x - pose.sebi.x, drawn.z - (z + 1.4 / 60) - pose.sebi.z) };
    }
    return undefined;
  };
  for (let i = 0; i < 25; i++) at(true);
  const full = at(true)!;
  assert.equal(full.pose.sebi.weight, 1);
  // M-178: but for what the shorter neck puts Alex's ear further back.
  assert.ok(Math.abs(full.off - LOWER.alex * .9) < 1e-6, 'one origin');
  // On at the speed he walks at.
  const t = full.pose.sebi.t;
  for (let i = 0; i < 30; i++) at(true);
  assert.ok(Math.abs((at(true)!.pose.sebi.t - t + EAR_LOOP) % EAR_LOOP - .5) < .05);
  let frames = 0;
  while (at(false)) frames++;
  assert.ok(frames > 12 && frames < 22, String(frames));
});

test('M-072: through every doorway the ear is held as far as there is room, and nobody is drawn in a wall', async () => {
  const have = new Map<string, SlapClips>([['sebi', new Map(CHARACTERS.map((who) => [earClip(who), []])) as never]]);
  for (const who of CHARACTERS) have.set(who, new Map([[EARWALK_CLIP, []]]) as never);
  let through = 0;
  for (const { id, box } of doors) for (const way of [1, -1]) for (const who of CHARACTERS) {
    const wide = box.w > box.d, cx = box.x + box.w / 2, cz = box.z + box.d / 2, yaw = wide ? way > 0 ? Math.PI : 0 : way > 0 ? -Math.PI / 2 : Math.PI / 2;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), path: { x: number; z: number; yaw: number }[] = [];
    for (let d = -1.2; d < 1.2; d += 1.4 / 60) path.push({ x: cx + fx * d, z: cz + fz * d, yaw });
    // Furniture stands before some doors: he walks round it in the game.
    if (path.some((at) => blocked(at, []))) continue;
    const walk = createEarWalk((name, clip) => have.get(name)?.get(clip));
    path.slice(26).forEach((sebi, i) => {
      const you = path[i], pose = walk(snap(i, sebi, { ...you, character: who, held: 'ear' }), i * 1000 / 60, () => you as never);
      if (!pose && i < 2) return;
      assert.ok(pose, `${id} ${who}`);
      const { x, z, turn, weight } = pose.caught!, at = hips(who, { x: you.x + x, z: you.z + z }, yaw + turn, weight);
      assert.ok(walls.every((wall) => distanceTo(at, wall) > .08), `${id} ${way} ${who} ${at.x} ${at.z}`);
      if (weight === 1) through++;
    });
  }
  assert.ok(through > 100);
});

test('M-072: pushed into Baia 2 they are out of his hand; put somewhere else they are there at once', async () => {
  const walk = await walkers();
  const go = (now: number, state: string, far: number, held = true) => walk(snap(Math.round(now / TICK_MS), { ...OPEN, state }, held ? { held: 'ear' } : {}), now, () => ({ ...OPEN, z: OPEN.z + far }) as never);
  for (let i = 0; i < 60; i++) go(i * 16, 'EjectPlayer', .6);
  assert.equal(go(970, 'LockUp', .7)!.sebi.weight, 1);
  for (let i = 0; i < 30; i++) go(980 + i * 16, 'LockUp', 1.2);
  assert.equal(go(1500, 'LockUp', 1.2), undefined);
  const again = await walkers();
  again(snap(0, { ...OPEN }, { held: 'ear' }), 0, () => ({ ...OPEN }) as never);
  assert.equal(again(snap(1, { ...OPEN }, {}), 50, () => ({ x: OPEN.x, z: OPEN.z + 5, yaw: 0 }) as never), undefined);
});

test('M-072: three poses one over the other keep all three', () => {
  const pose = (x: number): SlapPose => ({ clip: [], t: 0, weight: 1, x, z: 0, turn: 0 });
  const all = over(over(pose(1), pose(2)), pose(4)), list: SlapPose[] = [];
  for (let it: SlapPose | undefined = all; it; it = it.over) list.push(it);
  assert.equal(list.length, 3);
  assert.equal(all.x, 7);
});

test('M-072: every blow is heard once, louder for the three full ones, and none after a catch', () => {
  const heard = (more: Partial<Player> = {}) => {
    const all: number[] = [];
    for (let tick = 99; tick < 100 + 4 * HZ; tick++) {
      const at = (n: number) => ({ ...snap(n, {}, { x: 5, z: 2, ...(n >= 101 ? { act: { do: 'hammer', tick: 100, won: true } as const } : {}), ...more }), clothes: [], windows: [], water: [], dark: [] }) as unknown as Snapshot;
      for (const cue of cues(at(tick), at(tick + 1))) if (cue.name === 'hammerBlow') all.push(cue.volume);
    }
    return all;
  };
  assert.equal(heard().length, BLOWS.length);
  assert.deepEqual(heard().map((v) => v > .3), BLOWS.map(([, force]) => force === 1));
  assert.equal(heard({ held: 'ear' }).length, 0);
  assert.equal(heard({ connected: false }).length, 0);
  assert.equal(heard({ hidden: 'bed' } as never).length, 0);
  assert.ok(BLOWS.at(-1)![0] < ACTS.hammer.seconds);
});

test('M-072: the hammer\'s head is over the nail at every full blow, and there is room for the crate at the door', async () => {
  for (const who of CHARACTERS) {
    const { scene, animations } = await body(who), mixer = new THREE.AnimationMixer(scene), { axis, centre, nail } = HAMMER[who];
    mixer.clipAction(animations.find((clip) => clip.name === 'Hammer')!).play();
    for (const [t] of BLOWS.slice(2, 5)) {
      mixer.setTime(t);
      scene.updateMatrixWorld(true);
      const head = new THREE.Vector3().fromArray(axis).normalize().multiplyScalar(.22).add(new THREE.Vector3().fromArray(centre));
      scene.getObjectByName('RightHand')!.localToWorld(head);
      assert.ok(head.distanceTo(new THREE.Vector3().fromArray(nail)) < .02, `${who} ${t} ${head.toArray()}`);
    }
  }
  const { box } = doors.find((door) => door.id === 'kitchen')!, wide = box.w > box.d;
  for (const side of [1, -1]) {
    const at = { x: box.x + box.w / 2 + (wide ? 0 : side * .4), z: box.z + box.d / 2 + (wide ? side * .4 : 0), yaw: 0 };
    if (blocked(at, ['kitchen'])) continue;
    const place = atDoor('kitchen', at as never, ['kitchen'])!;
    assert.ok(place.back >= 0 && place.back <= .5);
    // Straight back from the door, whichever way they look.
    for (const yaw of [0, 1, 2.5, -2]) {
      const { x, z } = drawnFrom(place, { ...at, yaw }), to = { x: at.x + x * Math.cos(yaw) + z * Math.sin(yaw), z: at.z - x * Math.sin(yaw) + z * Math.cos(yaw) };
      assert.ok(Math.hypot(to.x - at.x - Math.sin(place.yaw) * place.back, to.z - at.z - Math.cos(place.yaw) * place.back) < 1e-6);
      assert.equal(blocked(to, ['kitchen']), false);
    }
  }
});
